import { describe, expect, it } from "vitest";
import { confirmationWord, describeAffected, isDeleteConfirmed } from "@/app/maintenance/inbox/_lib/deleteConfirmLogic";

describe("confirmationWord", () => {
  it("is the name for equipment, classes and parts", () => {
    expect(confirmationWord({ entity: "equipment", label: "Truck 8" })).toBe("Truck 8");
    expect(confirmationWord({ entity: "part", label: " Swivel " })).toBe("Swivel");
    expect(confirmationWord({ entity: "equipmentClass", label: "Toro" })).toBe("Toro");
  });

  it("is DELETE for a request, an issue, or a record with no name", () => {
    expect(confirmationWord({ entity: "maintenanceRequest", label: "Truck 8 is leaking" })).toBe("DELETE");
    expect(confirmationWord({ entity: "maintenanceIssue", label: "leaks" })).toBe("DELETE");
    expect(confirmationWord({ entity: "part", label: "  " })).toBe("DELETE");
  });
});

describe("isDeleteConfirmed", () => {
  it("ignores case and surrounding spaces, and nothing else", () => {
    expect(isDeleteConfirmed({ typed: "  truck 8 ", word: "Truck 8" })).toBe(true);
    expect(isDeleteConfirmed({ typed: "Truck", word: "Truck 8" })).toBe(false);
    expect(isDeleteConfirmed({ typed: "", word: "DELETE" })).toBe(false);
    expect(isDeleteConfirmed({ typed: "delete", word: "DELETE" })).toBe(true);
  });
});

describe("describeAffected", () => {
  it("words one, two and three kinds", () => {
    const issues = { entity: "maintenanceIssue", label: "issues", count: 3 };
    const parts = { entity: "part", label: "part", count: 1 };
    const equipment = { entity: "equipment", label: "pieces of equipment", count: 2 };
    expect(describeAffected([issues])).toBe("3 issues");
    expect(describeAffected([issues, parts])).toBe("3 issues and 1 part");
    expect(describeAffected([issues, parts, equipment])).toBe("3 issues, 1 part and 2 pieces of equipment");
    expect(describeAffected([])).toBe("");
  });
});
