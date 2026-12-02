import { z } from "zod";
import {
  STUDY_DECK_DESCRIPTION_MAX_LENGTH,
  STUDY_DECK_STATUSES,
  STUDY_DECK_TITLE_MAX_LENGTH,
} from "@/app/studyDecks/studyDeckConst";
import type { SaveStudyDeckParams } from "@/app/studyDecks/StudyDeckTypes";

// The route trusts nothing in the body.

const saveParamsSchema = z.object({
  deckKey: z.uuid(),
  title: z.string().trim().min(1, "A deck needs a title.").max(STUDY_DECK_TITLE_MAX_LENGTH),
  description: z.string().trim().max(STUDY_DECK_DESCRIPTION_MAX_LENGTH),
  status: z.enum(STUDY_DECK_STATUSES),
});

export type ParsedSaveParams = { ok: true; params: SaveStudyDeckParams } | { ok: false; message: string };

export function parseSaveParams(raw: unknown): ParsedSaveParams {
  const parsed = saveParamsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: `Invalid request. ${z.prettifyError(parsed.error)}` };
  return { ok: true, params: parsed.data };
}

const deckKeyParamsSchema = z.object({ deckKey: z.uuid() });

export type ParsedDeckKeyParams = { ok: true; params: { deckKey: string } } | { ok: false; message: string };

export function parseDeckKeyParams(raw: unknown): ParsedDeckKeyParams {
  const parsed = deckKeyParamsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: `Invalid request. ${z.prettifyError(parsed.error)}` };
  return { ok: true, params: parsed.data };
}
