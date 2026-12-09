import { createSelector } from "@reduxjs/toolkit";
import type { AppState } from "@/store";
import { latestContextTokens, sumConversationTotals } from "@/app/anthropic/anthropicLogic";
import { collectPageReferences } from "@/app/learn/admin/claude/claudeCardsLogic";
import { findPendingProposal } from "@/app/learn/admin/claude/_tools/proposeCardsLogic";

const selectSessionId = (state: AppState) => state.claudeCards.sessionId;
const selectTarget = (state: AppState) => state.claudeCards.target;
const selectTurns = (state: AppState) => state.claudeCards.turns;
const selectQueuedReferences = (state: AppState) => state.claudeCards.queuedReferences;
const selectPendingText = (state: AppState) => state.claudeCards.pendingText;
const selectApprovedToolUseId = (state: AppState) => state.claudeCards.approvedToolUseId;
const selectApprovalPlan = (state: AppState) => state.claudeCards.approvalPlan;
const selectIsApproving = (state: AppState) => state.claudeCards.isApproving;
const selectUnannouncedApproval = (state: AppState) => state.claudeCards.unannouncedApproval;

const selectImageSearchAllowed = (state: AppState) => state.claudeCards.imageSearchAllowed;

const selectTotals =createSelector([selectTurns], (turns) => sumConversationTotals(turns));
const selectContextTokens = createSelector([selectTurns], (turns) => latestContextTokens(turns));

/** The ranges in the turns Claude was actually given. A turn that was trimmed takes its ranges with it. */
const selectHeldPageReferences = createSelector([selectTurns], (turns) => collectPageReferences(turns));

/** The cards Claude last delivered that the manager has not approved, read from the kept turns. */
const selectPendingProposal = createSelector([selectTurns, selectApprovedToolUseId], (turns, approvedToolUseId) =>
  findPendingProposal({ turns, approvedToolUseId }),
);

export const claudeCardsSelect = {
  sessionId: selectSessionId,
  target: selectTarget,
  turns: selectTurns,
  queuedReferences: selectQueuedReferences,
  pendingText: selectPendingText,
  approvalPlan: selectApprovalPlan,
  isApproving: selectIsApproving,
  unannouncedApproval: selectUnannouncedApproval,
  imageSearchAllowed: selectImageSearchAllowed,
  totals: selectTotals,
  contextTokens: selectContextTokens,
  heldPageReferences: selectHeldPageReferences,
  pendingProposal: selectPendingProposal,
};
