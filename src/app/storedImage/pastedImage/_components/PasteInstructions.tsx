"use client";

import { useRef } from "react";
import { useSelector } from "react-redux";
import { Button } from "@/style/components/button";
import { Notice } from "@/app/permission/_components/Notice";
import { IMG_BYTE_LIMIT } from "@/app/storedImage/storedImageConst";
import { pastedImageSelect } from "@/app/storedImage/pastedImage/pastedImageSelect";
import { usePastedImage } from "@/app/storedImage/pastedImage/usePastedImage";

/** How to add a picture: paste it, or choose a file. Shows why the last one could not be used. */
export function PasteInstructions({ canWrite }: { canWrite: boolean }) {
  const isEncoding = useSelector(pastedImageSelect.isEncoding);
  const problem = useSelector(pastedImageSelect.problem);
  const { queueFile } = usePastedImage();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const limitKb = Math.round(IMG_BYTE_LIMIT / 1024);

  return (
    <div className="flex flex-col gap-3">
      <Notice>
        <div className="flex flex-wrap items-center gap-3">
          <span>
            {!canWrite
              ? "You can look at stored pictures, but you need write access to add one."
              : isEncoding
                ? "Preparing the picture..."
                : "Snip a picture, then press Ctrl+V anywhere on this page. Each one is added to the list below."}
          </span>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void queueFile(file);
              event.target.value = "";
            }}
          />
          <Button
            size="sm"
            variant="primary"
            intensity="soft"
            disabled={!canWrite || isEncoding}
            onClick={() => fileInputRef.current?.click()}
          >
            Choose a file instead
          </Button>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Pictures are shrunk to fit {limitKb} KB and saved as JPEG. Press Win+Shift+S to snip on Windows. Nothing
          is saved until you press Save.
        </p>
      </Notice>
      {problem !== null && <Notice tone="warning">{problem}</Notice>}
    </div>
  );
}
