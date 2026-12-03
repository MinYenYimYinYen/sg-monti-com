import { z } from "zod";
import {
  STUDY_SECTION_REORDER_MAX_KEYS,
  STUDY_SECTION_TITLE_MAX_LENGTH,
} from "@/app/studyDecks/studySections/studySectionConst";
import type {
  ReorderStudySectionsParams,
  SaveStudySectionParams,
} from "@/app/studyDecks/studySections/StudySectionTypes";

// The route trusts nothing in the body.

const saveParamsSchema = z.object({
  sectionKey: z.uuid(),
  deckKey: z.uuid(),
  title: z.string().trim().min(1, "A section needs a title.").max(STUDY_SECTION_TITLE_MAX_LENGTH),
  sortOrder: z.number().int().min(0),
});

export type ParsedSaveParams = { ok: true; params: SaveStudySectionParams } | { ok: false; message: string };

export function parseSaveParams(raw: unknown): ParsedSaveParams {
  const parsed = saveParamsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: `Invalid request. ${z.prettifyError(parsed.error)}` };
  return { ok: true, params: parsed.data };
}

const reorderParamsSchema = z.object({
  deckKey: z.uuid(),
  sectionKeys: z.array(z.uuid()).min(1).max(STUDY_SECTION_REORDER_MAX_KEYS),
});

export type ParsedReorderParams = { ok: true; params: ReorderStudySectionsParams } | { ok: false; message: string };

export function parseReorderParams(raw: unknown): ParsedReorderParams {
  const parsed = reorderParamsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: `Invalid request. ${z.prettifyError(parsed.error)}` };
  return { ok: true, params: parsed.data };
}

const deckKeysParamsSchema = z.object({ deckKeys: z.array(z.uuid()).min(1).max(50) });

export type ParsedDeckKeysParams = { ok: true; params: { deckKeys: string[] } } | { ok: false; message: string };

export function parseDeckKeysParams(raw: unknown): ParsedDeckKeysParams {
  const parsed = deckKeysParamsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: `Invalid request. ${z.prettifyError(parsed.error)}` };
  return { ok: true, params: parsed.data };
}

const sectionKeyParamsSchema = z.object({ sectionKey: z.uuid() });

export type ParsedSectionKeyParams = { ok: true; params: { sectionKey: string } } | { ok: false; message: string };

export function parseSectionKeyParams(raw: unknown): ParsedSectionKeyParams {
  const parsed = sectionKeyParamsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: `Invalid request. ${z.prettifyError(parsed.error)}` };
  return { ok: true, params: parsed.data };
}
