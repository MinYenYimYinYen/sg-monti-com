import { describe, expect, it } from "vitest";
import {
  filterPartPaths,
  partPathLabel,
  partsForClass,
  requestsByFilter,
  usageHint,
  workLineSummary,
  type InboxFilter,
} from "@/app/maintenance/inbox/_lib/inboxLogic";
import type { RequestDisplayStatus } from "@/app/equipment/graph/classes/RequestUtils";
import { filterOptions } from "@/style/components/filterOptions";

describe("usageHint", () => {
  it("is empty when nothing is recorded", () => {
    expect(usageHint({ issues: 0, work: 0 })).toBe("");
  });

  it("counts issues and work lines, singular or plural", () => {
    expect(usageHint({ issues: 1, work: 0 })).toBe("1 issue");
    expect(usageHint({ issues: 3, work: 1 })).toBe("3 issues, 1 work line");
    expect(usageHint({ issues: 0, work: 2 })).toBe("2 work lines");
  });
});

describe("requestsByFilter", () => {
  const make = (status: RequestDisplayStatus, createdAt: string) => ({ x: { status }, createdAt });
  const requests = [
    make("submitted", "2026-12-01"),
    make("acknowledged", "2026-12-02"),
    make("in process", "2026-12-03"),
    make("closed", "2026-12-04"),
    make("submitted", "2026-12-05"),
  ];
  const dates = (filter: InboxFilter) => requestsByFilter(requests, filter).map((r) => r.createdAt);

  it("keeps one status per filter, newest first", () => {
    expect(dates("new")).toEqual(["2026-12-05", "2026-12-01"]);
    expect(dates("acknowledged")).toEqual(["2026-12-02"]);
    expect(dates("inProcess")).toEqual(["2026-12-03"]);
    expect(dates("closed")).toEqual(["2026-12-04"]);
  });

  it("shows every status but closed under All Open", () => {
    expect(dates("allOpen")).toEqual(["2026-12-05", "2026-12-03", "2026-12-02", "2026-12-01"]);
  });

  it("returns an empty list when nothing matches", () => {
    expect(requestsByFilter([make("closed", "2026-12-02")], "new")).toEqual([]);
  });
});

describe("workLineSummary", () => {
  const reel = { name: "Hose Reel", parent: null };
  const swivel = { name: "Swivel", parent: reel };

  it("reads a fixed line with no vendor or price", () => {
    expect(workLineSummary({ part: swivel, workType: "fixed", performedOn: "2026-12-21", partWorkComment: " Tightened swivel " })).toEqual({
      headline: "Fixed · Hose Reel > Swivel · 12/21/2026",
      note: "Tightened swivel",
    });
  });

  it("adds the vendor and price when present", () => {
    expect(
      workLineSummary({ part: reel, workType: "vendorRepair", performedOn: "2026-01-05", vendor: "Acme", price: 12.5 }),
    ).toEqual({ headline: "Vendor Repair · Hose Reel · 1/5/2026 · Acme · $12.50", note: "" });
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
