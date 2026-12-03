"use client";

import { useState } from "react";
import { cn } from "@/style/utils";
import {
  boxFromPoints,
  fitWithinHeight,
  isUsableCrop,
  normalizeCrop,
  pointToFraction,
  selectionStyle,
  type FractionPoint,
} from "@/app/learn/_lib/cropBox";
import type { CardImageCrop } from "@/app/studyDecks/studySections/studyCards/StudyCardTypes";

/**
 * A picture with a box to draw over it. Drag on the picture to set the crop; the part outside the box
 * is dimmed. The picture is `children` (the same one for a stored picture and one still waiting to be
 * saved), and must fill the surface: `className="block h-auto w-full max-w-none"`.
 *
 * The surface gives itself the picture's exact shape and a width that keeps it within `maxHeightPx`
 * (`fitWithinHeight`), so the picture fills it and the box's fractions are fractions of the whole
 * picture. It must not be left to the browser to size from the picture: a picture capped only by a
 * max height keeps its natural width in the layout, and the surface would end up wider than the
 * picture, which skews every fraction. It has a ring, not a border, because a border would make its
 * content a slightly different shape from the picture's.
 *
 * It only reports a crop. A drag that is too small to be on purpose (a click) changes nothing, and a
 * box that covers the whole picture is reported as no crop (null). The pointer is captured on the
 * overlay, so a drag that leaves the picture keeps working and ends where the pointer is released.
 * `touch-none` keeps a finger drag from scrolling the page. `isDisabled` shows the box but ignores
 * the pointer.
 */
export function CropSurface({
  crop,
  widthPx,
  heightPx,
  maxHeightPx,
  isDisabled,
  onChangeAction,
  children,
}: {
  crop: CardImageCrop | null;
  /** The whole picture's size. */
  widthPx: number;
  heightPx: number;
  maxHeightPx: number;
  isDisabled: boolean;
  onChangeAction: (crop: CardImageCrop | null) => void;
  children: React.ReactNode;
}) {
  const { aspectRatio, maxWidthPx } = fitWithinHeight({ widthPx, heightPx, maxHeightPx });
  const [drag, setDrag] = useState<{ start: FractionPoint; current: FractionPoint } | null>(null);

  const shownCrop = drag === null ? crop : boxFromPoints({ start: drag.start, end: drag.current });

  function pointFrom(event: React.PointerEvent<HTMLDivElement>): FractionPoint {
    return pointToFraction({
      clientX: event.clientX,
      clientY: event.clientY,
      rect: event.currentTarget.getBoundingClientRect(),
    });
  }

  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (isDisabled || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const start = pointFrom(event);
    setDrag({ start, current: start });
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (drag !== null) setDrag({ start: drag.start, current: pointFrom(event) });
  }

  function handlePointerUp(event: React.PointerEvent<HTMLDivElement>) {
    if (drag === null) return;
    const box = boxFromPoints({ start: drag.start, end: pointFrom(event) });
    setDrag(null);
    if (isUsableCrop(box)) onChangeAction(normalizeCrop(box));
  }

  return (
    <div
      className="relative w-full select-none overflow-hidden rounded-md ring-1 ring-border"
      style={{ aspectRatio, maxWidth: maxWidthPx }}
    >
      {children}
      <div
        className={cn("absolute inset-0 touch-none", isDisabled ? "cursor-default" : "cursor-crosshair")}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => setDrag(null)}
      >
        {shownCrop !== null && (
          <div
            className="pointer-events-none absolute border-2 border-primary shadow-[0_0_0_9999px] shadow-foreground/40"
            style={selectionStyle(shownCrop)}
          />
        )}
      </div>
    </div>
  );
}
