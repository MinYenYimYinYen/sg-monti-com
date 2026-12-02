import { CreatedUpdated } from "@/lib/mongoose/mongooseTypes";

/**
 * A deck of study cards. There is no draft or published state: a student only reaches a deck
 * through an assignment, so the manager decides when it is ready by assigning it. A deck stays
 * editable after it is assigned.
 *
 * `createdBySaId` is authored content (src/lib/mongoose/mongo.readme.md section 4): the deck is
 * still useful to the team without its author, so it is kept when the user is deleted and is not in
 * `deleteUserReferences`. It is set on insert only.
 */
export type StudyDeckDoc = CreatedUpdated & {
  deckKey: string;
  title: string;
  description: string;
  createdBySaId: string;
};

/** What the client sends to save a deck. The key is minted client-side when the deck is first made. */
export type SaveStudyDeckParams = {
  deckKey: string;
  title: string;
  description: string;
};
