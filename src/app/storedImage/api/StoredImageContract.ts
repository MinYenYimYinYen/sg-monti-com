import { ApiContract } from "@/lib/api/types/ApiContract";
import { DataResponse } from "@/lib/api/types/responses";
import type { DeletionAssessment, DeletionResult } from "@/lib/relationalDelete/relationalDeleteTypes";
import type { CreateStoredImageParams, StoredImageDoc } from "@/app/storedImage/StoredImageTypes";

// Both ops return metadata only. The bytes are served by the GET route beside this one
// (api/[imageKey]/route.ts), which is not an RPC op.
export interface StoredImageContract extends ApiContract {
  getAll: {
    params: Record<string, never>;
    result: DataResponse<StoredImageDoc[]>;
  };
  /**
   * Insert-only. A picture's bytes never change: a repeat with a key that is already stored changes
   * nothing and returns the stored metadata, and a changed picture gets a new key.
   */
  create: {
    params: CreateStoredImageParams;
    result: DataResponse<StoredImageDoc>;
  };
  /** What deleting a picture would do, so the UI can warn before the user confirms. Reads only. */
  assessRemove: {
    params: { imageKey: string };
    result: DataResponse<DeletionAssessment>;
  };
  /**
   * Deletes a picture, unless something blocks it. It assesses again first, so a warning that has
   * gone stale cannot let a delete through. The result lists the keys removed, for the slices.
   */
  remove: {
    params: { imageKey: string };
    result: DataResponse<DeletionResult>;
  };
}
