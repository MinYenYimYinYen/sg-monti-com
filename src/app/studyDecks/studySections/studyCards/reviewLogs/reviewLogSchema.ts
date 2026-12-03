import { z } from "zod";
import { REVIEW_OUTCOMES } from "@/app/studyDecks/studySections/studyCards/reviewLogs/reviewLogConst";
import type { NewReviewParams } from "@/app/studyDecks/studySections/studyCards/reviewLogs/ReviewLogTypes";

// Pure and free of server imports, so the route and, later, anything else that records an answer
// share it. The route trusts nothing in the body.

const newReviewParamsSchema = z.object({
  reviewKey: z.uuid(),
  assignmentKey: z.uuid(),
  cardKey: z.uuid(),
  outcome: z.enum(REVIEW_OUTCOMES),
});

export type ParsedNewReviewParams = { ok: true; params: NewReviewParams } | { ok: false; message: string };

export function parseNewReviewParams(raw: unknown): ParsedNewReviewParams {
  const parsed = newReviewParamsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: `Invalid request. ${z.prettifyError(parsed.error)}` };
  return { ok: true, params: parsed.data };
}
