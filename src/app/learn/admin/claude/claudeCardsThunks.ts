import type { AppThunk } from "@/store";
import { buildChatTurn, flattenConversation } from "@/app/anthropic/anthropicLogic";
import { runToolLoop } from "@/app/anthropic/anthropicToolLoop";
import type { ChatMessage, ContentBlock } from "@/app/anthropic/AnthropicTypes";
import { claudeSessionActions } from "@/app/claudeSession/claudeSessionSlice";
import { sendViaClaudeCardsApi, storeCommonsImageViaClaudeCardsApi } from "@/app/learn/admin/claude/claudeCardsClient";
import { storeProposedPicture } from "@/app/learn/admin/claude/claudeCardsPictureStore";
import type { StoredCommonsPhoto } from "@/app/learn/admin/claude/_tools/commonsLogic";
import {
  CLAUDE_CARDS_CACHE_TTL,
  CLAUDE_CARDS_MAX_TOKENS,
  CLAUDE_CARDS_MODEL,
  CLAUDE_CARDS_SESSION_KIND,
} from "@/app/learn/admin/claude/claudeCardsConst";
import { collectPageReferences, collectShownPhotoTitles, findConversationPdfKey } from "@/app/learn/admin/claude/claudeCardsLogic";
import { CLAUDE_CARDS_SYSTEM_PROMPT } from "@/app/learn/admin/claude/claudeCardsPrompt";
import { claudeCardsSelect } from "@/app/learn/admin/claude/claudeCardsSelect";
import { claudeCardsActions } from "@/app/learn/admin/claude/claudeCardsSlice";
import { createClaudeCardsTools } from "@/app/learn/admin/claude/claudeCardsTools";
import { buildApprovalNote } from "@/app/learn/admin/claude/_tools/proposeCardsLogic";
import { AppError } from "@/lib/errors/AppError";
import { handleError } from "@/lib/errors/errorHandler";
import { nextSortOrder } from "@/lib/primatives/typeUtils/reorderKeys";
import { storedImageActions } from "@/app/storedImage/storedImageSlice";
import { storedPdfSelect } from "@/app/storedPDF/storedPdfSelect";
import { studyCardSelect } from "@/app/studyDecks/studySections/studyCards/studyCardSelect";
import { studyCardActions } from "@/app/studyDecks/studySections/studyCards/studyCardSlice";
import { studySectionSelect } from "@/app/studyDecks/studySections/studySectionSelect";
import { buildApprovalSaves } from "@/app/learn/admin/claude/_tools/proposeCardsLogic";

/**
 * Sends one prompt: the queued page references, a note if the manager just saved cards, and the text go
 * in as one user message. The route expands the references into page documents, Claude may open more pages
 * and deliver cards through its tools, and the finished turn is kept in state and saved in the background.
 *
 * A plain thunk rather than a `createStandardThunk`, as in `askAway`: a prompt can take minutes and
 * must finish even if the manager navigates away, and it stays out of `uiSlice` because the chat shows
 * its own waiting state.
 */
export const sendClaudeCardsPrompt =
  ({ text }: { text: string }): AppThunk<Promise<void>> =>
  async (dispatch, getState) => {
    const trimmedText = text.trim();
    const startState = getState();
    // Not while cards are being saved: the note that tells Claude about them is not written until they are.
    if (trimmedText === "" || claudeCardsSelect.pendingText(startState) !== null) return;
    if (claudeCardsSelect.isApproving(startState)) return;

    let sessionId = claudeCardsSelect.sessionId(startState);
    if (sessionId === null) {
      sessionId = crypto.randomUUID();
      dispatch(claudeCardsActions.sessionStarted(sessionId));
    }

    const previousTurns = claudeCardsSelect.turns(startState);
    const referencesForPrompt = claudeCardsSelect.queuedReferences(startState);
    const approval = claudeCardsSelect.unannouncedApproval(startState);
    const promptBlocks: ContentBlock[] = [
      ...referencesForPrompt,
      ...(approval === null ? [] : [{ type: "text" as const, text: buildApprovalNote(approval) }]),
      { type: "text", text: trimmedText },
    ];
    const prompt: ChatMessage = { role: "user", content: promptBlocks };
    dispatch(claudeCardsActions.promptSent(trimmedText));

    try {
      const loop = await runToolLoop({
        send: sendViaClaudeCardsApi,
        params: {
          model: CLAUDE_CARDS_MODEL,
          system: CLAUDE_CARDS_SYSTEM_PROMPT,
          messages: [...flattenConversation(previousTurns), prompt],
          cacheTtl: CLAUDE_CARDS_CACHE_TTL,
          maxTokens: CLAUDE_CARDS_MAX_TOKENS,
        },
        tools: createClaudeCardsTools({
          getState,
          dispatch,
          heldReferences: [...collectPageReferences(previousTurns), ...referencesForPrompt],
          shownPhotoTitles: collectShownPhotoTitles(previousTurns),
        }),
      });

      // Toasted by handleError, and also kept on the turn so the failure stays visible in the chat.
      const errorMessage = loop.error === null ? null : handleError(loop.error).message;
      const turn = buildChatTurn({ prompt, model: CLAUDE_CARDS_MODEL, loop, errorMessage });

      dispatch(
        claudeCardsActions.turnFinished({
          turn,
          requeuedReferences: loop.replies.length === 0 ? referencesForPrompt : [],
        }),
      );

      // Saving is background work. If it fails the turn is still here, and the failure is toasted.
      dispatch(
        claudeSessionActions.appendTurn({
          params: {
            sessionId,
            kind: CLAUDE_CARDS_SESSION_KIND,
            turn: { ...turn, system: CLAUDE_CARDS_SYSTEM_PROMPT },
          },
          config: { showLoading: false },
        }),
      );
    } catch (e) {
      handleError(e);
      dispatch(claudeCardsActions.turnFinished({ turn: null, requeuedReferences: referencesForPrompt }));
    }
  };

/**
 * Saves the cards Claude last delivered into the chosen section, one at a time, in Claude's order. The
 * keys and the first position are decided once and kept (`approvalPlanned`), so a failure part way
 * leaves the saved cards saved and a retry repeats the same saves: the ones that went through change
 * nothing and the rest are written. Only when every card is saved is the delivery marked approved, which
 * empties the Proposals tab and tells Claude on the next prompt.
 *
 * A plain thunk, like the prompt: it reads the proposal and the section as they are when it runs, and a
 * failed save has already been toasted by the card thunk, so this only stops.
 */
export const approveClaudeCardsProposal =
  (): AppThunk<Promise<void>> => async (dispatch, getState) => {
    const startState = getState();
    // Not while a prompt is being answered: the delivery on screen may be replaced when it ends.
    if (claudeCardsSelect.pendingText(startState) !== null || claudeCardsSelect.isApproving(startState)) return;
    const proposal = claudeCardsSelect.pendingProposal(startState);
    const target = claudeCardsSelect.target(startState);
    if (proposal === null || target === null) return;

    dispatch(claudeCardsActions.approvalStarted());
    try {
      // The next free position in the section needs its cards, and they load per deck when someone looks at it.
      await dispatch(
        studyCardActions.getStudyCardsByDeck({
          params: { deckKeys: [target.deckKey] },
          config: { loadingMsg: "Loading cards..." },
        }),
      );

      const state = getState();
      // The next position is worked out from the section's cards, so a failed load must not read as "empty".
      // The load has toasted why, and nothing was saved, so the manager can try again.
      if (!studyCardSelect.loadedDeckKeys(state).includes(target.deckKey)) return;
      const section = studySectionSelect.docByKey(state).get(target.sectionKey);
      if (section === undefined || section.deckKey !== target.deckKey) {
        throw new AppError({
          message: "The section these cards were meant for is gone. Choose a section and approve again.",
          type: "VALIDATION_ERROR",
          statusCode: 400,
        });
      }

      const existingPlan = claudeCardsSelect.approvalPlan(state);
      const plan =
        existingPlan !== null && existingPlan.toolUseId === proposal.toolUseId
          ? existingPlan
          : {
              toolUseId: proposal.toolUseId,
              cardKeys: proposal.cards.map(() => crypto.randomUUID()),
              imageKeys: proposal.cards.map(() => crypto.randomUUID()),
              firstSortOrder: nextSortOrder(
                (studyCardSelect.docsBySectionKey(state).get(target.sectionKey) ?? []).map((card) => card.sortOrder),
              ),
            };
      dispatch(claudeCardsActions.approvalPlanned(plan));

      const pdfKey = findConversationPdfKey(claudeCardsSelect.heldPageReferences(state));
      const fileName = (pdfKey === null ? undefined : storedPdfSelect.docByKey(state).get(pdfKey)?.fileName) ?? "the PDF";
      // Photos are copied into the store first, because a card's save checks that its image exists. A photo
      // that cannot be stored stops here with nothing saved, and the toast says which one.
      const photos = new Map<number, StoredCommonsPhoto>();
      for (const [index, card] of proposal.cards.entries()) {
        if (card.commonsPhoto === null) continue;
        const photo = await storeCommonsImageViaClaudeCardsApi({
          imageKey: plan.imageKeys[index],
          fileTitle: card.commonsPhoto.fileTitle,
        });
        // The server stored it, so the client is told: the card's picture needs the size from this list.
        dispatch(storedImageActions.imageStored(photo.doc));
        photos.set(index, photo);
      }

      // A box on a PDF page is cut out of the page here, in the browser that holds it, and stored the same way.
      // A card with a Commons photo is never also given a box (`findProposalProblems`).
      const pictureKeys = new Map<number, string>();
      for (const [index, card] of proposal.cards.entries()) {
        if (card.picture === null || card.commonsPhoto !== null) continue;
        if (pdfKey === null) {
          throw new AppError({
            message: "No PDF pages are attached to this conversation, so a picture cannot be cut from them.",
            type: "VALIDATION_ERROR",
            statusCode: 400,
          });
        }
        const isStored = await dispatch(
          storeProposedPicture({ pdfKey, picture: card.picture, imageKey: plan.imageKeys[index] }),
        );
        // `createStoredImage` has toasted why. Stopping keeps the plan, so a second press finishes the job.
        if (!isStored) return;
        pictureKeys.set(index, plan.imageKeys[index]);
      }

      const saves = buildApprovalSaves({
        cards: proposal.cards,
        plan,
        deckKey: target.deckKey,
        sectionKey: target.sectionKey,
        fileName,
        photos,
        pictureKeys,
      });

      for (const params of saves) {
        const result = await dispatch(
          studyCardActions.saveStudyCard({ params, config: { force: true, showLoading: false } }),
        );
        // The card thunk has toasted why. Stopping keeps the plan, so a second press finishes the job.
        if (result.meta.requestStatus === "rejected") return;
      }

      dispatch(
        claudeCardsActions.proposalApproved({
          toolUseId: proposal.toolUseId,
          cardCount: saves.length,
          sectionTitle: section.title,
        }),
      );
    } catch (e) {
      handleError(e);
    } finally {
      dispatch(claudeCardsActions.approvalFinished());
    }
  };
