import { MAX_DOCUMENTS_PER_REQUEST } from "@/app/anthropic/anthropicConst";
import type { PageReferenceBlock } from "@/app/anthropic/AnthropicTypes";
import { listPageNumbers } from "@/app/storedPDF/pageCache/pageCacheLogic";
import type { StoredPdfDoc } from "@/app/storedPDF/StoredPdfTypes";
import { findAttachProblem } from "@/app/learn/admin/claude/claudeCardsLogic";

// Pure, so the rules for opening pages can be read and tried without a store or a tool loop.

export type ShowPagesPlan =
  | { ok: true; reference: PageReferenceBlock; newPageCount: number; alreadyHeldCount: number }
  | { ok: false; message: string };

/**
 * Decides whether a range of PDF pages can be opened, and how many of them are new to the conversation.
 * A refusal is a message for Claude, which reads it as a tool error and can correct the range. The limit
 * is on pages held in all, because every page in the conversation is sent on every call.
 */
export function planShowPages({
  doc,
  firstPage,
  lastPage,
  heldPageNumbers,
}: {
  doc: StoredPdfDoc | undefined;
  firstPage: number;
  lastPage: number;
  heldPageNumbers: ReadonlySet<number>;
}): ShowPagesPlan {
  if (doc === undefined) return { ok: false, message: "The PDF for this conversation is not available." };
  const problem = findAttachProblem({ doc, firstPage, lastPage });
  if (problem !== null) return { ok: false, message: `${problem} The PDF has ${doc.pageCount} pages.` };

  const requestedPageNumbers = listPageNumbers({ firstPage, lastPage });
  const newPageCount = requestedPageNumbers.filter((pageNumber) => !heldPageNumbers.has(pageNumber)).length;
  if (heldPageNumbers.size + newPageCount > MAX_DOCUMENTS_PER_REQUEST) {
    return {
      ok: false,
      message:
        `You already hold ${heldPageNumbers.size} pages, and opening ${newPageCount} more would pass the limit of ` +
        `${MAX_DOCUMENTS_PER_REQUEST} pages in one conversation. Tell the manager, and work from the pages you hold.`,
    };
  }
  return {
    ok: true,
    reference: { type: "pageReference", pdfKey: doc.pdfKey, firstPage, lastPage },
    newPageCount,
    alreadyHeldCount: requestedPageNumbers.length - newPageCount,
  };
}

/** What Claude is told after opening pages. The pages themselves follow the result as documents. */
export function buildShowPagesResult({
  fileName,
  firstPage,
  lastPage,
  newPageCount,
  alreadyHeldCount,
}: {
  fileName: string;
  firstPage: number;
  lastPage: number;
  newPageCount: number;
  alreadyHeldCount: number;
}): string {
  if (newPageCount === 0) {
    return `You already hold PDF pages ${firstPage} to ${lastPage} of "${fileName}". Nothing was added.`;
  }
  const held = alreadyHeldCount > 0 ? ` ${alreadyHeldCount} of the pages in that range were already held and are not repeated.` : "";
  return (
    `Opened PDF pages ${firstPage} to ${lastPage} of "${fileName}": ${newPageCount} new ` +
    `${newPageCount === 1 ? "page is" : "pages are"} attached after this result, each titled with its PDF page number.${held}`
  );
}
