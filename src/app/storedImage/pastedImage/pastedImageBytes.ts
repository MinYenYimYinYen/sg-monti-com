// The bytes of queued pictures, outside Redux on purpose: a `Uint8Array` is not serializable, and
// picture bytes are never put in the store (see 01_dataRequirements.md). The slice holds only the
// metadata and a `previewUrl` made here. Client only, and touched only from event handlers and
// effect cleanups, never during render.

const bytesByImageKey = new Map<string, Uint8Array>();
const previewUrlByImageKey = new Map<string, string>();

/** Keeps the bytes and returns an object URL the page can show them with. */
export function rememberPastedImage({ imageKey, bytes }: { imageKey: string; bytes: Uint8Array }): string {
  // Copied so the Blob is built over a plain ArrayBuffer.
  const previewUrl = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "image/jpeg" }));
  bytesByImageKey.set(imageKey, bytes);
  previewUrlByImageKey.set(imageKey, previewUrl);
  return previewUrl;
}

export function getPastedImageBytes(imageKey: string): Uint8Array | null {
  return bytesByImageKey.get(imageKey) ?? null;
}

/** Releases the bytes and the object URL. */
export function forgetPastedImage(imageKey: string): void {
  bytesByImageKey.delete(imageKey);
  const previewUrl = previewUrlByImageKey.get(imageKey);
  if (previewUrl !== undefined) URL.revokeObjectURL(previewUrl);
  previewUrlByImageKey.delete(imageKey);
}

export function forgetAllPastedImages(): void {
  for (const imageKey of [...bytesByImageKey.keys()]) forgetPastedImage(imageKey);
}
