import { describe, expect, it } from "vitest";
import { describeBlockers, executeDeletion } from "@/lib/relationalDelete/relationalDelete";
import { makeFakeRegistry } from "./relationalDeleteTestHelpers";

describe("executeDeletion: when something blocks it", () => {
  it("refuses when a block rule finds records, and deletes nothing", async () => {
    const { registry, deletions } = makeFakeRegistry<"image" | "card">({
      entities: {
        image: { children: [{ entity: "card", rule: "block", linksByParentKey: { image1: ["card1", "card2"] } }] },
        card: {},
      },
    });

    const result = await executeDeletion({ registry, entity: "image", keys: ["image1"] });

    expect(result).toEqual({
      ok: false,
      assessment: { cascades: [], blockers: [{ entity: "card", label: "cards", count: 2 }] },
    });
    expect(deletions).toEqual([]);
  });

  it("deletes nothing at all when one rule blocks, even records another rule would cascade", async () => {
    const { registry, deletions } = makeFakeRegistry<"deck" | "card" | "assignment">({
      entities: {
        deck: {
          children: [
            { entity: "assignment", rule: "cascade", linksByParentKey: { deck1: ["assignment1"] } },
            { entity: "card", rule: "block", linksByParentKey: { deck1: ["card1"] } },
          ],
        },
        card: {},
        assignment: {},
      },
    });

    const result = await executeDeletion({ registry, entity: "deck", keys: ["deck1"] });

    expect(result.ok).toBe(false);
    expect(deletions).toEqual([]);
  });

  it("refuses when the blocker is deeper in a cascade", async () => {
    const { registry, deletions } = makeFakeRegistry<"deck" | "card" | "review">({
      entities: {
        deck: { children: [{ entity: "card", rule: "cascade", linksByParentKey: { deck1: ["card1"] } }] },
        card: { children: [{ entity: "review", rule: "block", linksByParentKey: { card1: ["review1"] } }] },
        review: {},
      },
    });

    const result = await executeDeletion({ registry, entity: "deck", keys: ["deck1"] });

    expect(result).toEqual({
      ok: false,
      assessment: {
        cascades: [{ entity: "card", label: "card", count: 1 }],
        blockers: [{ entity: "review", label: "review", count: 1 }],
      },
    });
    expect(deletions).toEqual([]);
  });
});

describe("describeBlockers", () => {
  it("names what still uses the record", () => {
    const message = describeBlockers({ cascades: [], blockers: [{ entity: "card", label: "cards", count: 3 }] });

    expect(message).toBe("It is still used by 3 cards, so it cannot be deleted.");
  });

  it("joins several kinds of blocker", () => {
    const message = describeBlockers({
      cascades: [],
      blockers: [
        { entity: "card", label: "card", count: 1 },
        { entity: "assignment", label: "assignments", count: 2 },
      ],
    });

    expect(message).toBe("It is still used by 1 card and 2 assignments, so it cannot be deleted.");
  });
});
