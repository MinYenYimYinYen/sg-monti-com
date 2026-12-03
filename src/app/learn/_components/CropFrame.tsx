import { cn } from "@/style/utils";
import { cropFrameLayout } from "@/app/learn/_lib/cropBox";
import type { CardImageCrop } from "@/app/studyDecks/studySections/studyCards/StudyCardTypes";

/**
 * Shows only the cropped part of a picture. The picture is passed as `children`, so this works for a
 * stored picture (`StoredImage`, which keeps its session-refresh retry) and for a preview of one
 * still waiting to be saved. The child must fill its parent's width and be as tall as its own shape
 * needs: `className="block h-auto w-full max-w-none"`. With no crop it shows the child as it is.
 *
 * The frame takes its width from `className` (or from its height, because it is given the crop's
 * shape), so give it one of the two. `widthPx` and `heightPx` are the whole picture's size.
 *
 * It sets inline styles for geometry only: the numbers come from the crop, so they cannot be classes.
 * Used by the manager's screens now, and written for the learner's study card.
 */
export function CropFrame({
  crop,
  widthPx,
  heightPx,
  className,
  children,
}: {
  crop: CardImageCrop | null;
  widthPx: number;
  heightPx: number;
  className?: string;
  children: React.ReactNode;
}) {
  if (crop === null) return <div className={className}>{children}</div>;

  const { aspectRatio, pictureStyle } = cropFrameLayout({ crop, widthPx, heightPx });
  return (
    <div className={cn("relative overflow-hidden", className)} style={{ aspectRatio }}>
      <div className="absolute" style={pictureStyle}>
        {children}
      </div>
    </div>
  );
}
