import { isSameCardAnswer, isSameCardImage } from "@/app/studyDecks/studySections/studyCards/studyCardLogic";
import type {
  CardImage,
  CardImageCrop,
  SaveStudyCardParams,
  StudyCardDoc,
} from "@/app/studyDecks/studySections/studyCards/StudyCardTypes";
import {
  answerDraftFromAnswer,
  draftAnswer,
  emptyAnswerDraft,
  findAnswerProblem,
  hasAnswerContent,
  type AnswerDraft,
  type CardAnswerFormat,
} from "@/app/learn/admin/_lib/cardAnswerDraft";
import type { StudyCardFace } from "@/app/learn/_lib/studyCardFace";

/**
 * What the card editor holds while the manager types: the card's section, prompt, answer, note and
 * picture. The picture is its key, and the crop on it: a key that is not stored yet belongs to a
 * picture waiting in the paste queue, and is stored when the card is saved. A crop belongs to one
 * particular picture, so it is null whenever there is no picture and starts null for a new one
 * (`replacePicture` in the editor). Tags are not in the draft: a save carries the card's own, and a
 * new card starts with none (tags have no screen, by decision).
 */
export type CardDraft = AnswerDraft & {
  sectionKey: string;
  prompt: string;
  note: string;
  imageKey: string | null;
  crop: CardImageCrop | null;
};

/** The draft's picture as a card holds it: the key and its crop, or none. */
export function draftImage(draft: Pick<CardDraft, "imageKey" | "crop">): CardImage | null {
  return draft.imageKey === null ? null : { imageKey: draft.imageKey, crop: draft.crop };
}

/**
 * The saved card as a draft, or an empty draft for a card that is not made yet, in
 * `initialSectionKey` and `initialFormat` (so "Save and add another" keeps both).
 */
export function draftFromCard({
  card,
  initialSectionKey,
  initialFormat,
}: {
  card: StudyCardDoc | null;
  initialSectionKey: string;
  initialFormat: CardAnswerFormat;
}): CardDraft {
  if (card === null) {
    return {
      ...emptyAnswerDraft(initialFormat),
      sectionKey: initialSectionKey,
      prompt: "",
      note: "",
      imageKey: null,
      crop: null,
    };
  }
  return {
    ...answerDraftFromAnswer(card.answer),
    sectionKey: card.sectionKey,
    prompt: card.prompt,
    note: card.note,
    imageKey: card.image?.imageKey ?? null,
    crop: card.image?.crop ?? null,
  };
}

/**
 * True when saving would change something, so closing needs a warning. Compared trimmed, because
 * the server trims what it stores, and compared the way the server compares (`isSameCardAnswer`).
 * For a new card it is any text or a picture: choosing a section or format alone is not worth a
 * warning.
 */
export function isDraftDirty({ draft, card }: { draft: CardDraft; card: StudyCardDoc | null }): boolean {
  if (card === null) {
    return draft.prompt.trim() !== "" || draft.note.trim() !== "" || hasAnswerContent(draft) || draft.imageKey !== null;
  }
  return (
    draft.sectionKey !== card.sectionKey ||
    draft.prompt.trim() !== card.prompt ||
    draft.note.trim() !== card.note ||
    !isSameCardImage(draftImage(draft), card.image) ||
    !isSameCardAnswer(draftAnswer(draft), card.answer)
  );
}

/** True when the server would accept the draft: a section, a prompt, an answer, and nothing over a limit. */
export function isDraftSavable(draft: CardDraft): boolean {
  return (
    draft.sectionKey !== "" &&
    draft.prompt.trim() !== "" &&
    hasAnswerContent(draft) &&
    findAnswerProblem(draft) === null
  );
}

/**
 * True when the draft is worth previewing: a prompt and an answer. It does not need a section or to
 * be within the limits, because a preview saves nothing.
 */
export function isDraftPreviewable(draft: CardDraft): boolean {
  return draft.prompt.trim() !== "" && hasAnswerContent(draft);
}

/** The draft as the learner would see it if it were saved now. */
export function faceFromDraft(draft: CardDraft): StudyCardFace {
  return {
    prompt: draft.prompt.trim(),
    answer: draftAnswer(draft),
    note: draft.note.trim(),
    image: draftImage(draft),
  };
}

/**
 * The params for `saveCard`. An existing card keeps its keys and tags, and keeps its position unless
 * the section changed, which moves it to the end of the destination (`destinationSortOrder`, the
 * next free position there). A new card takes `cardKey` and `deckKey`, goes at
 * `destinationSortOrder`, and starts with no tags. The picture and its crop are the draft's.
 */
export function buildSaveParams({
  draft,
  card,
  cardKey,
  deckKey,
  destinationSortOrder,
}: {
  draft: CardDraft;
  card: StudyCardDoc | null;
  cardKey: string;
  deckKey: string;
  destinationSortOrder: number;
}): SaveStudyCardParams {
  return {
    cardKey: card?.cardKey ?? cardKey,
    deckKey: card?.deckKey ?? deckKey,
    sectionKey: draft.sectionKey,
    sortOrder: card !== null && card.sectionKey === draft.sectionKey ? card.sortOrder : destinationSortOrder,
    prompt: draft.prompt.trim(),
    answer: draftAnswer(draft),
    note: draft.note.trim(),
    tags: card?.tags ?? [],
    image: draftImage(draft),
  };
}
