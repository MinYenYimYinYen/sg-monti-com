import { describe, expect, it } from "vitest";
import { assessDeletion } from "@/lib/relationalDelete/relationalDelete";
import { makeFakeRegistry } from "./relationalDeleteTestHelpers";

describe("assessDeletion: what a delete takes with it", () => {
  it("reports nothing affected for a record that nothing points at", async () => {
    const { registry } = makeFakeRegistry<"deck">({ entities: { deck: {} } });

    const assessment = await assessDeletion({ registry, entity: "deck", keys: ["deck1"] });

    expect(assessment).toEqual({ cascades: [], blockers: [] });
  });

  it("ignores a child rule that matches no records", async () => {
    const { registry } = makeFakeRegistry<"deck" | "card">({
      entities: {
        deck: { children: [{ entity: "card", rule: "cascade", linksByParentKey: { otherDeck: ["card1"] } }] },
        card: {},
      },
    });

    const assessment = await assessDeletion({ registry, entity: "deck", keys: ["deck1"] });

    expect(assessment).toEqual({ cascades: [], blockers: [] });
  });

  it("counts cascaded records and words the label by count", async () => {
    const { registry } = makeFakeRegistry<"deck" | "card" | "assignment">({
      entities: {
        deck: {
          children: [
            { entity: "card", rule: "cascade", linksByParentKey: { deck1: ["card1", "card2", "card3"] } },
            { entity: "assignment", rule: "cascade", linksByParentKey: { deck1: ["assignment1"] } },
          ],
        },
        card: {},
        assignment: {},
      },
    });

    const assessment = await assessDeletion({ registry, entity: "deck", keys: ["deck1"] });

    expect(assessment.blockers).toEqual([]);
    expect(assessment.cascades).toEqual([
      { entity: "card", label: "cards", count: 3 },
      { entity: "assignment", label: "assignment", count: 1 },
    ]);
  });

  it("follows a cascade through every level", async () => {
    const { registry } = makeFakeRegistry<"deck" | "card" | "schedule">({
      entities: {
        deck: { children: [{ entity: "card", rule: "cascade", linksByParentKey: { deck1: ["card1", "card2"] } }] },
        card: {
          children: [
            {
              entity: "schedule",
              rule: "cascade",
              linksByParentKey: { card1: ["schedule1", "schedule2"], card2: ["schedule3"] },
            },
          ],
        },
        schedule: {},
      },
    });

    const assessment = await assessDeletion({ registry, entity: "deck", keys: ["deck1"] });

    expect(assessment.cascades).toEqual([
      { entity: "card", label: "cards", count: 2 },
      { entity: "schedule", label: "schedules", count: 3 },
    ]);
  });

  it("adds up what several records affect", async () => {
    const { registry } = makeFakeRegistry<"deck" | "card">({
      entities: {
        deck: {
          children: [
            { entity: "card", rule: "cascade", linksByParentKey: { deck1: ["card1"], deck2: ["card2", "card3"] } },
          ],
        },
        card: {},
      },
    });

    const assessment = await assessDeletion({ registry, entity: "deck", keys: ["deck1", "deck2"] });

    expect(assessment.cascades).toEqual([{ entity: "card", label: "cards", count: 3 }]);
  });

  it("counts a record reached by two paths once", async () => {
    const { registry } = makeFakeRegistry<"deck" | "section" | "card">({
      entities: {
        deck: {
          children: [
            { entity: "card", rule: "cascade", linksByParentKey: { deck1: ["card1", "card2"] } },
            { entity: "section", rule: "cascade", linksByParentKey: { deck1: ["section1"] } },
          ],
        },
        section: {
          children: [{ entity: "card", rule: "cascade", linksByParentKey: { section1: ["card2", "card3"] } }],
        },
        card: {},
      },
    });

    const assessment = await assessDeletion({ registry, entity: "deck", keys: ["deck1"] });

    expect(assessment.cascades).toEqual([
      { entity: "card", label: "cards", count: 3 },
      { entity: "section", label: "section", count: 1 },
    ]);
  });

  it("finishes when records point at each other", async () => {
    const { registry } = makeFakeRegistry<"first" | "second">({
      entities: {
        first: { children: [{ entity: "second", rule: "cascade", linksByParentKey: { first1: ["second1"] } }] },
        second: { children: [{ entity: "first", rule: "cascade", linksByParentKey: { second1: ["first1"] } }] },
      },
    });

    const assessment = await assessDeletion({ registry, entity: "first", keys: ["first1"] });

    // Known wart: the record being deleted is reached again through the cycle, so it is listed as
    // its own cascade ("also deletes 1 first"). It is still deleted once (see executeOrder). No
    // cycle exists in the study graph, so this documents the behavior rather than endorsing it.
    expect(assessment.cascades).toEqual([
      { entity: "second", label: "second", count: 1 },
      { entity: "first", label: "first", count: 1 },
    ]);
  });

  it("deletes nothing", async () => {
    const { registry, deletions } = makeFakeRegistry<"deck" | "card">({
      entities: {
        deck: { children: [{ entity: "card", rule: "cascade", linksByParentKey: { deck1: ["card1"] } }] },
        card: {},
      },
    });

    await assessDeletion({ registry, entity: "deck", keys: ["deck1"] });

    expect(deletions).toEqual([]);
  });
});
