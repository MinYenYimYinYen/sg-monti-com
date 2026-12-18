import { Grouper } from "@/lib/primatives/typeUtils/Grouper";
import type { EquipmentClassDoc } from "@/app/equipment/equipmentClass/EquipmentClassTypes";
import type { PartDoc } from "@/app/equipment/part/PartTypes";
import type { EquipmentDoc } from "@/app/equipment/equipment/EquipmentTypes";
import type { MaintenanceRequestDoc } from "@/app/equipment/maintenanceRequest/MaintenanceRequestTypes";
import type { MaintenanceIssueDoc } from "@/app/equipment/maintenanceIssue/MaintenanceIssueTypes";
import type {
  Equipment,
  MaintenanceIssue,
  MaintenanceRequest,
  Part,
  PartWorkEntry,
} from "@/app/equipment/graph/graphTypes";
import { PartUtils } from "@/app/equipment/graph/classes/PartUtils";
import { EquipmentUtils } from "@/app/equipment/graph/classes/EquipmentUtils";
import { RequestUtils } from "@/app/equipment/graph/classes/RequestUtils";
import { IssueUtils } from "@/app/equipment/graph/classes/IssueUtils";
import { PartWorkEntryUtils } from "@/app/equipment/graph/classes/PartWorkEntryUtils";

// Wires the five collections into one graph, in the style of makeCustomersSelector: builders first,
// then back-references, then the `x` classes. Pure (docs in, graph out) so the selector is a thin wrapper.

type PartBuilder = Omit<Part, "x">;
type EquipmentBuilder = Omit<Equipment, "x">;
type RequestBuilder = Omit<MaintenanceRequest, "x">;
type IssueBuilder = Omit<MaintenanceIssue, "x">;
type EntryBuilder = Omit<PartWorkEntry, "x">;

export type EquipmentGraph = {
  parts: Part[];
  equipment: Equipment[];
  requests: MaintenanceRequest[];
  issues: MaintenanceIssue[];
  work: PartWorkEntry[];
};

export function buildEquipmentGraph({
  classDocs,
  partDocs,
  equipmentDocs,
  requestDocs,
  issueDocs,
}: {
  classDocs: readonly EquipmentClassDoc[];
  partDocs: readonly PartDoc[];
  equipmentDocs: readonly EquipmentDoc[];
  requestDocs: readonly MaintenanceRequestDoc[];
  issueDocs: readonly MaintenanceIssueDoc[];
}): EquipmentGraph {
  const classByKey = new Map(classDocs.map((doc) => [doc.classKey, doc] as const));
  // A class that is not loaded yet reads as a blank label rather than a missing object.
  const classFor = (classKey: string): EquipmentClassDoc =>
    classByKey.get(classKey) ?? { classKey, label: "", createdAt: "", updatedAt: "" };

  // Phase 1: builders, with empty relations.
  const partBuilders = partDocs.map(
    (doc): PartBuilder => ({
      ...doc,
      class: classFor(doc.classKey),
      parent: null,
      children: [],
      issues: [],
      work: [],
    }),
  );
  const equipmentBuilders = equipmentDocs.map(
    (doc): EquipmentBuilder => ({
      ...doc,
      class: classFor(doc.classKey),
      parent: null,
      equipments: [],
      issues: [],
      work: [],
    }),
  );
  const requestBuilders = requestDocs.map((doc): RequestBuilder => ({ ...doc, issues: [] }));
  const issueBuilders = issueDocs.map(
    (doc): IssueBuilder => ({ ...doc, request: null, equipment: null, class: null, work: [] }),
  );
  const partByKey = new Grouper(partBuilders).toUniqueMap((part) => part.partKey);
  const equipmentByKey = new Grouper(equipmentBuilders).toUniqueMap((item) => item.equipmentKey);
  const requestById = new Grouper(requestBuilders).toUniqueMap((request) => request.requestId);

  // Phase 2: back-references. A key that points at nothing is skipped, never an error.
  for (const part of partBuilders) {
    const parent = part.parentPartKey ? partByKey.get(part.parentPartKey) : undefined;
    if (!parent) continue;
    part.parent = parent as Part;
    parent.children.push(part as Part);
  }
  for (const item of equipmentBuilders) {
    const parent = item.parentEquipmentKey ? equipmentByKey.get(item.parentEquipmentKey) : undefined;
    if (!parent) continue;
    item.parent = parent as Equipment;
    parent.equipments.push(item as Equipment);
  }

  const work: PartWorkEntry[] = [];
  for (const issue of issueBuilders) {
    const request = requestById.get(issue.requestId);
    if (request) {
      issue.request = request as MaintenanceRequest;
      request.issues.push(issue as MaintenanceIssue);
    }
    const issueEquipment = issue.equipmentKey ? equipmentByKey.get(issue.equipmentKey) : undefined;
    if (issueEquipment) {
      issue.equipment = issueEquipment as Equipment;
      issueEquipment.issues.push(issue as MaintenanceIssue);
    }
    // The equipment's class wins; `classKey` is only stored when there is no equipment.
    issue.class = issue.equipmentKey
      ? (issueEquipment?.class ?? null)
      : (classByKey.get(issue.classKey ?? "") ?? null);

    for (const line of issue.partWork) {
      const part = partByKey.get(line.partKey);
      if (!part) continue;
      // The issue is about every part it has a line for, done or not. A line's issue is pushed once:
      // an issue's lines are visited together, so the last one pushed is enough to tell.
      if (part.issues[part.issues.length - 1] !== (issue as MaintenanceIssue)) part.issues.push(issue as MaintenanceIssue);
      // A line with no equipment, or whose equipment is not loaded, still counts against the part.
      const item = line.equipmentKey ? equipmentByKey.get(line.equipmentKey) : undefined;
      const entryBuilder: EntryBuilder = {
        ...line,
        part: part as Part,
        equipment: (item as Equipment | undefined) ?? null,
        issue: issue as MaintenanceIssue,
      };
      const entry = entryBuilder as PartWorkEntry;
      entry.x = new PartWorkEntryUtils(entryBuilder);
      issue.work.push(entry);
      part.work.push(entry);
      item?.work.push(entry);
      work.push(entry);
    }
  }

  // Phase 3: utilities, once every relation they may walk is in place.
  for (const part of partBuilders) (part as Part).x = new PartUtils(part);
  for (const item of equipmentBuilders) (item as Equipment).x = new EquipmentUtils(item);
  for (const issue of issueBuilders) (issue as MaintenanceIssue).x = new IssueUtils(issue);
  for (const request of requestBuilders) (request as MaintenanceRequest).x = new RequestUtils(request);

  return {
    parts: partBuilders as Part[],
    equipment: equipmentBuilders as Equipment[],
    requests: requestBuilders as MaintenanceRequest[],
    issues: issueBuilders as MaintenanceIssue[],
    work,
  };
}
