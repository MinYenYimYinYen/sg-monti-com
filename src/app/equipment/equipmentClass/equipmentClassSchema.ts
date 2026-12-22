import { z } from "zod";
import type {
  MergeEquipmentClassParams,
  SaveEquipmentClassParams,
} from "@/app/equipment/equipmentClass/EquipmentClassTypes";

const mergeParamsSchema = z.object({ fromKey: z.uuid(), intoKey: z.uuid() });

export type ParsedMergeParams = { ok: true; params: MergeEquipmentClassParams } | { ok: false; message: string };

export function parseMergeParams(raw: unknown): ParsedMergeParams {
  const parsed = mergeParamsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: `Invalid request. ${z.prettifyError(parsed.error)}` };
  return { ok: true, params: parsed.data };
}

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
