import { describe, expect, it } from "vitest";
import { z } from "zod";
import { buildSampleData } from "@/app/equipment/_sample/sampleData";
import { buildEquipmentGraph } from "@/app/equipment/graph/_lib/buildEquipmentGraph";
import { PART_WORK_TYPE_KEYS } from "@/app/equipment/maintenanceIssue/maintenanceIssueConst";
import { isWorkDone, issueCloseProblem, workFieldProblem } from "@/app/equipment/maintenanceIssue/maintenanceIssueLogic";

const TODAY = "2026-12-18";
const data = buildSampleData(TODAY);
const graph = buildEquipmentGraph({
  classDocs: data.classes,
  partDocs: data.parts,
  equipmentDocs: data.equipment,
  requestDocs: data.requests,
  issueDocs: data.issues,
});

describe("sample data: integrity", () => {
  it("gives every record a unique, valid key", () => {
    const keys = [
      ...data.classes.map((item) => item.classKey),
      ...data.parts.map((item) => item.partKey),
      ...data.equipment.map((item) => item.equipmentKey),
      ...data.requests.map((item) => item.requestId),
      ...data.issues.map((item) => item.issueId),
    ];
    expect(new Set(keys).size).toBe(keys.length);
    for (const key of keys) expect(z.uuid().safeParse(key).success).toBe(true);
  });

  it("points only at records that exist", () => {
    const classKeys = new Set(data.classes.map((item) => item.classKey));
    const partKeys = new Set(data.parts.map((item) => item.partKey));
    const equipmentKeys = new Set(data.equipment.map((item) => item.equipmentKey));
    const requestIds = new Set(data.requests.map((item) => item.requestId));
    for (const part of data.parts) {
      expect(classKeys.has(part.classKey)).toBe(true);
      if (part.parentPartKey) expect(partKeys.has(part.parentPartKey)).toBe(true);
    }
    for (const item of data.equipment) {
      expect(classKeys.has(item.classKey)).toBe(true);
      if (item.parentEquipmentKey) expect(equipmentKeys.has(item.parentEquipmentKey)).toBe(true);
    }
    for (const issue of data.issues) {
      expect(requestIds.has(issue.requestId)).toBe(true);
      expect((issue.equipmentKey === undefined) !== (issue.classKey === undefined)).toBe(true);
      if (issue.equipmentKey) expect(equipmentKeys.has(issue.equipmentKey)).toBe(true);
      if (issue.classKey) expect(classKeys.has(issue.classKey)).toBe(true);
      for (const work of issue.partWork) {
        expect(partKeys.has(work.partKey)).toBe(true);
        if (work.equipmentKey) expect(equipmentKeys.has(work.equipmentKey)).toBe(true);
      }
    }
  });

  it("keeps every work line to the vendor and price its type allows", () => {
    for (const issue of data.issues) {
      for (const work of issue.partWork) {
        if (work.workType) expect(PART_WORK_TYPE_KEYS).toContain(work.workType);
        const problem = workFieldProblem({
          workType: work.workType,
          hasVendor: work.vendor !== undefined,
          hasPrice: work.price !== undefined,
        });
        expect(problem).toBeNull();
      }
    }
  });

  it("keeps dates in order: work after the note, closing after the work", () => {
    const requestDay = new Map(data.requests.map((request) => [request.requestId, request.createdAt.slice(0, 10)]));
    for (const issue of data.issues) {
      for (const work of issue.partWork) {
        expect(work.performedOn >= (requestDay.get(issue.requestId) as string)).toBe(true);
        if (issue.closedOn) expect(issue.closedOn >= work.performedOn).toBe(true);
      }
    }
  });

  it("only closes a request whose issues are all closed", () => {
    for (const request of graph.requests) {
      if (request.status === "closed") expect(request.issues.every((issue) => issue.x.isClosed)).toBe(true);
    }
  });
});

describe("sample data: coverage for the reports", () => {
  it("has every request status", () => {
    const statuses = new Set(graph.requests.map((request) => request.x.status));
    expect([...statuses].sort()).toEqual(["acknowledged", "closed", "in process", "submitted"]);
  });

  it("has open and closed issues, and all four work types", () => {
    expect(graph.issues.some((issue) => issue.x.isClosed)).toBe(true);
    expect(graph.issues.some((issue) => !issue.x.isClosed)).toBe(true);
    const types = new Set(graph.work.filter(isWorkDone).map((line) => line.workType));
    expect([...types].sort()).toEqual([...PART_WORK_TYPE_KEYS].sort());
  });

  it("has a part named as the problem with nothing done yet, which keeps its issue from closing", () => {
    const unfinished = graph.work.filter((line) => !isWorkDone(line));
    expect(unfinished.length).toBeGreaterThan(0);
    for (const line of unfinished) {
      expect(line.issue.x.isClosed).toBe(false);
      expect(issueCloseProblem(line.issue)).not.toBeNull();
    }
    // Every closed issue is closable.
    for (const issue of graph.issues.filter((item) => item.x.isClosed)) expect(issueCloseProblem(issue)).toBeNull();
  });

  it("has notes on some parts", () => {
    expect(graph.work.some((line) => line.partWorkComment)).toBe(true);
  });

  it("nests equipment, including a retired truck beside a rig that moved", () => {
    const rig4 = graph.equipment.find((item) => item.class.label === "Spray Rig" && item.equipmentId === 4);
    expect(rig4?.parent?.class.label).toBe("Truck");
    expect(rig4?.parent?.equipmentId).toBe(7);
    expect(graph.equipment.find((item) => item.class.label === "Truck" && item.equipmentId === 3)?.retired).toBe(true);
  });

  it("has a unit that keeps failing: Rig 3's swivel replaced six times", () => {
    const rig3 = graph.equipment.find((item) => item.class.label === "Spray Rig" && item.equipmentId === 3);
    const swivel = graph.parts.find((item) => item.name === "Swivel");
    const onRig3 = (swivel?.work ?? []).filter((line) => line.equipment === rig3 && line.workType === "replaced");
    expect(onRig3).toHaveLength(6);
    const others = (swivel?.work ?? []).filter((line) => line.equipment !== rig3);
    expect(others.length).toBeGreaterThanOrEqual(2);
    expect(others.length).toBeLessThanOrEqual(3);
  });

  it("has class-only issues, a work line with no equipment, and an issue with no lines", () => {
    expect(graph.issues.some((issue) => issue.equipment === null && issue.class !== null)).toBe(true);
    expect(graph.work.some((line) => line.equipment === null)).toBe(true);
    expect(graph.issues.some((issue) => issue.work.length === 0)).toBe(true);
  });

  it("has work on a nested rig recorded under an issue about its truck", () => {
    const crossed = graph.issues.filter((issue) =>
      issue.work.some((line) => line.equipment && issue.equipment && line.equipment !== issue.equipment),
    );
    expect(crossed.length).toBeGreaterThan(0);
  });

  it("spreads work over more than a year, so the windows differ", () => {
    const days = graph.work.map((line) => line.performedOn).sort();
    expect(days[0] < "2026-01-01").toBe(true);
    expect(days[days.length - 1] > "2026-11-01").toBe(true);
  });
});
