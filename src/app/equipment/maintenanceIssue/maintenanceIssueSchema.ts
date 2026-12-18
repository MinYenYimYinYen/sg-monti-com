import { z } from "zod";
import { dateStrings } from "@/lib/primatives/dates/dateStrings";
import type { SaveMaintenanceIssueParams, SetIssueClosedParams } from "@/app/equipment/maintenanceIssue/MaintenanceIssueTypes";

// The route trusts nothing in the body.

const dayString = z.string().refine((value) => dateStrings.isDateString(value), "A day is written yyyy-MM-dd.");

const partWorkSchema = z.object({
  partKey: z.uuid(),
  equipmentKey: z.uuid().optional(),
  workType: z.enum(["fixed", "replaced"]),
  vendor: z.string().trim().min(1).optional(),
  price: z.number().nonnegative().optional(),
  performedOn: dayString,
});

const saveParamsSchema = z
  .object({
    issueId: z.uuid(),
    requestId: z.uuid(),
    equipmentKey: z.uuid().optional(),
    classKey: z.uuid().optional(),
    partKey: z.uuid().optional(),
    shopComment: z.string().trim(),
    partWork: z.array(partWorkSchema),
  })
  // The class comes from the equipment when there is one, so naming both could only let them disagree.
  .refine((params) => (params.equipmentKey === undefined) !== (params.classKey === undefined), {
    message: "Name the equipment, or its class when there is no equipment record, but not both.",
    path: ["equipmentKey"],
  });

export type ParsedSaveParams =
  | { ok: true; params: SaveMaintenanceIssueParams }
  | { ok: false; message: string };

export function parseSaveParams(raw: unknown): ParsedSaveParams {
  const parsed = saveParamsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: `Invalid issue. ${z.prettifyError(parsed.error)}` };
  return { ok: true, params: parsed.data };
}

const setClosedParamsSchema = z.object({
  issueId: z.uuid(),
  closed: z.boolean(),
  credentials: z.object({ userName: z.string().trim().min(1), password: z.string().min(1) }).optional(),
});

export type ParsedSetClosedParams =
  | { ok: true; params: SetIssueClosedParams }
  | { ok: false; message: string };

export function parseSetClosedParams(raw: unknown): ParsedSetClosedParams {
  const parsed = setClosedParamsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: `Invalid request. ${z.prettifyError(parsed.error)}` };
  return { ok: true, params: parsed.data };
}
