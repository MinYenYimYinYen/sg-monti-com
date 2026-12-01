import { useAppDispatch } from "@/lib/hooks/redux";
import { storedImageActions } from "@/app/storedImage/storedImageSlice";

/**
 * The steps of deleting a picture: start (the server works out what it would affect), then confirm
 * or cancel. Actions only; the dialog reads `storedImageSelect.removalReview`. The delete itself is
 * checked again on the server, so a stale warning cannot let one through.
 */
export function useStoredImageRemoval() {
  const dispatch = useAppDispatch();

  function startRemoval(imageKey: string) {
    dispatch(storedImageActions.removalStarted(imageKey));
    dispatch(
      storedImageActions.assessRemoveStoredImage({
        params: { imageKey },
        // A fresh answer every time: what uses a picture can change between two clicks.
        config: { force: true, showLoading: false },
      }),
    );
  }

  function cancelRemoval() {
    dispatch(storedImageActions.removalCancelled());
  }

  function confirmRemoval(imageKey: string) {
    dispatch(
      storedImageActions.removeStoredImage({
        params: { imageKey },
        config: { force: true, loadingMsg: "Deleting picture...", successMsg: "Picture deleted." },
      }),
    );
  }

  return { startRemoval, cancelRemoval, confirmRemoval };
}
