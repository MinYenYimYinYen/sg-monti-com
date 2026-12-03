import { useEffect } from "react";
import { useAppDispatch } from "@/lib/hooks/redux";
import { STORED_IMAGE_LIST_STALE_MS } from "@/app/storedImage/storedImageConst";
import { storedImageActions } from "@/app/storedImage/storedImageSlice";
import type { CreateStoredImageParams } from "@/app/storedImage/StoredImageTypes";

/**
 * The action that stores one picture, and nothing else: it loads nothing, so it needs only
 * `storedImage.write`. A screen that also shows pictures uses `useStoredImages` for the load.
 */
export function useStoreImage() {
  const dispatch = useAppDispatch();

  /**
   * Stores one picture under the key in `params`. Safe to repeat: `create` is insert-only, so a
   * retry after a failure changes nothing that is already stored. `force` is because a store is
   * something the user asked for, and a refused or failed one must be able to run again. It
   * resolves to whether the picture is now stored (the thunk has already toasted a failure), so a
   * caller that must not go on without it, such as saving a card that shows it, can stop.
   */
  async function storeImage(params: CreateStoredImageParams): Promise<boolean> {
    const result = await dispatch(
      storedImageActions.createStoredImage({
        params,
        config: { force: true, loadingMsg: "Saving picture..." },
      }),
    );
    return result.meta.requestStatus === "fulfilled";
  }

  return { storeImage };
}

/**
 * Loads the metadata of every stored picture, which `StoredImage` needs to size itself, and
 * returns the action that stores one. Call it from a component inside the `storedImage.read` gate.
 */
export function useStoredImages() {
  const dispatch = useAppDispatch();
  const { storeImage } = useStoreImage();

  useEffect(() => {
    dispatch(
      storedImageActions.getAllStoredImages({
        params: {},
        config: { loadingMsg: "Loading pictures...", staleTime: STORED_IMAGE_LIST_STALE_MS },
      }),
    );
  }, [dispatch]);

  return { storeImage };
}
