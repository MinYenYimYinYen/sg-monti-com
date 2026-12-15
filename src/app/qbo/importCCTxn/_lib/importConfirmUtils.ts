// Pure helper for how a saved mapping changes its confirmed list. A mapping is stored under a
// family key ("KWIK TRIP"), and each full description ("KWIK TRIP #109") a person has confirmed
// next to the vendor is kept on it.

/**
 * How a saved mapping changes its confirmed list. The same vendor keeps what was confirmed and
 * adds to it. A different vendor starts over, because earlier confirmations were made against
 * the old vendor.
 */
export type ConfirmedUpdateMode = "add" | "replace";

export function confirmedUpdateMode({
  existingVendorId,
  vendorId,
}: {
  existingVendorId: string | null;
  vendorId: string;
}): ConfirmedUpdateMode {
  return existingVendorId !== null && existingVendorId === vendorId ? "add" : "replace";
}
