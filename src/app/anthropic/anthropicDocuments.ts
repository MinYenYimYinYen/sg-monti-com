import { MAX_DOCUMENT_CACHE_BREAKPOINTS, MAX_DOCUMENTS_PER_REQUEST } from "@/app/anthropic/anthropicConst";
import { measureBase64Bytes } from "@/app/anthropic/anthropicRequest";
import type { ChatMessage, ContentBlock, DocumentBlock } from "@/app/anthropic/AnthropicTypes";
import { AppError } from "@/lib/errors/AppError";

// Pure apart from the injected resolver, so it runs without a database or a network. The anthropic
// module never imports `storedPDF`: the feature that owns the pages passes in how to read them.

export type PageRun = { pdfKey: string; firstPage: number; lastPage: number };

/**
 * Reads the pages of one run, one `DocumentBlock` per page in page order, each titled with its real
 * PDF page number so Claude can cite exact pages. Throws if the range cannot be read.
 */
export type PageResolver = (run: PageRun) => Promise<DocumentBlock[]>;

/** Whether any message holds a page reference, so a route can check access to the pages before it reads them. */
export function hasPageReference(messages: ChatMessage[]): boolean {
  return messages.some((message) => message.content.some((block) => block.type === "pageReference"));
}

/** How many documents a request carries and their raw size together, for measuring what a request cost. */
export function summarizeDocuments(messages: ChatMessage[]): { documentCount: number; documentBytes: number } {
  let documentCount = 0;
  let documentBytes = 0;
  for (const message of messages) {
    for (const block of message.content) {
      if (block.type !== "document") continue;
      documentCount += 1;
      documentBytes += measureBase64Bytes(block.source.data);
    }
  }
  return { documentCount, documentBytes };
}

function pageKey({ pdfKey, pageNumber }: { pdfKey: string; pageNumber: number }): string {
  return `${pdfKey}:${pageNumber}`;
}

/** Page numbers grouped into runs of consecutive pages, in order, so a gap makes two runs. */
export function groupIntoRuns({ pdfKey, pageNumbers }: { pdfKey: string; pageNumbers: number[] }): PageRun[] {
  const runs: PageRun[] = [];
  for (const pageNumber of pageNumbers) {
    const lastRun = runs[runs.length - 1];
    if (lastRun && pageNumber === lastRun.lastPage + 1) lastRun.lastPage = pageNumber;
    else runs.push({ pdfKey, firstPage: pageNumber, lastPage: pageNumber });
  }
  return runs;
}

function describeRuns(runs: PageRun[]): string {
  return runs.map(({ firstPage, lastPage }) => (firstPage === lastPage ? `${firstPage}` : `${firstPage}-${lastPage}`)).join(", ");
}

/**
 * Marks the last page of each of the most recent references as a cache breakpoint. The API looks back
 * only 20 blocks from a breakpoint for an earlier write, and a reference is one block per page, so the
 * end of the request can sit more than 20 blocks past the previous request's write. A mark on a fixed
 * page keeps a point in the prefix that the lookback finds. Only the most recent are marked because a
 * request has 4 breakpoints in all and caching's top-level one uses a slot.
 */
function markCacheBreakpoints({
  messages,
  lastPagePositions,
}: {
  messages: ChatMessage[];
  lastPagePositions: { messageIndex: number; blockIndex: number }[];
}): void {
  for (const { messageIndex, blockIndex } of lastPagePositions.slice(-MAX_DOCUMENT_CACHE_BREAKPOINTS)) {
    const content = messages[messageIndex].content;
    const block = content[blockIndex];
    if (block.type === "document") content[blockIndex] = { ...block, cacheBreakpoint: true };
  }
}

/**
 * Turns each page reference in the history into the pages it names, one document per page. Run on
 * every model call: the history keeps only the small reference, so a page opened earlier in the same
 * prompt is already in `messages` on the next call and needs no separate state.
 *
 * A page that an earlier reference already sent is not sent again, so a second look at overlapping
 * pages costs nothing. This is decided from the history alone, so the same history always gives the
 * same request and the cached prefix stays identical.
 */
export async function expandPageReferences({
  messages,
  resolvePages,
}: {
  messages: ChatMessage[];
  resolvePages: PageResolver;
}): Promise<ChatMessage[]> {
  const sentPageKeys = new Set<string>();
  const expandedMessages: ChatMessage[] = [];
  const lastPagePositions: { messageIndex: number; blockIndex: number }[] = [];

  for (const message of messages) {
    const content: ContentBlock[] = [];
    const messageIndex = expandedMessages.length;

    for (const block of message.content) {
      if (block.type !== "pageReference") {
        content.push(block);
        continue;
      }

      const { pdfKey, firstPage, lastPage } = block;
      // Checked again here because the pages are about to be read from the database, which is the
      // expensive step, and this function must be safe for a caller that skipped the schema.
      if (lastPage < firstPage || lastPage - firstPage + 1 > MAX_DOCUMENTS_PER_REQUEST) {
        throw new AppError({
          message: `A page reference covers 1 to ${MAX_DOCUMENTS_PER_REQUEST} pages, first page before last.`,
          type: "VALIDATION_ERROR",
          statusCode: 400,
        });
      }
      const requestedPageNumbers: number[] = [];
      for (let pageNumber = firstPage; pageNumber <= lastPage; pageNumber += 1) requestedPageNumbers.push(pageNumber);
      const newPageNumbers = requestedPageNumbers.filter((pageNumber) => !sentPageKeys.has(pageKey({ pdfKey, pageNumber })));
      const repeatedPageNumbers = requestedPageNumbers.filter((pageNumber) => sentPageKeys.has(pageKey({ pdfKey, pageNumber })));

      if (repeatedPageNumbers.length > 0) {
        const repeatedRuns = groupIntoRuns({ pdfKey, pageNumbers: repeatedPageNumbers });
        content.push({
          type: "text",
          text: `Pages ${describeRuns(repeatedRuns)} of this PDF were already shown earlier in this conversation, so they are not repeated.`,
        });
      }

      for (const run of groupIntoRuns({ pdfKey, pageNumbers: newPageNumbers })) {
        // Counted before reading, so a conversation that has grown past what one request may carry
        // fails with a clear message instead of after every page has been loaded from the database.
        if (sentPageKeys.size + (run.lastPage - run.firstPage + 1) > MAX_DOCUMENTS_PER_REQUEST) {
          throw new AppError({
            message: `This conversation holds more than ${MAX_DOCUMENTS_PER_REQUEST} pages, the most one request can carry. Start a new conversation for another chapter.`,
            type: "VALIDATION_ERROR",
            statusCode: 400,
          });
        }
        const documents = await resolvePages(run);
        if (documents.length !== run.lastPage - run.firstPage + 1) {
          throw new AppError({
            message: `Pages ${run.firstPage} to ${run.lastPage} of this PDF could not all be read.`,
            type: "SERVER_ERROR",
            statusCode: 500,
          });
        }
        content.push(...documents);
        for (let pageNumber = run.firstPage; pageNumber <= run.lastPage; pageNumber += 1) {
          sentPageKeys.add(pageKey({ pdfKey, pageNumber }));
        }
        lastPagePositions.push({ messageIndex, blockIndex: content.length - 1 });
      }
    }

    expandedMessages.push({ ...message, content });
  }

  markCacheBreakpoints({ messages: expandedMessages, lastPagePositions });
  return expandedMessages;
}
