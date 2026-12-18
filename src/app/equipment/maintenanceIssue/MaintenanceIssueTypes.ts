import { CreatedUpdated } from "@/lib/mongoose/mongooseTypes";
import type { SubmitterCredentials } from "@/app/equipment/maintenanceRequest/MaintenanceRequestTypes";

export type PartWorkType = "fixed" | "replaced";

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
 * `performedOn` is a calendar day (`yyyy-MM-dd`).
 */
export type PartWork = {
  partKey: string;
  equipmentKey?: string;
  workType: PartWorkType;
  vendor?: string;
  price?: number;
  performedOn: string;
};

/**
 * One problem Kevin pulled out of a tech's note (`MaintenanceRequestDoc`): what is broken, what he
 * did about it, and whether it is done. A note with two problems becomes two issues.
 *
 * Every issue names exactly one of `equipmentKey` or `classKey`. Equipment is a record the shop can
 * tell apart (a shop number or a serial); unnumbered equipment, such as push spreaders, is named by
 * its class instead, which still gives a history for the whole class. When equipment is named its
 * class comes from the equipment, so `classKey` is never stored beside it and cannot disagree.
 * `partKey` is an optional refinement of what is broken; a part whose class differs from the issue's
 * is a warning in the UI, never a save error. Keys point by key only, never by type.
 *
 * `partWork` says what was done. `closedOn` is a calendar day (`yyyy-MM-dd`); an issue without one
 * is open. `closedBySaId` is who closed it. Both move only through `setClosed` (re-opening removes
 * both, no closure history is kept), never through `save`. The request's own status is stored on the
 * request and does not follow its issues.
 */
export type MaintenanceIssueDoc = CreatedUpdated & {
  issueId: string;
  requestId: string;
  equipmentKey?: string;
  classKey?: string;
  partKey?: string;
  shopComment: string;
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
  partKey?: string;
  shopComment: string;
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
