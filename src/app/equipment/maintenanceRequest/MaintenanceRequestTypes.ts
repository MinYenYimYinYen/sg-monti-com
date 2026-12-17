import { CreatedUpdated } from "@/lib/mongoose/mongooseTypes";

/**
 * A tech's plain note to Kevin about what is wrong. Kevin reads it and splits it into issues
 * (`MaintenanceIssueDoc`), which hold the equipment, the part, the work and whether it is closed.
 * The request itself never changes after it is filed.
 *
 * `reportedBySaId` is authored history: it is kept when the user is deleted
 * (src/lib/mongoose/mongo.readme.md section 4), so it is not in `deleteUserReferences`.
 */
export type MaintenanceRequestDoc = CreatedUpdated & {
  requestId: string;
  techComment: string;
  reportedBySaId: string;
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
