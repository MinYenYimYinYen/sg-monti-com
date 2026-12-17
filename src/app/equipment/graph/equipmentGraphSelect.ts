import { createSelector } from "@reduxjs/toolkit";
import { equipmentClassSelect } from "@/app/equipment/equipmentClass/equipmentClassSelect";
import { partSelect } from "@/app/equipment/part/partSelect";
import { equipmentSelect } from "@/app/equipment/equipment/equipmentSelect";
import { maintenanceRequestSelect } from "@/app/equipment/maintenanceRequest/maintenanceRequestSelect";
import { maintenanceIssueSelect } from "@/app/equipment/maintenanceIssue/maintenanceIssueSelect";
import { buildEquipmentGraph } from "@/app/equipment/graph/_lib/buildEquipmentGraph";

// The graph rebuilds when any of the five collections changes. At hundreds of equipment and
// thousands of requests that is cheap enough, and the one build keeps every relation consistent.
const selectGraph = createSelector(
  [
    equipmentClassSelect.docs,
    partSelect.docs,
    equipmentSelect.docs,
    maintenanceRequestSelect.docs,
    maintenanceIssueSelect.docs,
  ],
  (classDocs, partDocs, equipmentDocs, requestDocs, issueDocs) =>
    buildEquipmentGraph({ classDocs, partDocs, equipmentDocs, requestDocs, issueDocs }),
);

const selectParts = createSelector([selectGraph], (graph) => graph.parts);
const selectEquipment = createSelector([selectGraph], (graph) => graph.equipment);
const selectRequests = createSelector([selectGraph], (graph) => graph.requests);
const selectIssues = createSelector([selectGraph], (graph) => graph.issues);
const selectWork = createSelector([selectGraph], (graph) => graph.work);

// History by class, for equipment that has no record of its own (push spreaders).
const selectWorkByClass = createSelector([selectWork], (work) => {
  const byClass = new Map<string, typeof work>();
  for (const line of work) {
    const lines = byClass.get(line.part.classKey);
    if (lines) lines.push(line);
    else byClass.set(line.part.classKey, [line]);
  }
  return byClass;
});
const selectIssuesByClass = createSelector([selectIssues], (issues) => {
  const byClass = new Map<string, typeof issues>();
  for (const issue of issues) {
    if (!issue.class) continue;
    const list = byClass.get(issue.class.classKey);
    if (list) list.push(issue);
    else byClass.set(issue.class.classKey, [issue]);
  }
  return byClass;
});

const selectPartMap = createSelector(
  [selectParts],
  (parts) => new Map(parts.map((part) => [part.partKey, part] as const)),
);
const selectEquipmentMap = createSelector(
  [selectEquipment],
  (equipment) => new Map(equipment.map((item) => [item.equipmentKey, item] as const)),
);
const selectRequestMap = createSelector(
  [selectRequests],
  (requests) => new Map(requests.map((request) => [request.requestId, request] as const)),
);
const selectIssueMap = createSelector(
  [selectIssues],
  (issues) => new Map(issues.map((issue) => [issue.issueId, issue] as const)),
);

export const equipmentGraphSelect = {
  parts: selectParts,
  equipment: selectEquipment,
  requests: selectRequests,
  issues: selectIssues,
  work: selectWork,
  workByClass: selectWorkByClass,
  issuesByClass: selectIssuesByClass,
  partMap: selectPartMap,
  equipmentMap: selectEquipmentMap,
  requestMap: selectRequestMap,
  issueMap: selectIssueMap,
};
