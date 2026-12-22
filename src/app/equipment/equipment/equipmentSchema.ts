import { z } from "zod";
import type { MergeEquipmentParams, SaveEquipmentParams } from "@/app/equipment/equipment/EquipmentTypes";

const mergeParamsSchema = z.object({ fromKey: z.uuid(), intoKey: z.uuid() });

export type ParsedMergeParams = { ok: true; params: MergeEquipmentParams } | { ok: false; message: string };

export function parseMergeParams(raw: unknown): ParsedMergeParams {
  const parsed = mergeParamsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: `Invalid request. ${z.prettifyError(parsed.error)}` };
  return { ok: true, params: parsed.data };
}

// The route trusts nothing in the body.

const saveParamsSchema = z.object({
  equipmentKey: z.uuid(),
  classKey: z.uuid(),
  equipmentId: z.number().int("The number must be whole.").min(1, "The number starts at 1."),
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
