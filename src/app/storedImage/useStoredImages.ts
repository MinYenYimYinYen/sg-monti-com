import { useEffect } from "react";
import { useAppDispatch } from "@/lib/hooks/redux";
import { STORED_IMAGE_LIST_STALE_MS } from "@/app/storedImage/storedImageConst";
import { storedImageActions } from "@/app/storedImage/storedImageSlice";
import type { CreateStoredImageParams } from "@/app/storedImage/StoredImageTypes";

/**
 * Loads the metadata of every stored picture, which `StoredImage` needs to size itself, and
 * returns the action that stores one. Call it from a component inside the `storedImage.read` gate.
 */
export function useStoredImages() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    dispatch(
      storedImageActions.getAllStoredImages({
        params: {},
        config: { loadingMsg: "Loading pictures...", staleTime: STORED_IMAGE_LIST_STALE_MS },
      }),
    );
  }, [dispatch]);

  /**
   * Stores one picture under the key in `params`. Safe to repeat: `create` is insert-only, so a
   * retry after a failure changes nothing that is already stored. `force` is because a store is
   * something the user asked for, and a refused or failed one must be able to run again.
   */
  async function storeImage(params: CreateStoredImageParams) {
    await dispatch(
      storedImageActions.createStoredImage({
        params,
        config: { force: true, loadingMsg: "Saving picture..." },
      }),
    );
  }

  return { storeImage };
}
