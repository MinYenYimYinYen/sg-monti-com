// Pure helpers for a page stored in parts: a page over one request's size is cut into parts for the
// upload and put back together to be read. Shared by the browser and the routes.

/** The slices of `bytes`, each at most `partBytes` long, in order. They share `bytes`' memory: nothing is copied. */
export function splitIntoParts({ bytes, partBytes }: { bytes: Uint8Array; partBytes: number }): Uint8Array[] {
  const parts: Uint8Array[] = [];
  for (let start = 0; start < bytes.length; start += partBytes) {
    parts.push(bytes.subarray(start, Math.min(start + partBytes, bytes.length)));
  }
  return parts;
}

/**
 * Why the parts found for a page cannot make the page, or null when they can: parts 1 to `partCount`
 * must each be there once and add up to `byteLength`. A page is marked stored only after this passes, and
 * is read only if it still passes, so a lost part is reported and never served as a shorter file.
 */
export function findPartsProblem({
  partCount,
  parts,
  byteLength,
}: {
  partCount: number;
  parts: { partNumber: number; byteLength: number }[];
  byteLength: number;
}): string | null {
  const byteLengthByPartNumber = new Map<number, number>();
  for (const part of parts) {
    if (part.partNumber < 1 || part.partNumber > partCount) continue;
    byteLengthByPartNumber.set(part.partNumber, part.byteLength);
  }

  const missing: number[] = [];
  let totalBytes = 0;
  for (let partNumber = 1; partNumber <= partCount; partNumber++) {
    const partBytes = byteLengthByPartNumber.get(partNumber);
    if (partBytes === undefined) missing.push(partNumber);
    else totalBytes += partBytes;
  }

  if (missing.length > 0) return `Part ${missing.join(", ")} of ${partCount} is not stored.`;
  if (totalBytes !== byteLength) return `The parts add up to ${totalBytes} bytes, not the ${byteLength} sent.`;
  return null;
}
