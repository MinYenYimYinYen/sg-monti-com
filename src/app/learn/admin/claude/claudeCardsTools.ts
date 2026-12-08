import { z } from "zod";
import type { AppDispatch, AppState } from "@/store";
import { defineTool } from "@/app/anthropic/anthropicTools";
import type { AnthropicTool, PageReferenceBlock } from "@/app/anthropic/AnthropicTypes";
import {
  MAX_PROPOSED_CARDS,
  PROPOSE_CARDS_TOOL_NAME,
  READ_SECTION_CARDS_MAX_CHARS,
  READ_SECTION_CARDS_TOOL_NAME,
  SHOW_PAGES_TOOL_NAME,
} from "@/app/learn/admin/claude/claudeCardsConst";
import { collectHeldPageNumbers, findConversationPdfKey } from "@/app/learn/admin/claude/claudeCardsLogic";
import { claudeCardsSelect } from "@/app/learn/admin/claude/claudeCardsSelect";
import {
  findProposalProblems,
  formatProposalResult,
  proposedCardInputSchema,
} from "@/app/learn/admin/claude/_tools/proposeCardsLogic";
import { formatSectionCards } from "@/app/learn/admin/claude/_tools/sectionCardsLogic";
import { buildShowPagesResult, planShowPages } from "@/app/learn/admin/claude/_tools/showPagesLogic";
import { storedPdfSelect } from "@/app/storedPDF/storedPdfSelect";
import { studyCardSelect } from "@/app/studyDecks/studySections/studyCards/studyCardSelect";
import { studyCardActions } from "@/app/studyDecks/studySections/studyCards/studyCardSlice";
import { studySectionSelect } from "@/app/studyDecks/studySections/studySectionSelect";

/**
 * The tools Claude can call. They run in the browser, and read what they need when called, not when built,
 * because a prompt can take several model calls.
 *
 * `heldReferences` is the page ranges Claude holds so far in this prompt: the earlier turns' and this
 * prompt's own. It is a list that `showPages` adds to, kept here because a page opened mid-prompt is not
 * in the store until the turn finishes, and the cards that follow in the same prompt must be able to cite
 * it. A turn that fails is trimmed away, and this list goes with it.
 *
 * `showPages` and `proposeStudyCards` change nothing in the store. A proposal is the latest
 * `proposeStudyCards` call in the kept turns, read back by `findLatestProposal`, so there is no second
 * copy to keep in step. The one dispatch is `readSectionCards` loading the deck's saved cards when Claude
 * asks for them, which the card thunk skips when the deck is already loaded.
 */
export function createClaudeCardsTools({
  getState,
  dispatch,
  heldReferences,
}: {
  getState: () => AppState;
  dispatch: AppDispatch;
  heldReferences: PageReferenceBlock[];
}): AnthropicTool[] {
  const showPages = defineTool({
    name: SHOW_PAGES_TOOL_NAME,
    description:
      "Opens a range of PDF pages of the PDF this conversation is about, so you can read them. Each page " +
      "is attached after the result as its own document titled with its PDF page number. Pages you already hold are not repeated. " +
      "Use PDF page numbers, not the printed page numbers in the book.",
    input: z
      .object({
        firstPage: z.number().int().min(1).describe("The first PDF page to open."),
        lastPage: z.number().int().min(1).describe("The last PDF page to open. The same as firstPage for one page."),
      })
      .refine(({ firstPage, lastPage }) => firstPage <= lastPage, {
        message: "firstPage must not be after lastPage.",
      }),
    // Synchronous on purpose: deciding and recording a range happen in one step, so two calls in the
    // same model reply cannot both count a page as new.
    run: ({ firstPage, lastPage }) => {
      const pdfKey = findConversationPdfKey(heldReferences);
      if (pdfKey === null) {
        throw new Error("No pages have been attached to this conversation, so there is no PDF to open. Ask the manager to attach some pages first.");
      }
      const doc = storedPdfSelect.docByKey(getState()).get(pdfKey);
      const plan = planShowPages({
        doc,
        firstPage,
        lastPage,
        heldPageNumbers: collectHeldPageNumbers({ references: heldReferences, pdfKey }),
      });
      if (!plan.ok) throw new Error(plan.message);

      const text = buildShowPagesResult({
        fileName: doc?.fileName ?? "the PDF",
        firstPage,
        lastPage,
        newPageCount: plan.newPageCount,
        alreadyHeldCount: plan.alreadyHeldCount,
      });
      // Nothing to attach when every page is already held, and nothing is added to the list.
      if (plan.newPageCount === 0) return text;
      heldReferences.push(plan.reference);
      return { text, attachments: [plan.reference] };
    },
  });

  const proposeStudyCards = defineTool({
    name: PROPOSE_CARDS_TOOL_NAME,
    description:
      "Delivers the study cards to the manager's Proposals tab. Every call is the complete list and replaces the earlier " +
      "one, so to revise, call it again with every card. Cards are shown to the manager and are not saved until they approve.",
    input: z.object({
      cards: z.array(proposedCardInputSchema).min(1).max(MAX_PROPOSED_CARDS).describe("Every card, in the order to show them."),
    }),
    run: ({ cards }) => {
      const pdfKey = findConversationPdfKey(heldReferences);
      const problems = findProposalProblems({
        cards,
        heldPageNumbers: collectHeldPageNumbers({ references: heldReferences, pdfKey }),
      });
      // One error for every bad card, so Claude fixes them in a single call. Nothing is delivered.
      if (problems.length > 0) {
        throw new Error(`Nothing was delivered.\n${problems.join("\n")}`);
      }
      return formatProposalResult(cards);
    },
  });

  const readSectionCards = defineTool({
    name: READ_SECTION_CARDS_TOOL_NAME,
    description:
      "Reads the cards already saved in the section these cards are for: each card's prompt, answer and source. " +
      "Use it before proposing cards, so you do not repeat what the deck already has, and whenever the manager asks " +
      "what is already covered. It reads the saved deck, not your proposal, and it takes no input.",
    input: z.object({}),
    run: async () => {
      const target = claudeCardsSelect.target(getState());
      if (target === null) {
        throw new Error("This conversation has no section, so there are no saved cards to read. Tell the manager to open it from a section.");
      }

      // Cards load per deck, and only when someone looks at them, so this screen may be reached with none.
      await dispatch(
        studyCardActions.getStudyCardsByDeck({
          params: { deckKeys: [target.deckKey] },
          config: { showLoading: false },
        }),
      );

      const state = getState();
      // A failed load has been toasted. It must not read as an empty section, or Claude would propose duplicates.
      if (!studyCardSelect.loadedDeckKeys(state).includes(target.deckKey)) {
        throw new Error("The saved cards could not be loaded just now. Tell the manager, and do not assume the section is empty.");
      }
      const section = studySectionSelect.docByKey(state).get(target.sectionKey);
      if (section === undefined || section.deckKey !== target.deckKey) {
        throw new Error("The section these cards are for is not available. Tell the manager.");
      }

      return formatSectionCards({
        sectionTitle: section.title,
        cards: studyCardSelect.docsBySectionKey(state).get(target.sectionKey) ?? [],
        maxChars: READ_SECTION_CARDS_MAX_CHARS,
      });
    },
  });

  return [showPages, readSectionCards, proposeStudyCards];
}
