import { describe, expect, it } from "vitest";
import { confirmedUpdateMode } from "@/app/qbo/importCCTxn/_lib/importConfirmUtils";

describe("confirmedUpdateMode", () => {
  it("adds to the list when the vendor is unchanged", () => {
    expect(confirmedUpdateMode({ existingVendorId: "77", vendorId: "77" })).toBe("add");
  });

  it("starts the list over when the vendor changes, because old confirmations were for the old vendor", () => {
    expect(confirmedUpdateMode({ existingVendorId: "77", vendorId: "88" })).toBe("replace");
  });

  it("starts the list for a mapping that does not exist yet", () => {
    expect(confirmedUpdateMode({ existingVendorId: null, vendorId: "77" })).toBe("replace");
  });
});
