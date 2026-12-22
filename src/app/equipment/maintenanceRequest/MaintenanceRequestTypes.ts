import { CreatedUpdated } from "@/lib/mongoose/mongooseTypes";

/**
 * Where a request stands. Only three values are stored. "In process" (acknowledged, with issues
 * identified) is inferred in the graph (`RequestUtils.status`), never saved.
 */
export type MaintenanceRequestStatus = "submitted" | "acknowledged" | "closed";

/**
 * A tech's plain note to Kevin about what is wrong. Kevin reads it and splits it into issues
 * (`MaintenanceIssueDoc`), which hold the equipment, the part, the work and whether each is closed.
 * The note (`techComment`, `reportedBySaId`) never changes after it is filed; only the status
 * fields move, through `setStatus`. A request saved without a status reads as "submitted".
 *
 * `reportedBySaId` is authored history: it is kept when the user is deleted
 * (src/lib/mongoose/mongo.readme.md section 4), so it is not in `deleteUserReferences`.
 */
export type MaintenanceRequestDoc = CreatedUpdated & {
  requestId: string;
  techComment: string;
  reportedBySaId: string;
  status?: MaintenanceRequestStatus;
  /** ISO instants set by the server when the status moves. */
  acknowledgedAt?: string;
  closedAt?: string;
  /** Who closed it. Set with `closedAt`; authored history, kept when the user is deleted. */
  closedBySaId?: string;
};

/**
 * Who is submitting, typed in on a shared kiosk. Checked once on insert and never stored or logged.
 * The kiosk's own session authorises the call; these name the author.
 */
export type SubmitterCredentials = {
  userName: string;
  password: string;
};

/**
 * What the client sends to file a request. The key is minted client-side. Filing an existing key
 * changes nothing and returns the stored request. The reporter is the signed-in user, or on a kiosk
 * session the user named by `credentials` (required there, unused elsewhere). Never a saId from the body.
 */
export type SaveMaintenanceRequestParams = {
  credentials?: SubmitterCredentials;
  requestId: string;
  techComment: string;
};

/**
 * Moves a request: submitted to acknowledged, or either to closed. Closing a note with no issues is
 * allowed (a duplicate, or not a problem). `acknowledged` on a closed request re-opens it: the close
 * stamps (`closedAt`, `closedBySaId`) are removed, like re-opening an issue. Closing and re-opening
 * are signed: on a kiosk session `credentials` are required and name the author (one act, checked
 * once, never stored); closing records who. Acknowledging a new request needs none and records no author.
 */
export type SetRequestStatusParams = {
  credentials?: SubmitterCredentials;
  requestId: string;
  status: Exclude<MaintenanceRequestStatus, "submitted">;
};
