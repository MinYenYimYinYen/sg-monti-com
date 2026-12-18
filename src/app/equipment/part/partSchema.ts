import { z } from "zod";
import type { SavePartParams } from "@/app/equipment/part/PartTypes";

// The route trusts nothing in the body.

const saveParamsSchema = z.object({
  partKey: z.uuid(),
  classKey: z.uuid(),
  parentPartKey: z.uuid().optional(),
  name: z.string().trim().min(1, "Give the part a name."),
  retired: z.boolean().optional(),
  brands: z.array(z.object({ brand: z.string().trim().min(1, "A brand needs a name."), comments: z.string() })),
});

export type ParsedSaveParams = { ok: true; params: SavePartParams } | { ok: false; message: string };

export function parseSaveParams(raw: unknown): ParsedSaveParams {
  const parsed = saveParamsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: `Invalid request. ${z.prettifyError(parsed.error)}` };
  return { ok: true, params: parsed.data };
}
