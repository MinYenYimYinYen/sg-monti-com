import { describe, expect, it } from "vitest";
import { assessDeletion } from "@/lib/relationalDelete/relationalDelete";
import { makeFakeRegistry } from "./relationalDeleteTestHelpers";

describe("assessDeletion: what a delete is blocked by", () => {
  it("reports a block rule's records as blockers, not cascades", async () => {
    const { registry } = makeFakeRegistry<"image" | "card">({
      entities: {
        image: { children: [{ entity: "card", rule: "block", linksByParentKey: { image1: ["card1"] } }] },
        card: {},
      },
    });

    const assessment = await assessDeletion({ registry, entity: "image", keys: ["image1"] });

    expect(assessment.cascades).toEqual([]);
    expect(assessment.blockers).toEqual([{ entity: "card", label: "card", count: 1 }]);
  });

  it("reports blockers and cascades together", async () => {
    const { registry } = makeFakeRegistry<"deck" | "card" | "assignment">({
      entities: {
        deck: {
          children: [
            { entity: "card", rule: "block", linksByParentKey: { deck1: ["card1", "card2"] } },
            { entity: "assignment", rule: "cascade", linksByParentKey: { deck1: ["assignment1"] } },
          ],
        },
        card: {},
        assignment: {},
      },
    });

    const assessment = await assessDeletion({ registry, entity: "deck", keys: ["deck1"] });

    expect(assessment.blockers).toEqual([{ entity: "card", label: "cards", count: 2 }]);
    expect(assessment.cascades).toEqual([{ entity: "assignment", label: "assignment", count: 1 }]);
  });

  it("does not follow a blocker, because nothing below it would be deleted", async () => {
    const { registry } = makeFakeRegistry<"image" | "card" | "schedule">({
      entities: {
        image: { children: [{ entity: "card", rule: "block", linksByParentKey: { image1: ["card1"] } }] },
        card: { children: [{ entity: "schedule", rule: "cascade", linksByParentKey: { card1: ["schedule1"] } }] },
        schedule: {},
      },
    });

    const assessment = await assessDeletion({ registry, entity: "image", keys: ["image1"] });

    expect(assessment.cascades).toEqual([]);
  });

  it("finds a blocker that is deeper in a cascade", async () => {
    const { registry } = makeFakeRegistry<"deck" | "card" | "review">({
      entities: {
        deck: { children: [{ entity: "card", rule: "cascade", linksByParentKey: { deck1: ["card1"] } }] },
        card: { children: [{ entity: "review", rule: "block", linksByParentKey: { card1: ["review1"] } }] },
        review: {},
      },
    });

    const assessment = await assessDeletion({ registry, entity: "deck", keys: ["deck1"] });

    expect(assessment.cascades).toEqual([{ entity: "card", label: "card", count: 1 }]);
    expect(assessment.blockers).toEqual([{ entity: "review", label: "review", count: 1 }]);
  });
});
