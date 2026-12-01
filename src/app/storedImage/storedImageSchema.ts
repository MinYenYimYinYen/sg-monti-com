import { z } from "zod";
import { IMG_BYTE_LIMIT, IMG_MAX_SIDE_PX, STORED_IMAGE_MIME_TYPES } from "@/app/storedImage/storedImageConst";
import { maxBase64Length } from "@/app/storedImage/storedImageLogic";
import type { CreateStoredImageParams } from "@/app/storedImage/StoredImageTypes";

// The route trusts nothing in the body. The base64 text is capped here, before it is decoded.

const createParamsSchema = z.object({
  imageKey: z.uuid(),
  mimeType: z.enum(STORED_IMAGE_MIME_TYPES),
  widthPx: z.number().int().min(1).max(IMG_MAX_SIDE_PX),
  heightPx: z.number().int().min(1).max(IMG_MAX_SIDE_PX),
  dataBase64: z.string().min(1).max(maxBase64Length(IMG_BYTE_LIMIT)),
});

export type ParsedCreateParams = { ok: true; params: CreateStoredImageParams } | { ok: false; message: string };

export function parseCreateParams(raw: unknown): ParsedCreateParams {
  const parsed = createParamsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: `Invalid request. ${z.prettifyError(parsed.error)}` };
  return { ok: true, params: parsed.data };
}

const imageKeyParamsSchema = z.object({ imageKey: z.uuid() });

export type ParsedImageKeyParams = { ok: true; params: { imageKey: string } } | { ok: false; message: string };

export function parseImageKeyParams(raw: unknown): ParsedImageKeyParams {
  const parsed = imageKeyParamsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: `Invalid request. ${z.prettifyError(parsed.error)}` };
  return { ok: true, params: parsed.data };
}

export type ParsedImageKey = { ok: true; imageKey: string } | { ok: false };

export function parseImageKey(raw: unknown): ParsedImageKey {
  const parsed = z.uuid().safeParse(raw);
  return parsed.success ? { ok: true, imageKey: parsed.data } : { ok: false };
}
