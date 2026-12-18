import { z } from "zod";
import type {
  SaveMaintenanceRequestParams,
  SetRequestStatusParams,
} from "@/app/equipment/maintenanceRequest/MaintenanceRequestTypes";

// The route trusts nothing in the body.

const saveParamsSchema = z.object({
  credentials: z.object({ userName: z.string().min(1), password: z.string().min(1) }).optional(),
  requestId: z.uuid(),
  techComment: z.string().trim().min(1, "Write what is wrong."),
});

export type ParsedSaveParams =
  | { ok: true; params: SaveMaintenanceRequestParams }
  | { ok: false; message: string };

const setStatusParamsSchema = z.object({
  credentials: z.object({ userName: z.string().trim().min(1), password: z.string().min(1) }).optional(),
  requestId: z.uuid(),
  status: z.enum(["acknowledged", "closed"]),
});

export type ParsedSetStatusParams =
  | { ok: true; params: SetRequestStatusParams }
  | { ok: false; message: string };

export function parseSetStatusParams(raw: unknown): ParsedSetStatusParams {
  const parsed = setStatusParamsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: `Invalid request. ${z.prettifyError(parsed.error)}` };
  return { ok: true, params: parsed.data };
}

export function parseSaveParams(raw: unknown): ParsedSaveParams {
  const parsed = saveParamsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: `Invalid request. ${z.prettifyError(parsed.error)}` };
  return { ok: true, params: parsed.data };
}
