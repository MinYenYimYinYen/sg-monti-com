import { CreatedUpdated } from "@/lib/mongoose/mongooseTypes";
import { STUDY_DECK_STATUSES } from "@/app/studyDecks/studyDeckConst";

export type StudyDeckStatus = (typeof STUDY_DECK_STATUSES)[number];

/**
 * A deck of study cards. Publication is deck-level: a deck stays editable after it is published
 * and assigned.
 *
 * `createdBySaId` is authored content (src/lib/mongoose/mongo.readme.md section 4): the deck is
 * still useful to the team without its author, so it is kept when the user is deleted and is not in
 * `deleteUserReferences`. It is set on insert only.
 */
export type StudyDeckDoc = CreatedUpdated & {
  deckKey: string;
  title: string;
  description: string;
  status: StudyDeckStatus;
  createdBySaId: string;
};

/** What the client sends to save a deck. The key is minted client-side when the deck is first made. */
export type SaveStudyDeckParams = {
  deckKey: string;
  title: string;
  description: string;
  status: StudyDeckStatus;
};
