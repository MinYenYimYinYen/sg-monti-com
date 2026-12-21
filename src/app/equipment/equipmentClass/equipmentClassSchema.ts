import { z } from "zod";
import type { SaveEquipmentClassParams } from "@/app/equipment/equipmentClass/EquipmentClassTypes";

// The route trusts nothing in the body.

const saveParamsSchema = z.object({
  classKey: z.uuid(),
  label: z
    .string()
    .trim()
    .min(1, "Give the kind of equipment a name.")
    .refine((label) => !label.includes(">"), "A class name cannot contain >."),
  retired: z.boolean().optional(),
});

export type ParsedSaveParams = { ok: true; params: SaveEquipmentClassParams } | { ok: false; message: string };

export function parseSaveParams(raw: unknown): ParsedSaveParams {
  const parsed = saveParamsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: `Invalid request. ${z.prettifyError(parsed.error)}` };
  return { ok: true, params: parsed.data };
}
