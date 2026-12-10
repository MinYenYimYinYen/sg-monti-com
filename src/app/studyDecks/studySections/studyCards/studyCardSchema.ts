import { z } from "zod";
import {
  COMPLAINT_ISSUE_MAX_CHARS,
  COMPLAINT_SA_ID_MAX_CHARS,
  CARD_ANSWER_TEXT_MAX_CHARS,
  CARD_LIST_ENTRY_MAX_CHARS,
  CARD_LIST_MAX_ENTRIES,
  CARD_NOTE_MAX_CHARS,
  CARD_PROMPT_MAX_CHARS,
  CARD_REORDER_MAX_KEYS,
  CARD_TAG_MAX_CHARS,
  CARD_TAG_MAX_COUNT,
} from "@/app/studyDecks/studySections/studyCards/studyCardConst";
import type {
  CardAnswer,
  ReorderStudyCardsParams,
  ResolveComplaintParams,
  SaveStudyCardParams,
  SubmitCardComplaintParams,
} from "@/app/studyDecks/studySections/studyCards/StudyCardTypes";

// Pure and free of server imports, so the route and, later, an AI tool's server function share it.
// The answer is stored as Mixed, which makes this the only check on its shape.

function text(maxChars: number) {
  return z.string().trim().min(1).max(maxChars);
}

const listEntries = z.array(text(CARD_LIST_ENTRY_MAX_CHARS)).min(1).max(CARD_LIST_MAX_ENTRIES);

const answerSchema = z.discriminatedUnion("format", [
  z.object({ format: z.literal("text"), text: text(CARD_ANSWER_TEXT_MAX_CHARS) }),
  z.object({ format: z.literal("points"), points: listEntries }).describe("An unordered list."),
  z.object({ format: z.literal("steps"), steps: listEntries }).describe("A sequence where the order matters."),
]);

/** Exported so a Claude tool can take an answer in exactly the shape the server accepts. */
export const cardAnswerSchema = answerSchema;

// Fractions of a picture, so a crop has to stay inside it. The tolerance is for floating point.
const FRACTION_TOLERANCE = 1e-9;

const cropSchema = z
  .object({
    x: z.number().min(0).max(1),
    y: z.number().min(0).max(1),
    width: z.number().gt(0).max(1),
    height: z.number().gt(0).max(1),
  })
  .refine(
    (crop) => crop.x + crop.width <= 1 + FRACTION_TOLERANCE && crop.y + crop.height <= 1 + FRACTION_TOLERANCE,
    { message: "The crop has to stay inside the picture." },
  );

const saveParamsSchema = z.object({
  cardKey: z.uuid(),
  deckKey: z.uuid(),
  sectionKey: z.uuid(),
  sortOrder: z.number().int().min(0),
  prompt: text(CARD_PROMPT_MAX_CHARS),
  answer: answerSchema,
  note: z.string().trim().max(CARD_NOTE_MAX_CHARS),
  tags: z.array(text(CARD_TAG_MAX_CHARS)).max(CARD_TAG_MAX_COUNT),
  image: z.object({ imageKey: z.uuid(), crop: cropSchema.nullable() }).nullable(),
});

export type ParsedCardAnswer = { ok: true; answer: CardAnswer } | { ok: false; message: string };

/** The one gate for an answer: everything that stores one must pass it through here. */
export function parseCardAnswer(raw: unknown): ParsedCardAnswer {
  const parsed = answerSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: `Invalid answer. ${z.prettifyError(parsed.error)}` };
  return { ok: true, answer: parsed.data };
}

export type ParsedSaveParams = { ok: true; params: SaveStudyCardParams } | { ok: false; message: string };

export function parseSaveParams(raw: unknown): ParsedSaveParams {
  const parsed = saveParamsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: `Invalid request. ${z.prettifyError(parsed.error)}` };
  return { ok: true, params: parsed.data };
}

const reorderParamsSchema = z.object({
  sectionKey: z.uuid(),
  cardKeys: z.array(z.uuid()).min(1).max(CARD_REORDER_MAX_KEYS),
});

export type ParsedReorderParams = { ok: true; params: ReorderStudyCardsParams } | { ok: false; message: string };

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

const cardKeyParamsSchema = z.object({ cardKey: z.uuid() });

export type ParsedCardKeyParams = { ok: true; params: { cardKey: string } } | { ok: false; message: string };

export function parseCardKeyParams(raw: unknown): ParsedCardKeyParams {
  const parsed = cardKeyParamsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: `Invalid request. ${z.prettifyError(parsed.error)}` };
  return { ok: true, params: parsed.data };
}

const submitComplaintParamsSchema = z.object({
  assignmentKey: z.uuid(),
  cardKey: z.uuid(),
  issue: text(COMPLAINT_ISSUE_MAX_CHARS),
});

export type ParsedSubmitComplaintParams =
  | { ok: true; params: SubmitCardComplaintParams }
  | { ok: false; message: string };

/** What a learner sends to report a card. The learner and the time are never in it: the server supplies both. */
export function parseSubmitComplaintParams(raw: unknown): ParsedSubmitComplaintParams {
  const parsed = submitComplaintParamsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: `Invalid request. ${z.prettifyError(parsed.error)}` };
  return { ok: true, params: parsed.data };
}

const resolveComplaintParamsSchema = z.object({
  cardKey: z.uuid(),
  complainedBySaId: z.string().trim().min(1).max(COMPLAINT_SA_ID_MAX_CHARS),
});

export type ParsedResolveComplaintParams =
  | { ok: true; params: ResolveComplaintParams }
  | { ok: false; message: string };

export function parseResolveComplaintParams(raw: unknown): ParsedResolveComplaintParams {
  const parsed = resolveComplaintParamsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: `Invalid request. ${z.prettifyError(parsed.error)}` };
  return { ok: true, params: parsed.data };
}
