import { describe, expect, it } from "vitest";
import { buildEquipmentGraph } from "@/app/equipment/graph/_lib/buildEquipmentGraph";
import { issuesForClass, workForClass } from "@/app/equipment/graph/_lib/workTree";
import {
  classDoc,
  equipmentDoc,
  issueDoc,
  partDoc,
  requestDoc,
} from "@/__tests__/equipment/graph/equipmentGraphTestHelpers";

// The shop: a Truck 8 carrying Spray Rig 8, and push spreaders that have no equipment records.
//   Truck:        Brakes
//   SprayRig:     HoseReel > Swivel
//   PushSpreader: Impeller
const classes = [
  classDoc({ classKey: "truck", label: "Truck" }),
  classDoc({ classKey: "sprayRig", label: "Spray Rig" }),
  classDoc({ classKey: "pushSpreader", label: "Push Spreader" }),
];
const parts = [
  partDoc({ partKey: "brakes", classKey: "truck", name: "Brakes" }),
  partDoc({ partKey: "hoseReel", classKey: "sprayRig", name: "Hose reel" }),
  partDoc({ partKey: "swivel", classKey: "sprayRig", parentPartKey: "hoseReel", name: "Swivel" }),
  partDoc({ partKey: "impeller", classKey: "pushSpreader", name: "Impeller" }),
];
const equipment = [
  equipmentDoc({ equipmentKey: "truck8", classKey: "truck", equipmentId: 8 }),
  equipmentDoc({
    equipmentKey: "rig8",
    classKey: "sprayRig",
    equipmentId: 8,
    parentEquipmentKey: "truck8",
  }),
];

describe("buildEquipmentGraph: a note with two problems", () => {
  // One note, two problems: brakes on Truck 8 (fixed on Monday) and a spreader impeller (still open).
  const requests = [requestDoc({ requestId: "req1", techComment: "Squeaky brakes. Broken impeller." })];
  const issues = [
    issueDoc({
      issueId: "brakesIssue",
      requestId: "req1",
      equipmentKey: "truck8",
      closedOn: "2026-03-02",
      partWork: [
        { partKey: "brakes", equipmentKey: "truck8", workType: "replaced", performedOn: "2026-03-02" },
      ],
    }),
    // A line with no work type: the impeller is the problem, nothing done yet.
    issueDoc({
      issueId: "impellerIssue",
      requestId: "req1",
      classKey: "pushSpreader",
      partWork: [{ partKey: "impeller", performedOn: "2026-03-01" }],
    }),
  ];
  const graph = buildEquipmentGraph({
    classDocs: classes,
    partDocs: parts,
    equipmentDocs: equipment,
    requestDocs: requests,
    issueDocs: issues,
  });
  const request = graph.requests[0]!;
  const brakesIssue = graph.issues.find((issue) => issue.issueId === "brakesIssue")!;
  const impellerIssue = graph.issues.find((issue) => issue.issueId === "impellerIssue")!;

  it("hangs both issues on the one request", () => {
    expect(request.issues.map((issue) => issue.issueId)).toEqual(["brakesIssue", "impellerIssue"]);
    expect(brakesIssue.request).toBe(request);
    expect(impellerIssue.request).toBe(request);
  });

  it("keeps each issue's own equipment and the parts on its lines, so the pairing is not lost", () => {
    expect(brakesIssue.equipment?.equipmentKey).toBe("truck8");
    expect(brakesIssue.work.map((line) => line.part.partKey)).toEqual(["brakes"]);
    expect(impellerIssue.equipment).toBeNull();
    expect(impellerIssue.work.map((line) => line.part.partKey)).toEqual(["impeller"]);
    expect(impellerIssue.work[0].workType).toBeUndefined();
  });

  it("gives every issue a class: from its equipment, or from its own classKey", () => {
    expect(brakesIssue.class?.label).toBe("Truck");
    expect(impellerIssue.class?.label).toBe("Push Spreader");
    expect(brakesIssue.x.classLabel).toBe("Truck");
    expect(impellerIssue.x.classLabel).toBe("Push Spreader");
  });

  it("reads each issue's own closed state", () => {
    expect(brakesIssue.x.isClosed).toBe(true);
    expect(impellerIssue.x.isClosed).toBe(false);
  });

  it("labels the issue for Kevin's table, blank until he maps it", () => {
    expect(brakesIssue.x.equipmentLabel).toBe("Truck 8");
    expect(impellerIssue.x.equipmentLabel).toBe("");
  });

  it("lists the issues on the equipment, and on each part they have a line for, done or not", () => {
    expect(brakesIssue.equipment?.issues).toEqual([brakesIssue]);
    expect(brakesIssue.work[0].part.issues).toEqual([brakesIssue]);
    expect(impellerIssue.work[0].part.issues).toEqual([impellerIssue]);
  });
});

describe("buildEquipmentGraph: request status", () => {
  const requests = [
    requestDoc({ requestId: "legacy" }),
    requestDoc({ requestId: "fresh", status: "submitted" }),
    requestDoc({ requestId: "ack", status: "acknowledged" }),
    requestDoc({ requestId: "working", status: "acknowledged" }),
    requestDoc({ requestId: "unackedWithIssue", status: "submitted" }),
    requestDoc({ requestId: "done", status: "closed" }),
    requestDoc({ requestId: "allClosed", status: "acknowledged" }),
  ];
  const issues = [
    issueDoc({ issueId: "workingA", requestId: "working", classKey: "truck", closedOn: "2026-03-02" }),
    issueDoc({ issueId: "workingB", requestId: "working", classKey: "truck" }),
    issueDoc({ issueId: "unackedA", requestId: "unackedWithIssue", classKey: "truck" }),
    issueDoc({ issueId: "allClosedA", requestId: "allClosed", classKey: "truck", closedOn: "2026-03-02" }),
  ];
  const graph = buildEquipmentGraph({
    classDocs: classes,
    partDocs: parts,
    equipmentDocs: equipment,
    requestDocs: requests,
    issueDocs: issues,
  });
  const requestOf = (requestId: string) => graph.requests.find((r) => r.requestId === requestId)!;
  const statusOf = (requestId: string) => requestOf(requestId).x.status;

  it("reads a request saved without a status as submitted", () => {
    expect(statusOf("legacy")).toBe("submitted");
    expect(statusOf("fresh")).toBe("submitted");
  });

  it("is acknowledged until Kevin has identified an issue", () => {
    expect(statusOf("ack")).toBe("acknowledged");
  });

  it("infers in process from an acknowledged request with issues, closed or not", () => {
    expect(statusOf("working")).toBe("in process");
    expect(statusOf("allClosed")).toBe("in process");
  });

  it("stays submitted when issues exist but nobody acknowledged it", () => {
    expect(statusOf("unackedWithIssue")).toBe("submitted");
  });

  it("is closed only when the stored status says so", () => {
    expect(statusOf("done")).toBe("closed");
  });

  it("offers closing when there are issues and all are closed, never from the issues alone", () => {
    expect(requestOf("allClosed").x.allIssuesClosed).toBe(true);
    expect(requestOf("working").x.allIssuesClosed).toBe(false);
    expect(requestOf("ack").x.allIssuesClosed).toBe(false);
  });
});

describe("buildEquipmentGraph: work lines", () => {
  // Swivel replaced twice on Spray Rig 8, the reel itself fixed once, and an impeller replaced with
  // no equipment record. The impeller line names a class the equipment does not belong to when it
  // is (wrongly) recorded against Truck 8.
  const requests = [requestDoc({ requestId: "req1" })];
  const issues = [
    issueDoc({
      issueId: "leak",
      requestId: "req1",
      equipmentKey: "rig8",
      partWork: [
        { partKey: "swivel", equipmentKey: "rig8", workType: "replaced", performedOn: "2026-01-10" },
        { partKey: "swivel", equipmentKey: "rig8", workType: "replaced", performedOn: "2026-06-20" },
        { partKey: "hoseReel", equipmentKey: "rig8", workType: "fixed", performedOn: "2026-06-21" },
      ],
    }),
    issueDoc({
      issueId: "spreader",
      requestId: "req1",
      classKey: "pushSpreader",
      partWork: [{ partKey: "impeller", workType: "replaced", performedOn: "2026-06-22" }],
    }),
    issueDoc({
      issueId: "wrongTruck",
      requestId: "req1",
      equipmentKey: "truck8",
      partWork: [
        { partKey: "impeller", equipmentKey: "truck8", workType: "fixed", performedOn: "2026-06-23" },
      ],
    }),
  ];
  const graph = buildEquipmentGraph({
    classDocs: classes,
    partDocs: parts,
    equipmentDocs: equipment,
    requestDocs: requests,
    issueDocs: issues,
  });
  const swivel = graph.parts.find((part) => part.partKey === "swivel")!;
  const hoseReel = graph.parts.find((part) => part.partKey === "hoseReel")!;
  const impeller = graph.parts.find((part) => part.partKey === "impeller")!;
  const rig8 = graph.equipment.find((item) => item.equipmentKey === "rig8")!;
  const truck8 = graph.equipment.find((item) => item.equipmentKey === "truck8")!;

  it("keeps a line that names no equipment, counted against its part with null equipment", () => {
    const line = impeller.work.find((entry) => entry.performedOn === "2026-06-22")!;
    expect(line.equipment).toBeNull();
    expect(line.issue.issueId).toBe("spreader");
    expect(line.x.isClassMismatch).toBe(false);
  });

  it("answers how often the swivel was replaced since a date", () => {
    const since = swivel.x.workSince("2026-06-01");
    expect(since.map((entry) => entry.performedOn)).toEqual(["2026-06-20"]);
    expect(swivel.x.workSince("2026-01-01").filter((entry) => entry.workType === "replaced")).toHaveLength(2);
  });

  it("rolls the swivel jobs up into the hose reel", () => {
    expect(hoseReel.work).toHaveLength(1);
    expect(hoseReel.x.workIncludingChildren()).toHaveLength(3);
  });

  it("records work on the equipment it names, not on its parent", () => {
    expect(rig8.work).toHaveLength(3);
    expect(truck8.work.map((entry) => entry.part.partKey)).toEqual(["impeller"]);
  });

  it("nests an equipment's part tree under the assembly, ancestors included", () => {
    const tree = rig8.x.partTree;
    expect(tree).toHaveLength(1);
    expect(tree[0]!.part.partKey).toBe("hoseReel");
    expect(tree[0]!.work).toHaveLength(1);
    expect(tree[0]!.children.map((node) => node.part.partKey)).toEqual(["swivel"]);
  });

  it("warns when the part's class differs from the equipment's class", () => {
    const line = impeller.work.find((entry) => entry.performedOn === "2026-06-23")!;
    expect(line.x.isClassMismatch).toBe(true);
  });

  it("joins parent and child equipment both ways", () => {
    expect(rig8.parent).toBe(truck8);
    expect(truck8.equipments).toEqual([rig8]);
    expect(rig8.x.label).toBe("Spray Rig 8");
    expect(rig8.x.pathLabel).toBe("Truck 8 > Spray Rig 8");
    expect(truck8.x.pathLabel).toBe("Truck 8");
  });
});

describe("buildEquipmentGraph: equipment-less work, by design", () => {
  // Push spreaders have no equipment records. Their issues name the class, and their work lines name
  // a part of that class and no equipment. Spray Rig 8 is a numbered unit of another class.
  const requests = [requestDoc({ requestId: "req1" })];
  const issues = [
    issueDoc({
      issueId: "wontStart",
      requestId: "req1",
      classKey: "pushSpreader",
      partWork: [],
    }),
    issueDoc({
      issueId: "impellerBroke",
      requestId: "req1",
      classKey: "pushSpreader",
      closedOn: "2026-05-05",
      partWork: [{ partKey: "impeller", workType: "replaced", performedOn: "2026-05-05" }],
    }),
    issueDoc({
      issueId: "rigLeak",
      requestId: "req1",
      equipmentKey: "rig8",
      partWork: [
        { partKey: "swivel", equipmentKey: "rig8", workType: "replaced", performedOn: "2026-05-06" },
      ],
    }),
  ];
  const graph = buildEquipmentGraph({
    classDocs: classes,
    partDocs: parts,
    equipmentDocs: equipment,
    requestDocs: requests,
    issueDocs: issues,
  });
  const issueByKey = (issueId: string) => graph.issues.find((issue) => issue.issueId === issueId)!;

  it("resolves a class-only issue to its class, with no equipment or part needed", () => {
    const wontStart = issueByKey("wontStart");
    expect(wontStart.equipment).toBeNull();
    expect(wontStart.work).toEqual([]);
    expect(wontStart.class?.classKey).toBe("pushSpreader");
  });

  it("takes the class of an equipment issue from the equipment", () => {
    expect(issueByKey("rigLeak").class?.classKey).toBe("sprayRig");
  });

  it("keeps a line with no equipment, filed against its part", () => {
    const line = issueByKey("impellerBroke").work[0]!;
    expect(line.equipment).toBeNull();
    expect(line.part.partKey).toBe("impeller");
  });

  it("gathers the history of the whole class without any equipment record", () => {
    const spreaderWork = graph.work.filter((line) => line.part.classKey === "pushSpreader");
    expect(spreaderWork.map((line) => line.issue.issueId)).toEqual(["impellerBroke"]);
  });

  it("lists a class's issues, whether they name the class or equipment of it", () => {
    const issuesFor = (classKey: string) =>
      graph.issues.filter((issue) => issue.class?.classKey === classKey).map((issue) => issue.issueId);
    expect(issuesFor("pushSpreader")).toEqual(["wontStart", "impellerBroke"]);
    expect(issuesFor("sprayRig")).toEqual(["rigLeak"]);
    expect(issuesFor("truck")).toEqual([]);
  });
});

describe("buildEquipmentGraph: class history helpers", () => {
  const requests = [requestDoc({ requestId: "req1" })];
  const issues = [
    issueDoc({
      issueId: "spreaderA",
      requestId: "req1",
      classKey: "pushSpreader",
      partWork: [{ partKey: "impeller", workType: "replaced", performedOn: "2026-02-01" }],
    }),
    issueDoc({
      issueId: "truckBrakes",
      requestId: "req1",
      equipmentKey: "truck8",
      partWork: [{ partKey: "brakes", equipmentKey: "truck8", workType: "fixed", performedOn: "2026-02-02" }],
    }),
    issueDoc({ issueId: "spreaderB", requestId: "req1", classKey: "pushSpreader" }),
  ];
  const graph = buildEquipmentGraph({
    classDocs: classes,
    partDocs: parts,
    equipmentDocs: equipment,
    requestDocs: requests,
    issueDocs: issues,
  });

  it("returns the work on every part of a class", () => {
    const work = workForClass({ work: graph.work, classKey: "pushSpreader" });
    expect(work.map((line) => line.partKey)).toEqual(["impeller"]);
    expect(workForClass({ work: graph.work, classKey: "truck" }).map((line) => line.partKey)).toEqual(["brakes"]);
    expect(workForClass({ work: graph.work, classKey: "sprayRig" })).toEqual([]);
  });

  it("returns the issues of a class", () => {
    const ids = (classKey: string) =>
      issuesForClass({ issues: graph.issues, classKey }).map((issue) => issue.issueId);
    expect(ids("pushSpreader")).toEqual(["spreaderA", "spreaderB"]);
    expect(ids("truck")).toEqual(["truckBrakes"]);
  });
});

describe("buildEquipmentGraph: keys that point at nothing (defensive)", () => {
  // Saves check that every key exists and equipment is retired rather than deleted, so this is broken
  // data, not a normal state. The graph skips what it cannot find instead of throwing.
  const requests = [requestDoc({ requestId: "req1" })];
  const issues = [
    issueDoc({ issueId: "orphan", requestId: "missingRequest", equipmentKey: "gone" }),
    issueDoc({ issueId: "orphanClass", requestId: "req1", classKey: "goneClass" }),
    issueDoc({
      issueId: "badLines",
      requestId: "req1",
      classKey: "truck",
      partWork: [
        { partKey: "alsoGone", equipmentKey: "truck8", workType: "fixed", performedOn: "2026-02-01" },
        { partKey: "brakes", equipmentKey: "gone", workType: "fixed", performedOn: "2026-02-02" },
      ],
    }),
  ];
  const graph = buildEquipmentGraph({
    classDocs: classes,
    partDocs: parts,
    equipmentDocs: equipment,
    requestDocs: requests,
    issueDocs: issues,
  });

  it("builds an issue whose request and equipment are missing, with nulls", () => {
    const orphan = graph.issues.find((issue) => issue.issueId === "orphan")!;
    expect(orphan.request).toBeNull();
    expect(orphan.equipment).toBeNull();
    expect(orphan.class).toBeNull();
  });

  it("reads a class key that is not loaded as no class", () => {
    const orphanClass = graph.issues.find((issue) => issue.issueId === "orphanClass")!;
    expect(orphanClass.class).toBeNull();
    expect(orphanClass.x.classLabel).toBe("");
  });

  it("skips a work line whose part is missing", () => {
    expect(graph.work.map((entry) => entry.partKey)).toEqual(["brakes"]);
  });

  it("keeps a work line whose equipment is missing, as an unattached line on its part", () => {
    const line = graph.work[0]!;
    expect(line.equipment).toBeNull();
    expect(line.part.partKey).toBe("brakes");
  });

  it("reads a class that is not loaded as a blank label", () => {
    const noClass = buildEquipmentGraph({
      classDocs: [],
      partDocs: parts,
      equipmentDocs: equipment,
      requestDocs: [],
      issueDocs: [],
    });
    const truck8 = noClass.equipment.find((item) => item.equipmentKey === "truck8")!;
    expect(truck8.x.label).toBe("8");
  });
});

describe("buildEquipmentGraph: an issue on a part through its lines", () => {
  const requests = [requestDoc({ requestId: "req1" })];
  const issues = [
    issueDoc({
      issueId: "twoLines",
      requestId: "req1",
      equipmentKey: "rig8",
      partWork: [
        { partKey: "swivel", equipmentKey: "rig8", workType: "replaced", performedOn: "2026-05-01" },
        { partKey: "swivel", equipmentKey: "rig8", workType: "fixed", performedOn: "2026-05-02" },
        { partKey: "hoseReel", equipmentKey: "rig8", performedOn: "2026-05-02" },
      ],
    }),
    issueDoc({
      issueId: "other",
      requestId: "req1",
      equipmentKey: "rig8",
      partWork: [{ partKey: "swivel", equipmentKey: "rig8", workType: "fixed", performedOn: "2026-05-03" }],
    }),
  ];
  const graph = buildEquipmentGraph({
    classDocs: classes,
    partDocs: parts,
    equipmentDocs: equipment,
    requestDocs: requests,
    issueDocs: issues,
  });
  const partByKey = (partKey: string) => graph.parts.find((part) => part.partKey === partKey)!;

  it("lists an issue once on a part, however many lines it has there", () => {
    expect(partByKey("swivel").issues.map((issue) => issue.issueId)).toEqual(["twoLines", "other"]);
  });

  it("lists an issue on a part it only names (no work type yet), without counting it as work done", () => {
    const hoseReel = partByKey("hoseReel");
    expect(hoseReel.issues.map((issue) => issue.issueId)).toEqual(["twoLines"]);
    expect(hoseReel.work).toHaveLength(1);
    expect(hoseReel.work[0].workType).toBeUndefined();
  });
});
