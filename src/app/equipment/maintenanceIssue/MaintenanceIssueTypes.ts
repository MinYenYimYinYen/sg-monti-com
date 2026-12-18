import { CreatedUpdated } from "@/lib/mongoose/mongooseTypes";
import type { SubmitterCredentials } from "@/app/equipment/maintenanceRequest/MaintenanceRequestTypes";
import type { PART_WORK_TYPE_KEYS } from "@/app/equipment/maintenanceIssue/maintenanceIssueConst";

/** What was done to a part. `PART_WORK_TYPES` in the Const file says which fields each one takes. */
export type PartWorkType = (typeof PART_WORK_TYPE_KEYS)[number];

/**
 * One line of work Kevin did, embedded in the issue that prompted it. Stored once, here, so the
 * per-equipment and per-part histories (derived in the graph) cannot drift from it.
 *
 * `partKey` is the most specific part touched (the swivel), never the path: the hierarchy comes
 * from the part's `parentPartKey`. Whole-assembly work is a line on the assembly. `equipmentKey` is
 * normally the nested equipment the part belongs to, recording against the truck directly is allowed,
 * and it is left out when the part's class has no equipment records (an unserialized push spreader).
 * A `partKey` whose class differs from the equipment's class is a warning in the work-entry UI,
 * never a save error.
 *
 * `workType` is left out until Kevin chooses it: a line with only a part says "this part is the
 * problem, nothing done yet". It saves that way but blocks closing the issue (`issueCloseProblem`).
 * Vendor and price need a type that takes them. `partWorkComment` is a note on this part's work,
 * left out when blank. `performedOn` is a calendar day (`yyyy-MM-dd`), today when the line is added.
 */
export type PartWork = {
  partKey: string;
  equipmentKey?: string;
  workType?: PartWorkType;
  vendor?: string;
  price?: number;
  performedOn: string;
  partWorkComment?: string;
};

/**
 * One problem Kevin pulled out of a tech's note (`MaintenanceRequestDoc`): what is broken, what he
 * did about it, and whether it is done. A note with two problems becomes two issues.
 *
 * Every issue names exactly one of `equipmentKey` or `classKey`. Equipment is a record the shop can
 * tell apart (a shop number or a serial); unnumbered equipment, such as push spreaders, is named by
 * its class instead, which still gives a history for the whole class. When equipment is named its
 * class comes from the equipment, so `classKey` is never stored beside it and cannot disagree.
 * Keys point by key only, never by type.
 *
 * `partWork` is where parts live: each line names a part, and what was done to it once that is known
 * (a part with no type yet is the problem part, not yet worked on). There is no issue-level part.
 * `issueComment` is Kevin's notes on the issue as a whole. `closedOn` is a calendar day (`yyyy-MM-dd`); an issue without one
 * is open. `closedBySaId` is who closed it. Both move only through `setClosed` (re-opening removes
 * both, no closure history is kept), never through `save`. The request's own status is stored on the
 * request and does not follow its issues.
 */
export type MaintenanceIssueDoc = CreatedUpdated & {
  issueId: string;
  requestId: string;
  equipmentKey?: string;
  classKey?: string;
  issueComment: string;
  closedOn?: string;
  closedBySaId?: string;
  partWork: PartWork[];
};

/**
 * What the client sends to save an issue. The key is minted client-side. `requestId` is set when the
 * issue is created and does not change after. A property left out of a save is removed from storage,
 * except the closure, which `save` leaves alone. A closed issue cannot be saved until it is re-opened.
 */
export type SaveMaintenanceIssueParams = {
  issueId: string;
  requestId: string;
  equipmentKey?: string;
  classKey?: string;
  issueComment: string;
  partWork: PartWork[];
};

/**
 * Closes an issue (today, by the author) or re-opens it. On a kiosk session `credentials` are
 * required and name the author, as when filing a request; they are unused elsewhere.
 */
export type SetIssueClosedParams = {
  credentials?: SubmitterCredentials;
  issueId: string;
  closed: boolean;
};
