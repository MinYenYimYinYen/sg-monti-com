import { describe, expect, it } from "vitest";
import { filterPartPaths, partPathLabel, partsForClass, requestsByStatus } from "@/app/maintenance/inbox/_lib/inboxLogic";
import { filterOptions } from "@/style/components/filterOptions";

describe("requestsByStatus", () => {
  const make = (status: "new" | "open" | "closed", createdAt: string) => ({ x: { status }, createdAt });

  it("keeps one status, newest first", () => {
    const requests = [make("new", "2026-12-01"), make("open", "2026-12-02"), make("new", "2026-12-03")];
    expect(requestsByStatus(requests, "new").map((r) => r.createdAt)).toEqual(["2026-12-03", "2026-12-01"]);
  });

  it("returns an empty list when nothing matches", () => {
    expect(requestsByStatus([make("open", "2026-12-02")], "closed")).toEqual([]);
  });
});

describe("partPathLabel and partsForClass", () => {
  const reel = { name: "Hose reel", classKey: "truck", parent: null };
  const swivel = { name: "Swivel", classKey: "truck", parent: reel };
  const impeller = { name: "Impeller", classKey: "spreader", parent: null };

  it("joins the ancestors, outermost first", () => {
    expect(partPathLabel(swivel)).toBe("Hose reel > Swivel");
    expect(partPathLabel(reel)).toBe("Hose reel");
  });

  it("stops on a cycle instead of looping", () => {
    const a: { name: string; parent: unknown } = { name: "A", parent: null };
    const b = { name: "B", parent: a };
    a.parent = b;
    expect(partPathLabel(b as never)).toBe("A > B");
  });

  it("keeps one class and sorts a child under its parent", () => {
    expect(partsForClass([swivel, impeller, reel], "truck").map((p) => p.name)).toEqual(["Hose reel", "Swivel"]);
  });
});

describe("filterOptions", () => {
  const options = [
    { value: "1", label: "Truck 8" },
    { value: "2", label: "Truck 12", hint: "Ford" },
    { value: "3", label: "Toro 4" },
  ];

  it("keeps everything for an empty query", () => {
    expect(filterOptions(options, "  ")).toEqual(options);
  });

  it("matches words in any order and any case", () => {
    expect(filterOptions(options, "8 TRUCK").map((o) => o.value)).toEqual(["1"]);
  });

  it("matches the hint too", () => {
    expect(filterOptions(options, "ford").map((o) => o.value)).toEqual(["2"]);
  });

  it("requires every word", () => {
    expect(filterOptions(options, "truck toro")).toEqual([]);
  });
});

describe("filterPartPaths", () => {
  const options = [
    { value: "w", label: "Wheels" },
    { value: "bl", label: "Wheels > Back Left" },
    { value: "blt", label: "Wheels > Back Left > Tire" },
    { value: "fr", label: "Wheels > Front Right" },
    { value: "t", label: "Tire" },
    { value: "pump", label: "Pump > Hose" },
  ];
  const values = (query: string) => filterPartPaths(options, query).map((option) => option.value);

  it("is a word match over the whole path when there is no >", () => {
    expect(values("tire")).toEqual(["blt", "t"]);
    expect(values("")).toEqual(options.map((option) => option.value));
  });

  it("narrows by level when there is a >, keeping children", () => {
    expect(values("Wheels>Back")).toEqual(["bl", "blt"]);
    expect(values("wheels > back left > tire")).toEqual(["blt"]);
    expect(values("Wheels >")).toEqual(["w", "bl", "blt", "fr"]);
  });

  it("matches words within a level, not across levels", () => {
    expect(values("wheels > left")).toEqual(["bl", "blt"]);
    expect(values("back > wheels")).toEqual([]);
  });

  it("puts the exact path first", () => {
    expect(values("wheels > back left")).toEqual(["bl", "blt"]);
  });
});
