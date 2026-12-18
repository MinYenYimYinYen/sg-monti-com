import type { EquipmentClassDoc } from "@/app/equipment/equipmentClass/EquipmentClassTypes";
import type { PartDoc } from "@/app/equipment/part/PartTypes";
import type { EquipmentDoc } from "@/app/equipment/equipment/EquipmentTypes";
import type { MaintenanceRequestDoc } from "@/app/equipment/maintenanceRequest/MaintenanceRequestTypes";
import type { MaintenanceIssueDoc, PartWork } from "@/app/equipment/maintenanceIssue/MaintenanceIssueTypes";
import type { PartUtils } from "@/app/equipment/graph/classes/PartUtils";
import type { EquipmentUtils } from "@/app/equipment/graph/classes/EquipmentUtils";
import type { RequestUtils } from "@/app/equipment/graph/classes/RequestUtils";
import type { IssueUtils } from "@/app/equipment/graph/classes/IssueUtils";
import type { PartWorkEntryUtils } from "@/app/equipment/graph/classes/PartWorkEntryUtils";
import type { PartNode as GenericPartNode } from "@/app/equipment/graph/_lib/workTree";

// The hydrated graph: the five data modules joined, with back-references and `x` utilities. Derived
// from them and imported by none, so it is a leaf. The classes stay plain `EquipmentClassDoc`:
// they know nothing of what points at them.

/** `PartWork` is the stored line; an entry is that line joined to what it points at. */
export type PartWorkEntryProps = {
  x: PartWorkEntryUtils;
  part: Part;
  /** Null when the line names no equipment (unserialized equipment) or it is not loaded. */
  equipment: Equipment | null;
  issue: MaintenanceIssue;
};
export type PartWorkEntry = PartWork & PartWorkEntryProps;

export type PartProps = {
  x: PartUtils;
  class: EquipmentClassDoc;
  parent: Part | null;
  children: Part[];
  /** Issues with a work line on this part, done or only naming it as the problem. Each once. */
  issues: MaintenanceIssue[];
  /** Across all equipment. Includes lines with no work type yet (`isWorkDone` tells them apart). */
  work: PartWorkEntry[];
};
export type Part = PartDoc & PartProps;

export type EquipmentProps = {
  x: EquipmentUtils;
  class: EquipmentClassDoc;
  parent: Equipment | null;
  equipments: Equipment[];
  /** Issues that name this equipment as what is broken. */
  issues: MaintenanceIssue[];
  /** Lines recorded against this equipment itself, not its nested equipment. */
  work: PartWorkEntry[];
};
export type Equipment = EquipmentDoc & EquipmentProps;

export type MaintenanceIssueProps = {
  x: IssueUtils;
  /** Null only if the request is not loaded. */
  request: MaintenanceRequest | null;
  equipment: Equipment | null;
  /** The equipment's class, else the issue's own `classKey`. Null only if that class is not loaded. */
  class: EquipmentClassDoc | null;
  /** The issue's `partWork` lines, joined. */
  work: PartWorkEntry[];
};
export type MaintenanceIssue = MaintenanceIssueDoc & MaintenanceIssueProps;

export type MaintenanceRequestProps = {
  x: RequestUtils;
  issues: MaintenanceIssue[];
};
export type MaintenanceRequest = MaintenanceRequestDoc & MaintenanceRequestProps;

export type PartNode = GenericPartNode<Part, PartWorkEntry>;
