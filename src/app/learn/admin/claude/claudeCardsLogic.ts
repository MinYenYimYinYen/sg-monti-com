import { MAX_DOCUMENTS_PER_REQUEST } from "@/app/anthropic/anthropicConst";
import { flattenConversation } from "@/app/anthropic/anthropicLogic";
import type { ChatTurn, PageReferenceBlock, ToolUseBlock } from "@/app/anthropic/AnthropicTypes";
import {
  PROPOSE_CARDS_TOOL_NAME,
  READ_SECTION_CARDS_TOOL_NAME,
  SEARCH_COMMONS_IMAGES_TOOL_NAME,
  SHOW_PAGES_TOOL_NAME,
} from "@/app/learn/admin/claude/claudeCardsConst";
import type { CardTarget } from "@/app/learn/admin/claude/claudeCardsSlice";
import { listPageNumbers } from "@/app/storedPDF/pageCache/pageCacheLogic";
import { findRangeProblem } from "@/app/storedPDF/storedPdfLogic";
import type { StoredPdfDoc } from "@/app/storedPDF/StoredPdfTypes";

/** Names one page range, so a list of references can be keyed and a chosen one found again. */
export function pageReferenceId({ pdfKey, firstPage, lastPage }: PageReferenceBlock): string {
  return `${pdfKey}:${firstPage}:${lastPage}`;
}

/**
 * The page ranges Claude holds, from the turns that were kept in the history. A turn trimmed out of
 * it takes its references with it, so the PDF panel never shows pages Claude was never given
 * (`01_openQuestions.md` 21). A range sent twice appears once, at its first position.
 */
export function collectPageReferences(turns: ChatTurn[]): PageReferenceBlock[] {
  const referencesById = new Map<string, PageReferenceBlock>();
  for (const message of flattenConversation(turns)) {
    for (const block of message.content) {
      if (block.type === "pageReference" && !referencesById.has(pageReferenceId(block))) {
        referencesById.set(pageReferenceId(block), block);
      }
    }
  }
  return [...referencesById.values()];
}

/**
 * The Commons file titles Claude was shown, from the turns that were kept. A card may only propose a photo
 * in this set. A turn trimmed out of the history takes its photos with it, as it does its page references.
 */
export function collectShownPhotoTitles(turns: ChatTurn[]): Set<string> {
  const titles = new Set<string>();
  for (const message of flattenConversation(turns)) {
    for (const block of message.content) {
      if (block.type === "commonsImageReference") titles.add(block.fileTitle);
    }
  }
  return titles;
}

/**
 * What opening the workspace from a section does to the conversation that is open: `resume` it (the same
 * section), `begin` a fresh one (nothing worth keeping), or `replace` one that has turns or pages queued,
 * which loses a proposal that was never approved, so the manager is asked first.
 */
export type LaunchPlan = "resume" | "begin" | "replace";

export function planClaudeLaunch({
  currentTarget,
  nextTarget,
  hasConversation,
}: {
  currentTarget: CardTarget | null;
  nextTarget: CardTarget;
  hasConversation: boolean;
}): LaunchPlan {
  const isSameSection =
    currentTarget !== null &&
    currentTarget.deckKey === nextTarget.deckKey &&
    currentTarget.sectionKey === nextTarget.sectionKey;
  if (isSameSection) return "resume";
  return hasConversation ? "replace" : "begin";
}

/**
 * A short line for one of this screen's tool calls, in place of the raw input. Null for any other tool, so
 * the chat falls back to its default. Reads the saved input leniently: a conversation saved under an older
 * schema must still show something.
 */
export function describeCardsToolCall(toolUse: ToolUseBlock): string | null {
  const input: object = typeof toolUse.input === "object" && toolUse.input !== null ? toolUse.input : {};
  if (toolUse.name === SHOW_PAGES_TOOL_NAME && "firstPage" in input && "lastPage" in input) {
    const { firstPage, lastPage } = input;
    return firstPage === lastPage ? `Opened PDF page ${String(firstPage)}` : `Opened PDF pages ${String(firstPage)} to ${String(lastPage)}`;
  }
  if (toolUse.name === PROPOSE_CARDS_TOOL_NAME && "cards" in input && Array.isArray(input.cards)) {
    const count = input.cards.length;
    return `Delivered ${count} ${count === 1 ? "card" : "cards"} to the Proposals tab`;
  }
  if (toolUse.name === READ_SECTION_CARDS_TOOL_NAME) return "Read the section's saved cards";
  if (toolUse.name === SEARCH_COMMONS_IMAGES_TOOL_NAME && "query" in input) {
    return `Searched Wikimedia Commons for "${String(input.query)}"`;
  }
  return null;
}

/**
 * The PDF a conversation is about: the first one it was given pages of. The tools work on this one only,
 * which keeps a page number unambiguous (two PDFs would both have a page 14) and means Claude never has
 * to name a PDF it cannot see the key of.
 */
export function findConversationPdfKey(references: PageReferenceBlock[]): string | null {
  return references[0]?.pdfKey ?? null;
}

/** The pages of the conversation's PDF that Claude holds, from every range it was given. */
export function collectHeldPageNumbers({
  references,
  pdfKey,
}: {
  references: PageReferenceBlock[];
  pdfKey: string | null;
}): Set<number> {
  const pageNumbers = new Set<number>();
  for (const reference of references) {
    if (reference.pdfKey !== pdfKey) continue;
    for (const pageNumber of listPageNumbers({ firstPage: reference.firstPage, lastPage: reference.lastPage })) {
      pageNumbers.add(pageNumber);
    }
  }
  return pageNumbers;
}

/** Why the chosen pages cannot be attached, or null when they can. */
export function findAttachProblem({
  doc,
  firstPage,
  lastPage,
}: {
  doc: StoredPdfDoc | undefined;
  firstPage: number;
  lastPage: number;
}): string | null {
  if (doc === undefined) return "Choose a PDF.";
  if (doc.status !== "complete") return "This PDF is not fully uploaded yet.";
  const rangeProblem = findRangeProblem({ firstPage, lastPage, pageCount: doc.pageCount });
  if (rangeProblem !== null) return rangeProblem;
  const pageCount = lastPage - firstPage + 1;
  if (pageCount > MAX_DOCUMENTS_PER_REQUEST) {
    return `That is ${pageCount} pages. One request can carry ${MAX_DOCUMENTS_PER_REQUEST}.`;
  }
  return null;
}
