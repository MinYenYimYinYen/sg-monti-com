import { z } from "zod";
import { dateStrings } from "@/lib/primatives/dates/dateStrings";
import type { SaveMaintenanceIssueParams } from "@/app/equipment/maintenanceIssue/MaintenanceIssueTypes";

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
    closedOn: dayString.optional(),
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
