import { describe, it, expect } from "vitest";
import {
  HARD_CODED_BUNDLES,
  hardCodedBundlesForKeys,
  isHardCodedBundleKey,
  withHardCodedBundles,
} from "@/app/permission/capabilityBundle/api/hardCodedBundles";
import type { CapabilityBundleDoc } from "@/app/permission/capabilityBundle/CapabilityBundleTypes";
import { capabilityRegistry } from "@/permission/capabilityRegistry";
import { resolveEffective } from "@/permission/logic/resolveEffective";

const storedBundle: CapabilityBundleDoc = {
  bundleKey: "office",
  name: "Office",
  capabilities: ["customers.read"],
  createdAt: "2026-02-01T00:00:00.000Z",
  updatedAt: "2026-02-01T00:00:00.000Z",
};

describe("hard-coded bundles", () => {
  it("lists the built-in bundles before the stored ones", () => {
    const keys = withHardCodedBundles([storedBundle]).map((bundle) => bundle.bundleKey);
    expect(keys).toEqual([
      "accountant",
      "cardholder",
      "maintenanceRequest",
      "maintenanceExecution",
      "flashCardLearner",
      "flashCardAdmin",
      "office",
    ]);
  });

  it("only lists capabilities that exist in the registry", () => {
    for (const bundle of HARD_CODED_BUNDLES) {
      const unknown = bundle.capabilities.filter((capability) => !capabilityRegistry.has(capability));
      expect(unknown, bundle.bundleKey).toEqual([]);
    }
  });

  it("reserves the built-in keys", () => {
    expect(isHardCodedBundleKey("accountant")).toBe(true);
    expect(isHardCodedBundleKey("cardholder")).toBe(true);
    expect(isHardCodedBundleKey("maintenanceRequest")).toBe(true);
    expect(isHardCodedBundleKey("maintenanceExecution")).toBe(true);
    expect(isHardCodedBundleKey("flashCardLearner")).toBe(true);
    expect(isHardCodedBundleKey("flashCardAdmin")).toBe(true);
    expect(isHardCodedBundleKey("office")).toBe(false);
  });

  it("selects only the requested built-in bundles", () => {
    expect(hardCodedBundlesForKeys(["cardholder", "office"]).map((bundle) => bundle.bundleKey)).toEqual([
      "cardholder",
    ]);
  });

  it("gives a cardholder the three entry capabilities", () => {
    const capabilities = resolveEffective({
      bundleKeys: ["cardholder"],
      directCapabilities: [],
      bundles: hardCodedBundlesForKeys(["cardholder"]),
      registry: capabilityRegistry,
    });
    expect([...capabilities].sort()).toEqual([
      "ccTransactionEntries.delete",
      "ccTransactionEntries.read",
      "ccTransactionEntries.write",
    ]);
  });

  it("lets a maintenance reporter file notes and nothing more", () => {
    const capabilities = resolveEffective({
      bundleKeys: ["maintenanceRequest"],
      directCapabilities: [],
      bundles: hardCodedBundlesForKeys(["maintenanceRequest"]),
      registry: capabilityRegistry,
    });
    expect([...capabilities]).toEqual(["maintenanceRequests.write"]);
  });

  it("gives maintenance read, write and delete on all five resources, plus users.read to name requesters", () => {
    const capabilities = resolveEffective({
      bundleKeys: ["maintenanceExecution"],
      directCapabilities: [],
      bundles: hardCodedBundlesForKeys(["maintenanceExecution"]),
      registry: capabilityRegistry,
    });
    const resources = ["maintenanceRequests", "maintenanceIssues", "equipment", "parts", "equipmentClasses"];
    expect([...capabilities].sort()).toEqual(
      [...resources.flatMap((resource) => [`${resource}.read`, `${resource}.write`, `${resource}.delete`]), "users.read"].sort(),
    );
  });

  it("gives a flash card learner the study screen and card pictures only", () => {
    const capabilities = resolveEffective({
      bundleKeys: ["flashCardLearner"],
      directCapabilities: [],
      bundles: hardCodedBundlesForKeys(["flashCardLearner"]),
      registry: capabilityRegistry,
    });
    expect([...capabilities].sort()).toEqual(["storedImage.read", "studySession.read", "studySession.write"]);
  });

  it("gives a flash card admin full deck management plus the learner set", () => {
    const capabilities = resolveEffective({
      bundleKeys: ["flashCardAdmin"],
      directCapabilities: [],
      bundles: hardCodedBundlesForKeys(["flashCardAdmin"]),
      registry: capabilityRegistry,
    });
    const crud = (resource: string) => [`${resource}.read`, `${resource}.write`, `${resource}.delete`];
    expect([...capabilities].sort()).toEqual(
      [
        ...["studyDecks", "studyCards", "deckAssignments", "storedImage", "storedPdf"].flatMap(crud),
        "studyProgress.read",
        "users.read",
        "employees.read",
        "claudeRequests.write",
        "studySession.read",
        "studySession.write",
      ].sort(),
    );
  });
});
