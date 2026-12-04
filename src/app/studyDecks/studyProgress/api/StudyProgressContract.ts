import { ApiContract } from "@/lib/api/types/ApiContract";
import { DataResponse } from "@/lib/api/types/responses";
import type { DeckProgressReport } from "@/app/studyDecks/studyProgress/StudyProgressTypes";

export interface StudyProgressContract extends ApiContract {
  /**
   * Every learner's progress on one deck: a row per live assignment, with their answers totalled by
   * the database (never loaded row by row). It names a person's study record, so it has its own
   * capability, `studyProgress.read`. A deck nobody is assigned gives an empty report, and a deck
   * that does not exist gives one with no rows and no cards.
   */
  getDeckProgress: {
    params: { deckKey: string };
    result: DataResponse<DeckProgressReport>;
  };
}
