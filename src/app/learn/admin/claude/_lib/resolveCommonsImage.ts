import type { CommonsImageReferenceBlock, ImageBlock } from "@/app/anthropic/AnthropicTypes";
import { fetchCommonsImage } from "@/app/learn/admin/claude/_lib/fetchCommonsImage";

/** Reads one Commons photo for the Claude call. The `ImageResolver` the route hands to `expandImageReferences`. */
export async function resolveCommonsImage(reference: CommonsImageReferenceBlock): Promise<ImageBlock> {
  const { bytes, mimeType } = await fetchCommonsImage({ fileTitle: reference.fileTitle, widthPx: reference.widthPx });
  return { type: "image", source: { type: "base64", media_type: mimeType, data: bytes.toString("base64") } };
}
