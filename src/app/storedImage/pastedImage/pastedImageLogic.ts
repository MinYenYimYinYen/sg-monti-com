import { PASTE_SOURCE_BYTE_LIMIT } from "@/app/storedImage/pastedImage/pastedImageConst";

// Pure rules for capturing a pasted picture. Kept free of the DOM so they can be tested.

/** Whether a paste should be taken as a picture, or left alone because the user is typing. */
export function shouldCapturePaste({
  targetTag,
  isContentEditable,
  hasPictureOnClipboard,
}: {
  targetTag: string | null;
  isContentEditable: boolean;
  hasPictureOnClipboard: boolean;
}): boolean {
  if (!hasPictureOnClipboard) return false;
  if (isContentEditable) return false;
  const tag = targetTag?.toLowerCase() ?? "";
  return tag !== "input" && tag !== "textarea" && tag !== "select";
}

/** The first picture on a clipboard, or null. Takes the items, so a test needs no browser. */
export function findClipboardImage(items: { type: string; getAsFile: () => File | null }[]): File | null {
  for (const item of items) {
    if (item.type.startsWith("image/")) {
      const file = item.getAsFile();
      if (file) return file;
    }
  }
  return null;
}

/**
 * Which clipboard item holds a picture, and its type, or null. Takes only the `types` of each item,
 * so a test needs no browser. This is for the async clipboard (`navigator.clipboard.read()`), whose
 * items list the types they can give, unlike the paste event's items.
 */
export function findClipboardImageType(
  clipboardItems: { types: readonly string[] }[],
): { itemIndex: number; type: string } | null {
  for (const [itemIndex, clipboardItem] of clipboardItems.entries()) {
    const type = clipboardItem.types.find((candidate) => candidate.startsWith("image/"));
    if (type !== undefined) return { itemIndex, type };
  }
  return null;
}

/** Why a chosen or pasted file cannot be used at all, or null. Checked before it is decoded. */
export function checkImageSource({ type, size }: { type: string; size: number }): string | null {
  if (!type.startsWith("image/")) return "That is not a picture.";
  if (size > PASTE_SOURCE_BYTE_LIMIT) {
    return `That picture is too large (${Math.round(PASTE_SOURCE_BYTE_LIMIT / (1024 * 1024))} MB at most).`;
  }
  return null;
}

/** Base64 of the bytes, in slices so a large picture does not overflow the argument limit of `fromCharCode`. */
export function bytesToBase64(bytes: Uint8Array): string {
  const sliceSize = 0x8000;
  let binary = "";
  for (let start = 0; start < bytes.length; start += sliceSize) {
    binary += String.fromCharCode(...bytes.subarray(start, start + sliceSize));
  }
  return btoa(binary);
}
