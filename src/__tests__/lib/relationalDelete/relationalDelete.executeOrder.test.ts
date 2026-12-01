import { describe, expect, it } from "vitest";
import { executeDeletion } from "@/lib/relationalDelete/relationalDelete";
import { makeFakeRegistry } from "./relationalDeleteTestHelpers";

describe("executeDeletion: what it deletes, and in what order", () => {
  it("deletes a record that nothing points at", async () => {
    const { registry, deletions } = makeFakeRegistry<"deck">({ entities: { deck: {} } });

    const result = await executeDeletion({ registry, entity: "deck", keys: ["deck1"] });

    expect(result).toEqual({ ok: true, removed: [{ entity: "deck", keys: ["deck1"] }] });
    expect(deletions).toEqual([{ entity: "deck", keys: ["deck1"] }]);
  });

  it("deletes children before their parents, at every level", async () => {
    const { registry, deletions } = makeFakeRegistry<"deck" | "card" | "schedule">({
      entities: {
        deck: { children: [{ entity: "card", rule: "cascade", linksByParentKey: { deck1: ["card1", "card2"] } }] },
        card: { children: [{ entity: "schedule", rule: "cascade", linksByParentKey: { card1: ["schedule1"] } }] },
        schedule: {},
      },
    });

    const result = await executeDeletion({ registry, entity: "deck", keys: ["deck1"] });

    expect(deletions).toEqual([
      { entity: "schedule", keys: ["schedule1"] },
      { entity: "card", keys: ["card1", "card2"] },
      { entity: "deck", keys: ["deck1"] },
    ]);
    // What the slices use to drop the same keys from state.
    expect(result).toEqual({ ok: true, removed: deletions });
  });

  it("deletes several records and their children in one pass", async () => {
    const { registry, deletions } = makeFakeRegistry<"deck" | "card">({
      entities: {
        deck: {
          children: [{ entity: "card", rule: "cascade", linksByParentKey: { deck1: ["card1"], deck2: ["card2"] } }],
        },
        card: {},
      },
    });

    await executeDeletion({ registry, entity: "deck", keys: ["deck1", "deck2"] });

    expect(deletions).toEqual([
      { entity: "card", keys: ["card1", "card2"] },
      { entity: "deck", keys: ["deck1", "deck2"] },
    ]);
  });

  it("deletes a record reached by two paths once", async () => {
    const { registry, deletions } = makeFakeRegistry<"deck" | "section" | "card">({
      entities: {
        deck: {
          children: [
            { entity: "card", rule: "cascade", linksByParentKey: { deck1: ["card1"] } },
            { entity: "section", rule: "cascade", linksByParentKey: { deck1: ["section1"] } },
          ],
        },
        section: {
          children: [{ entity: "card", rule: "cascade", linksByParentKey: { section1: ["card1", "card2"] } }],
        },
        card: {},
      },
    });

    await executeDeletion({ registry, entity: "deck", keys: ["deck1"] });

    const cardKeysDeleted = deletions
      .filter((deletion) => deletion.entity === "card")
      .flatMap((deletion) => deletion.keys);
    expect([...cardKeysDeleted].sort()).toEqual(["card1", "card2"]);
  });

  it("deletes each record once when records point at each other", async () => {
    const { registry, deletions } = makeFakeRegistry<"first" | "second">({
      entities: {
        first: { children: [{ entity: "second", rule: "cascade", linksByParentKey: { first1: ["second1"] } }] },
        second: { children: [{ entity: "first", rule: "cascade", linksByParentKey: { second1: ["first1"] } }] },
      },
    });

    await executeDeletion({ registry, entity: "first", keys: ["first1"] });

    expect(deletions).toEqual([
      { entity: "second", keys: ["second1"] },
      { entity: "first", keys: ["first1"] },
    ]);
  });

  it("does nothing for no keys", async () => {
    const { registry, deletions } = makeFakeRegistry<"deck">({ entities: { deck: {} } });

    const result = await executeDeletion({ registry, entity: "deck", keys: [] });

    expect(result).toEqual({ ok: true, removed: [] });
    expect(deletions).toEqual([]);
  });

  it("leaves the parent in place when deleting a child fails, so the delete can be run again", async () => {
    const { registry, deletions } = makeFakeRegistry<"deck" | "card" | "schedule">({
      entities: {
        deck: { children: [{ entity: "card", rule: "cascade", linksByParentKey: { deck1: ["card1"] } }] },
        card: { children: [{ entity: "schedule", rule: "cascade", linksByParentKey: { card1: ["schedule1"] } }] },
        schedule: {},
      },
      failingEntity: "card",
    });

    await expect(executeDeletion({ registry, entity: "deck", keys: ["deck1"] })).rejects.toThrow(
      "Could not delete card",
    );

    // The schedules went first and stay gone; the cards and the deck were never reached.
    expect(deletions).toEqual([{ entity: "schedule", keys: ["schedule1"] }]);
  });
});
