import { z } from "zod";

// Pure and free of server imports. The route trusts nothing in the body.

const deckKeyParamsSchema = z.object({ deckKey: z.uuid() });

export type ParsedDeckKeyParams = { ok: true; params: { deckKey: string } } | { ok: false; message: string };

export function parseDeckKeyParams(raw: unknown): ParsedDeckKeyParams {
  const parsed = deckKeyParamsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: `Invalid request. ${z.prettifyError(parsed.error)}` };
  return { ok: true, params: parsed.data };
}
