import { z } from "zod";
import { findToolUses } from "@/app/anthropic/anthropicLogic";
import type { ChatTurn } from "@/app/anthropic/AnthropicTypes";
import { PROPOSE_CARDS_TOOL_NAME } from "@/app/learn/admin/claude/claudeCardsConst";
import { buildPhotoCredit, type StoredCommonsPhoto } from "@/app/learn/admin/claude/_tools/commonsLogic";
import {
  findPictureProblem,
  proposedPictureSchema,
  readSavedPicture,
  type ProposedPicture,
} from "@/app/learn/admin/claude/_tools/pictureLogic";
import { cardAnswerSchema, parseCardAnswer } from "@/app/studyDecks/studySections/studyCards/studyCardSchema";
import {
  CARD_NOTE_MAX_CHARS,
  CARD_PROMPT_MAX_CHARS,
} from "@/app/studyDecks/studySections/studyCards/studyCardConst";
import type { CardAnswer, SaveStudyCardParams } from "@/app/studyDecks/studySections/studyCards/StudyCardTypes";

// Pure, so the validation, the numbering and the reading back of proposals can be tried without a store.
// A proposal is not stored: it is the latest `proposeStudyCards` call in the turns that were kept, so a
// turn that was trimmed out of the history takes its proposal with it.

/**
 * A Wikimedia Commons photo for the card, by the file title from a search result. Claude never supplies a
 * URL: the server finds the file from the title, so a made-up title finds nothing.
 */
export const proposedCommonsPhotoSchema = z
  .object({
    fileTitle: z.string().min(6).max(300).startsWith("File:").describe('The file title exactly as the search result gave it, such as "File:Sitophilus oryzae.jpg".'),
  })
  .describe(
    "Optional: a photo for the card, from Commons photos you were shown by searchCommonsImages. It is saved with the card, " +
      "credited in the card's note, and shown before the learner answers, so it must not give the answer away. " +
      "Use this or picture, not both.",
  );

export type ProposedCommonsPhoto = z.infer<typeof proposedCommonsPhotoSchema>;

/**
 * One card as Claude sends it. The answer uses the server's own schema, so a card that passes here is
 * one the server will save. There is no note: the code writes the source note, so Claude cannot misquote it.
 */
export const proposedCardInputSchema = z.object({
  prompt: z
    .string()
    .trim()
    .min(1)
    .max(CARD_PROMPT_MAX_CHARS)
    .describe("What the learner is asked. For a list, the list's name."),
  answer: cardAnswerSchema,
  sourcePage: z
    .number()
    .int()
    .min(1)
    .describe("The PDF page number (not the printed page number) the card's content is on. The first, if it runs across pages."),
  picture: proposedPictureSchema.optional(),
  commonsPhoto: proposedCommonsPhotoSchema.optional(),
});

export type ProposedCardInput = z.infer<typeof proposedCardInputSchema>;

/** A card as the manager sees it: numbered from 1, so "card 6" means the same to the manager and to Claude. */
export type ProposedCard = {
  number: number;
  prompt: string;
  answer: CardAnswer;
  sourcePage: number;
  /** Where on a page the card's picture is. Null for a card with none. */
  picture: ProposedPicture | null;
  /** A Commons photo that is saved with the card on approval. Null for a card with none. */
  commonsPhoto: ProposedCommonsPhoto | null;
};

/** `toolUseId` identifies the call, so an approved proposal can be told from a later one. */
export type Proposal = { toolUseId: string; cards: ProposedCard[] };

/** One message listing every card that cannot be delivered, so Claude fixes them all in one go. */
export function findProposalProblems({
  cards,
  heldPageNumbers,
  shownPhotoTitles,
}: {
  cards: ProposedCardInput[];
  heldPageNumbers: ReadonlySet<number>;
  /** The Commons file titles Claude was shown, so it cannot propose a photo it never saw. */
  shownPhotoTitles: ReadonlySet<string>;
}): string[] {
  const problems: string[] = [];
  cards.forEach((card, index) => {
    if (card.commonsPhoto !== undefined) {
      if (card.picture !== undefined) {
        problems.push(`Card ${index + 1}: give it a picture or a commonsPhoto, not both.`);
      }
      if (!shownPhotoTitles.has(card.commonsPhoto.fileTitle)) {
        problems.push(
          `Card ${index + 1}: "${card.commonsPhoto.fileTitle}" is not a photo you were shown. Use a file title from a ` +
            `searchCommonsImages result whose photo was attached.`,
        );
      }
    }
    if (!heldPageNumbers.has(card.sourcePage)) {
      problems.push(
        `Card ${index + 1}: PDF page ${card.sourcePage} is not one of the pages you hold. Open it with showPages first, ` +
          `or correct the number (printed page numbers are not PDF page numbers).`,
      );
    }
    const pictureProblem =
      card.picture === undefined ? null : findPictureProblem({ picture: card.picture, heldPageNumbers });
    if (pictureProblem !== null) problems.push(`Card ${index + 1}: ${pictureProblem}`);
  });
  return problems;
}

/** What Claude is told after a delivery: the numbered list it will be asked to revise. */
export function formatProposalResult(cards: ProposedCardInput[]): string {
  const lines = cards.map((card, index) => {
    const picture =
      card.picture !== undefined
        ? `, with a picture from PDF page ${card.picture.page}`
        : card.commonsPhoto !== undefined
          ? `, with the Commons photo ${card.commonsPhoto.fileTitle}`
          : "";
    return `${index + 1}. ${card.prompt} (PDF page ${card.sourcePage}${picture})`;
  });
  return [
    `Delivered ${cards.length} ${cards.length === 1 ? "card" : "cards"} to the manager's Proposals tab, replacing any earlier list. ` +
      "The manager refers to cards by these numbers:",
    ...lines,
    "Do not write the cards out again in your reply.",
  ].join("\n");
}

/** The note a saved card carries. The file name is clipped so the page number always fits. */
export function buildSourceNote({ fileName, pageNumber }: { fileName: string; pageNumber: number }): string {
  const suffix = `, PDF page ${pageNumber}`;
  return `${fileName.slice(0, CARD_NOTE_MAX_CHARS - suffix.length)}${suffix}`;
}

/**
 * The note of a card with a Commons photo: the page, then the photo's credit. The credit is a license
 * condition, so it is what is kept if the two do not fit in the note's limit, and the credit's own parts
 * are already short (the author is clipped when read).
 */
export function buildCardNote({
  fileName,
  pageNumber,
  photo,
}: {
  fileName: string;
  pageNumber: number;
  photo: StoredCommonsPhoto | null;
}): string {
  const source = buildSourceNote({ fileName, pageNumber });
  if (photo === null) return source;
  const credit = buildPhotoCredit(photo);
  const both = `${source}. ${credit}`;
  return both.length <= CARD_NOTE_MAX_CHARS ? both : credit.slice(0, CARD_NOTE_MAX_CHARS);
}

/** The proposal the manager has not approved yet, or null when there is none or it was already saved. */
export function findPendingProposal({
  turns,
  approvedToolUseId,
}: {
  turns: ChatTurn[];
  approvedToolUseId: string | null;
}): Proposal | null {
  const latest = findLatestProposal(turns);
  return latest !== null && latest.toolUseId !== approvedToolUseId ? latest : null;
}

/**
 * The saves for an approval, one per card, in the order Claude delivered them. Every key and position
 * comes from the plan, which is made once, so running this again after a failure produces the same saves
 * and the ones that already went through change nothing. A card has no tags, and its note names the PDF
 * page, so the manager can find the source from the deck screen later.
 *
 * `photos` holds the Commons photos already stored, by card index. Such a card carries that image and the
 * photo's credit in its note. `pictureKeys` holds the key of each box cut from a PDF page and stored, by card
 * index. Such a card carries that image whole (`crop: null`: the stored picture is already only the box).
 */
export function buildApprovalSaves({
  cards,
  plan,
  deckKey,
  sectionKey,
  fileName,
  photos,
  pictureKeys,
}: {
  cards: ProposedCard[];
  plan: { cardKeys: string[]; firstSortOrder: number };
  deckKey: string;
  sectionKey: string;
  fileName: string;
  photos: ReadonlyMap<number, StoredCommonsPhoto>;
  pictureKeys: ReadonlyMap<number, string>;
}): SaveStudyCardParams[] {
  return cards.map((card, index) => {
    const photo = photos.get(index) ?? null;
    const pictureKey = pictureKeys.get(index) ?? null;
    return {
      cardKey: plan.cardKeys[index],
      deckKey,
      sectionKey,
      sortOrder: plan.firstSortOrder + index,
      prompt: card.prompt.trim(),
      answer: card.answer,
      note: buildCardNote({ fileName, pageNumber: card.sourcePage, photo }),
      tags: [],
      image: photo !== null ? { imageKey: photo.imageKey, crop: null } : pictureKey !== null ? { imageKey: pictureKey, crop: null } : null,
    };
  });
}

/** The line that tells Claude the cards are in the deck. It goes at the start of the next prompt. */
export function buildApprovalNote({ cardCount, sectionTitle }: { cardCount: number; sectionTitle: string }): string {
  return (
    `[Note from the app: the manager approved your last list, and ${cardCount} ${cardCount === 1 ? "card was" : "cards were"} ` +
    `saved to the section "${sectionTitle}". They are in the deck now. Do not propose them again unless asked.]`
  );
}

/**
 * Lenient on purpose, unlike the tool's own schema: the input was checked when the tool ran, and a
 * conversation saved under an older schema must still be readable.
 */
const savedProposalInputSchema = z.object({
  cards: z.array(
    z.object({
      prompt: z.string(),
      answer: z.unknown(),
      sourcePage: z.number(),
      picture: z.unknown().optional(),
      commonsPhoto: z.unknown().optional(),
    }),
  ),
});

/** Lenient like `readSavedPicture`: a photo that does not parse is no photo. */
function readSavedCommonsPhoto(rawPhoto: unknown): ProposedCommonsPhoto | null {
  const parsed = proposedCommonsPhotoSchema.safeParse(rawPhoto);
  return parsed.success ? parsed.data : null;
}

function readSavedCards(rawInput: unknown): ProposedCard[] | null {
  const parsed = savedProposalInputSchema.safeParse(rawInput);
  if (!parsed.success || parsed.data.cards.length === 0) return null;
  const cards: ProposedCard[] = [];
  for (const [index, savedCard] of parsed.data.cards.entries()) {
    const answer = parseCardAnswer(savedCard.answer);
    if (!answer.ok) return null;
    cards.push({
      number: index + 1,
      prompt: savedCard.prompt,
      answer: answer.answer,
      sourcePage: savedCard.sourcePage,
      picture: readSavedPicture(savedCard.picture),
      commonsPhoto: readSavedCommonsPhoto(savedCard.commonsPhoto),
    });
  }
  return cards;
}

/**
 * The proposal Claude last delivered, read from the kept turns: the latest `proposeStudyCards` call whose
 * result was not an error. A call replaces the whole list, so the latest one is the proposal. Null when
 * Claude has not delivered one.
 */
export function findLatestProposal(turns: ChatTurn[]): Proposal | null {
  let latest: Proposal | null = null;
  for (const turn of turns) {
    if (turn.replies.length === 0) continue;

    const failedToolUseIds = new Set<string>();
    for (const reply of turn.replies) {
      for (const block of reply.content) {
        if (block.type === "tool_result" && block.is_error) failedToolUseIds.add(block.tool_use_id);
      }
    }

    for (const reply of turn.replies) {
      if (reply.role !== "assistant") continue;
      for (const toolUse of findToolUses(reply.content)) {
        if (toolUse.name !== PROPOSE_CARDS_TOOL_NAME || failedToolUseIds.has(toolUse.id)) continue;
        const cards = readSavedCards(toolUse.input);
        if (cards !== null) latest = { toolUseId: toolUse.id, cards };
      }
    }
  }
  return latest;
}
