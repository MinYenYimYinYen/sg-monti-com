import { z } from "zod";

// The route trusts nothing in the body. Recording an answer is parsed by `parseNewReviewParams`
// (reviewLogSchema.ts), which belongs to the data it writes.

const assignmentKeyParamsSchema = z.object({ assignmentKey: z.uuid() });

export type ParsedAssignmentKeyParams =
  | { ok: true; params: { assignmentKey: string } }
  | { ok: false; message: string };

export function parseAssignmentKeyParams(raw: unknown): ParsedAssignmentKeyParams {
  const parsed = assignmentKeyParamsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: `Invalid request. ${z.prettifyError(parsed.error)}` };
  return { ok: true, params: parsed.data };
}
