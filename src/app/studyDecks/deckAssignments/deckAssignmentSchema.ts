import { z } from "zod";
import { dateStrings } from "@/lib/primatives/dates/dateStrings";
import type { SaveDeckAssignmentParams } from "@/app/studyDecks/deckAssignments/DeckAssignmentTypes";

// The route trusts nothing in the body.

const saveParamsSchema = z.object({
  assignmentKey: z.uuid(),
  userName: z.string().trim().min(1, "Choose a user."),
  deckKey: z.uuid(),
  goalDate: z
    .string()
    .refine((value) => dateStrings.isDateString(value), "A goal date is a real day written yyyy-MM-dd.")
    .nullable(),
  replacesAssignmentKey: z.uuid().nullable(),
});

export type ParsedSaveParams = { ok: true; params: SaveDeckAssignmentParams } | { ok: false; message: string };

export function parseSaveParams(raw: unknown): ParsedSaveParams {
  const parsed = saveParamsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: `Invalid request. ${z.prettifyError(parsed.error)}` };
  return { ok: true, params: parsed.data };
}

const assignmentKeyParamsSchema = z.object({ assignmentKey: z.uuid() });

export type ParsedAssignmentKeyParams =
  | { ok: true; params: { assignmentKey: string } }
  | { ok: false; message: string };

export function parseAssignmentKeyParams(raw: unknown): ParsedAssignmentKeyParams {
  const parsed = assignmentKeyParamsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: `Invalid request. ${z.prettifyError(parsed.error)}` };
  return { ok: true, params: parsed.data };
}
