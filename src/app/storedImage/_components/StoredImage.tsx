"use client";

import Image from "next/image";
import { useState } from "react";
import { useSelector } from "react-redux";
import { refreshSession } from "@/lib/api/api";
import { storedImageSelect } from "@/app/storedImage/storedImageSelect";
import { storedImageUrl } from "@/app/storedImage/storedImageLogic";

type StoredImageProps = {
  imageKey: string;
  alt: string;
  className?: string;
};

/**
 * A stored picture. The metadata must be loaded (`useStoredImages`), because the width and height
 * reserve the space; until then nothing is rendered.
 */
export function StoredImage({ imageKey, alt, className }: StoredImageProps) {
  const doc = useSelector(storedImageSelect.docByKey).get(imageKey);
  if (!doc) return null;

  // The key resets the retry state when the component is shown for another picture.
  return (
    <LoadedStoredImage
      key={imageKey}
      imageKey={imageKey}
      widthPx={doc.widthPx}
      heightPx={doc.heightPx}
      alt={alt}
      className={className}
    />
  );
}

type LoadedStoredImageProps = StoredImageProps & {
  widthPx: number;
  heightPx: number;
};

function LoadedStoredImage({ imageKey, widthPx, heightPx, alt, className }: LoadedStoredImageProps) {
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);

  // `unoptimized` is required, not a tuning choice: the optimizer fetches the source without the
  // user's cookies, and this route is behind a capability. The browser fetches it directly instead,
  // so it never goes through api(), whose 401 retry would refresh an expired session. Do that here:
  // refresh once, then show the picture again under a new key so the browser asks again.
  async function handleError() {
    if (attempt > 0) {
      setFailed(true);
      return;
    }
    const refreshed = await refreshSession();
    if (refreshed) {
      setAttempt(1);
    } else {
      setFailed(true);
    }
  }

  if (failed) {
    return (
      <div className="rounded-md border border-border bg-card p-3 text-sm text-muted-foreground">
        Picture unavailable
      </div>
    );
  }

  return (
    <Image
      key={attempt}
      src={storedImageUrl(imageKey)}
      width={widthPx}
      height={heightPx}
      alt={alt}
      unoptimized
      className={className ?? "h-auto max-w-full"}
      onError={handleError}
    />
  );
}
