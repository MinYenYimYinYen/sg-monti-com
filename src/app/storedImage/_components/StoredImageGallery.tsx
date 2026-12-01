"use client";

import { useSelector } from "react-redux";
import { Button } from "@/style/components/button";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { can } from "@/permission/can";
import { StoredImage } from "@/app/storedImage/_components/StoredImage";
import { StoredImageRemoveDialog } from "@/app/storedImage/_components/StoredImageRemoveDialog";
import { formatByteLength } from "@/app/storedImage/storedImageLogic";
import { storedImageSelect } from "@/app/storedImage/storedImageSelect";
import { useStoredImageRemoval } from "@/app/storedImage/useStoredImageRemoval";

/** Every stored picture, newest first, shown through the real GET route. */
export function StoredImageGallery() {
  const docs = useSelector(storedImageSelect.docs);
  const allows = useSelector(userCapabilitiesSelect.allows);
  const canDelete = allows(can.storedImage.delete);
  const { startRemoval } = useStoredImageRemoval();
  const newestFirst = [...docs].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">Stored pictures ({docs.length})</h2>
      {docs.length === 0 ? (
        <p className="text-sm text-muted-foreground">No pictures are stored yet.</p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {newestFirst.map((doc) => (
            <li key={doc.imageKey} className="flex flex-col gap-2 rounded-md border border-border bg-card p-3">
              <StoredImage imageKey={doc.imageKey} alt={`Stored picture ${doc.imageKey}`} />
              <div className="flex items-end justify-between gap-2">
                <div className="flex min-w-0 flex-col text-xs text-muted-foreground">
                  <span className="truncate">{doc.imageKey}</span>
                  <span>
                    {doc.widthPx} x {doc.heightPx} px, {formatByteLength(doc.byteLength)}, {doc.mimeType}
                  </span>
                </div>
                <Button
                  size="sm"
                  variant="destructive"
                  intensity="soft"
                  disabled={!canDelete}
                  onClick={() => startRemoval(doc.imageKey)}
                >
                  Delete
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <StoredImageRemoveDialog />
    </div>
  );
}
