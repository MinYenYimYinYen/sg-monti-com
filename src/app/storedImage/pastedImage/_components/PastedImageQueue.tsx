"use client";

import Image from "next/image";
import { useSelector } from "react-redux";
import { Button } from "@/style/components/button";
import { formatByteLength } from "@/app/storedImage/storedImageLogic";
import type { QueuedImage, QueuedImageStatus } from "@/app/storedImage/pastedImage/PastedImageTypes";
import { pastedImageSelect } from "@/app/storedImage/pastedImage/pastedImageSelect";
import { usePastedImage } from "@/app/storedImage/pastedImage/usePastedImage";

const STATUS_LABELS: Record<QueuedImageStatus, string> = {
  queued: "Not saved yet",
  storing: "Saving...",
  stored: "Saved",
  failed: "Not saved",
};

/** The pictures that were pasted or chosen and are waiting to be saved, with Save and Discard on each. */
export function PastedImageQueue({ canWrite }: { canWrite: boolean }) {
  const queuedImages = useSelector(pastedImageSelect.queuedImages);
  const savableImages = useSelector(pastedImageSelect.savableImages);
  const hasStoredImages = useSelector(pastedImageSelect.hasStoredImages);
  const { storeQueuedImage, storeAll, discard, clearStored } = usePastedImage();

  if (queuedImages.length === 0) return null;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-semibold">Waiting to be saved</h2>
        <Button
          size="sm"
          variant="primary"
          disabled={!canWrite || savableImages.length === 0}
          onClick={() => void storeAll(savableImages)}
        >
          Save all ({savableImages.length})
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={!hasStoredImages}
          onClick={() => clearStored(queuedImages.filter((queuedImage) => queuedImage.status === "stored"))}
        >
          Clear saved
        </Button>
      </div>
      <ul className="flex flex-col gap-2">
        {queuedImages.map((queuedImage) => (
          <QueuedImageRow
            key={queuedImage.imageKey}
            queuedImage={queuedImage}
            canWrite={canWrite}
            onSaveAction={() => void storeQueuedImage(queuedImage)}
            onDiscardAction={() => discard(queuedImage.imageKey)}
          />
        ))}
      </ul>
    </div>
  );
}

function QueuedImageRow({
  queuedImage,
  canWrite,
  onSaveAction,
  onDiscardAction,
}: {
  queuedImage: QueuedImage;
  canWrite: boolean;
  onSaveAction: () => void;
  onDiscardAction: () => void;
}) {
  const { status, failureMessage } = queuedImage;
  const isBusy = status === "storing";

  return (
    <li className="flex flex-wrap items-center gap-3 rounded-md border border-border bg-card p-3">
      {/* A blob: URL from this browser, so there is nothing for the optimizer to fetch. */}
      <Image
        src={queuedImage.previewUrl}
        width={queuedImage.widthPx}
        height={queuedImage.heightPx}
        alt="A picture waiting to be saved"
        unoptimized
        className="h-24 w-auto max-w-48 rounded-md border border-border object-contain"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
        <span>
          {queuedImage.widthPx} x {queuedImage.heightPx} px, {formatByteLength(queuedImage.byteLength)}
        </span>
        <span className={status === "failed" ? "text-destructive" : "text-muted-foreground"}>
          {STATUS_LABELS[status]}
          {status === "failed" && failureMessage !== null ? `: ${failureMessage}` : ""}
        </span>
        <span className="truncate text-xs text-muted-foreground">{queuedImage.imageKey}</span>
      </div>
      <div className="flex gap-2">
        {status !== "stored" && (
          <Button size="sm" variant="primary" disabled={!canWrite || isBusy} onClick={onSaveAction}>
            {status === "failed" ? "Try again" : "Save"}
          </Button>
        )}
        {status !== "stored" && (
          <Button size="sm" variant="destructive" intensity="soft" disabled={isBusy} onClick={onDiscardAction}>
            Discard
          </Button>
        )}
      </div>
    </li>
  );
}
