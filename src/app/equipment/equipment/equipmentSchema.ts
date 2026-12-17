import { z } from "zod";
import type { SaveEquipmentParams } from "@/app/equipment/equipment/EquipmentTypes";

// The route trusts nothing in the body.

const saveParamsSchema = z.object({
  equipmentKey: z.uuid(),
  classKey: z.uuid(),
  equipmentId: z.string().trim().min(1, "Give the equipment its number."),
  modelNumber: z.string().trim().min(1).optional(),
  serialNumber: z.string().trim().min(1).optional(),
  parentEquipmentKey: z.uuid().optional(),
  retired: z.boolean().optional(),
});

export type ParsedSaveParams = { ok: true; params: SaveEquipmentParams } | { ok: false; message: string };

export function parseSaveParams(raw: unknown): ParsedSaveParams {
  const parsed = saveParamsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: `Invalid request. ${z.prettifyError(parsed.error)}` };
  return { ok: true, params: parsed.data };
}
