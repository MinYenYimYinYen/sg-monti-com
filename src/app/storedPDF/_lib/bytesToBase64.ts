/** Base64 for a request body. Built in slices because one call over a large array overflows the stack. */
export function bytesToBase64(bytes: Uint8Array): string {
  const sliceSize = 0x8000;
  let binary = "";
  for (let start = 0; start < bytes.length; start += sliceSize) {
    binary += String.fromCharCode(...bytes.subarray(start, start + sliceSize));
  }
  return btoa(binary);
}
