import { useEffect, useEffectEvent } from "react";
import { findClipboardImage, shouldCapturePaste } from "@/app/storedImage/pastedImage/pastedImageLogic";
import { usePastedImage } from "@/app/storedImage/pastedImage/usePastedImage";

/**
 * Takes a picture from the clipboard whenever the user pastes, anywhere on the page, so snip,
 * Ctrl+V, snip, Ctrl+V works without clicking. It stands down while the user is typing in a field,
 * and when `enabled` is false (no `storedImage.write`). It also empties the queue when the page
 * goes away. Use it once, in the component that owns the queue.
 */
export function usePasteCapture({ enabled }: { enabled: boolean }) {
  const { queueFile, reset } = usePastedImage();

  // An effect event always sees the latest `enabled` without re-subscribing the listener.
  const onPaste = useEffectEvent((event: ClipboardEvent) => {
    if (!enabled || !event.clipboardData) return;
    const file = findClipboardImage(Array.from(event.clipboardData.items));
    const target = event.target instanceof HTMLElement ? event.target : null;
    const capture = shouldCapturePaste({
      targetTag: target?.tagName ?? null,
      isContentEditable: target?.isContentEditable ?? false,
      hasPictureOnClipboard: file !== null,
    });
    if (!capture || file === null) return;
    event.preventDefault();
    void queueFile(file);
  });

  const resetQueue = useEffectEvent(reset);

  useEffect(() => {
    document.addEventListener("paste", onPaste);
    return () => {
      document.removeEventListener("paste", onPaste);
      resetQueue();
    };
  }, []);
}
