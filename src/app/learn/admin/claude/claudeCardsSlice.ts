import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { ChatTurn, PageReferenceBlock } from "@/app/anthropic/AnthropicTypes";

/** Where cards from this conversation will go. Set by the launch button, from the section the manager was in. */
export type CardTarget = { deckKey: string; sectionKey: string };

/**
 * What an approval has decided, kept so a retry after a partial failure saves the same cards under the
 * same keys and positions. A save is safe to repeat only if nothing about it changes, and the next free
 * position in the section changes as soon as the first card is saved. `imageKeys` is one per card, used only
 * by a card with a Commons photo: the same key on a retry makes the photo's save a repeat, not a second copy.
 */
export type ApprovalPlan = { toolUseId: string; cardKeys: string[]; imageKeys: string[]; firstSortOrder: number };

/** What Claude is told at the start of the next prompt, so it does not propose cards that are already saved. */
export type UnannouncedApproval = { cardCount: number; sectionTitle: string };

/**
 * The live card-writing conversation. `claudeSession` holds the saved copy; this is the one being worked
 * on, so a failed save never loses it. It is in the store, not component state, so the manager can leave
 * for the deck screen to look at existing cards and return to the same conversation. One conversation
 * at a time, as in `askAway`.
 *
 * The proposed cards are not here: they are read from the kept turns (`findLatestProposal`), because they
 * only ever change when Claude delivers a new list. What is here is the part the conversation cannot say:
 * which delivery the manager approved.
 */
type ClaudeCardsState = {
  /** Minted on the first prompt, by the thunk, because a reducer must not generate ids. */
  sessionId: string | null;
  target: CardTarget | null;
  turns: ChatTurn[];
  /** Ranges chosen for the next prompt. They go into it as page references and are then cleared. */
  queuedReferences: PageReferenceBlock[];
  /** The prompt being answered, or null when idle. */
  pendingText: string | null;
  /** The `tool_use` id of the delivery that was saved. A later delivery has another id, so it shows. */
  approvedToolUseId: string | null;
  approvalPlan: ApprovalPlan | null;
  isApproving: boolean;
  unannouncedApproval: UnannouncedApproval | null;
  /**
   * The manager allowed Claude to search Wikimedia Commons for the next prompt. It is the gate for
   * `searchCommonsImages`, checked when the tool runs, and it is cleared when the prompt ends, so every
   * search is something the manager chose for that message.
   */
  imageSearchAllowed: boolean;
};

const initialState: ClaudeCardsState = {
  sessionId: null,
  target: null,
  turns: [],
  queuedReferences: [],
  pendingText: null,
  approvedToolUseId: null,
  approvalPlan: null,
  isApproving: false,
  unannouncedApproval: null,
  imageSearchAllowed: false,
};

const claudeCardsSlice = createSlice({
  name: "claudeCards",
  initialState,
  reducers: {
    sessionStarted(state, action: PayloadAction<string>) {
      state.sessionId = action.payload;
    },
    /**
     * The manager opened the workspace from a section. The same section resumes whatever is open; another
     * one starts a fresh conversation for it, because proposals made for one section must never be approved
     * into another. The button asks first when there is something to lose (`planClaudeLaunch`).
     */
    launched(state, action: PayloadAction<CardTarget>) {
      const { deckKey, sectionKey } = action.payload;
      if (state.target?.deckKey === deckKey && state.target.sectionKey === sectionKey) return state;
      return { ...initialState, target: action.payload };
    },
    referenceQueued(state, action: PayloadAction<PageReferenceBlock>) {
      state.queuedReferences.push(action.payload);
    },
    referenceUnqueued(state, action: PayloadAction<number>) {
      state.queuedReferences = state.queuedReferences.filter((_, index) => index !== action.payload);
    },
    /** The queued references travel in the prompt, so the queue is empty while it is answered. */
    promptSent(state, action: PayloadAction<string>) {
      state.pendingText = action.payload;
      state.queuedReferences = [];
    },
    /**
     * Ends a prompt. `turn` is null when the run threw before producing anything. A turn with no reply
     * is never resent, so the references it carried are not in the history: the thunk hands them back
     * in `requeuedReferences`, or the next prompt would ask about pages Claude was never given. The
     * same goes for the note about saved cards, which stays until a turn with a reply has carried it.
     */
    turnFinished(state, action: PayloadAction<{ turn: ChatTurn | null; requeuedReferences: PageReferenceBlock[] }>) {
      const { turn, requeuedReferences } = action.payload;
      if (turn !== null) state.turns.push(turn);
      if (turn !== null && turn.replies.length > 0) state.unannouncedApproval = null;
      state.queuedReferences = [...requeuedReferences, ...state.queuedReferences];
      state.pendingText = null;
      state.imageSearchAllowed = false;
    },
    imageSearchAllowedSet(state, action: PayloadAction<boolean>) {
      state.imageSearchAllowed = action.payload;
    },
    approvalStarted(state) {
      state.isApproving = true;
    },
    approvalPlanned(state, action: PayloadAction<ApprovalPlan>) {
      state.approvalPlan = action.payload;
    },
    approvalFinished(state) {
      state.isApproving = false;
    },
    proposalApproved(state, action: PayloadAction<{ toolUseId: string } & UnannouncedApproval>) {
      const { toolUseId, cardCount, sectionTitle } = action.payload;
      state.approvedToolUseId = toolUseId;
      state.approvalPlan = null;
      state.unannouncedApproval = { cardCount, sectionTitle };
    },
    /** Keeps the chosen target, so the manager can start over without choosing the section again. */
    conversationCleared(state) {
      return { ...initialState, target: state.target };
    },
  },
});

export const claudeCardsActions = claudeCardsSlice.actions;
export const claudeCardsReducer = claudeCardsSlice.reducer;
