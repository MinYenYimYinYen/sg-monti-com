import type { AppState } from "@/store";

const selectReportByDeckKey = (state: AppState) => state.studyProgress.reportByDeckKey;

export const studyProgressSelect = {
  reportByDeckKey: selectReportByDeckKey,
};
