import { z } from "zod";
import { CROP_MIN_FRACTION } from "@/app/learn/_lib/cropBox";

// Pure, so the rules for a proposed picture and the layout of its preview can be tried without a store
// or a browser. A picture is a place on a page Claude holds, not an image: it is cut out and stored only
// when the manager approves the card, so Claude never sees or invents an image key.

/**
 * What the model is told about a picture is only what it does, not when to use one. Whether a card gets a
 * picture is Claude's own call, and the wording is tightened from what it does with this.
 */
export const proposedPictureSchema = z
  .object({
    page: z.number().int().min(1).describe("The PDF page number (not the printed page number) the picture is on."),
    x: z.number().min(0).max(1).describe("The picture's left edge, as a fraction (0 to 1) of the page's width, from the page's left."),
    y: z.number().min(0).max(1).describe("The picture's top edge, as a fraction (0 to 1) of the page's height, from the page's top."),
    width: z.number().gt(0).max(1).describe("The picture's width, as a fraction (0 to 1) of the page's width."),
    height: z.number().gt(0).max(1).describe("The picture's height, as a fraction (0 to 1) of the page's height."),
  })
  .describe(
    "Optional: a picture for the card, cut from a page you hold. It is shown with the prompt, so the learner sees it " +
      "before answering, which means it must not show the answer: leave out any caption or label that gives it away. " +
      "Omit it for a card with no picture.",
  );

export type ProposedPicture = z.infer<typeof proposedPictureSchema>;

// For floating point: a box that touches the page's edge may add up to a hair over 1.
const EDGE_TOLERANCE = 1e-6;

/**
 * Why a picture cannot be delivered, in words for Claude, or null when it can. The page must be one Claude
 * holds (a printed page number is the usual mistake), the box must stay on the page, and it must be big
 * enough to be a picture on purpose.
 */
export function findPictureProblem({
  picture,
  heldPageNumbers,
}: {
  picture: ProposedPicture;
  heldPageNumbers: ReadonlySet<number>;
}): string | null {
  if (!heldPageNumbers.has(picture.page)) {
    return `its picture is on PDF page ${picture.page}, which is not one of the pages you hold. Open it with showPages first, or correct the number.`;
  }
  const { x, y, width, height } = picture;
  if (x + width > 1 + EDGE_TOLERANCE || y + height > 1 + EDGE_TOLERANCE) {
    return "its picture box runs off the page. x plus width and y plus height must each be at most 1.";
  }
  if (width < CROP_MIN_FRACTION || height < CROP_MIN_FRACTION) {
    return `its picture box is too small. Width and height must each be at least ${CROP_MIN_FRACTION} of the page.`;
  }
  return null;
}

/**
 * Reads a picture from a saved tool call. Lenient, unlike the tool's own schema: the input was checked when
 * the tool ran, and a conversation saved before pictures existed, or under an older schema, must still be
 * readable. A picture that does not parse is no picture.
 */
export function readSavedPicture(rawPicture: unknown): ProposedPicture | null {
  const parsed = proposedPictureSchema.safeParse(rawPicture);
  return parsed.success ? parsed.data : null;
}

export type PictureCaptureSize = {
  /** The pdf.js scale at which the page is drawn: pixels per point. */
  scale: number;
  /** The canvas that holds only the box. */
  widthPx: number;
  heightPx: number;
};

/**
 * How to draw only a picture's box at full detail. The canvas is the size of the box, not of the page, so a
 * small box on a page costs a small canvas however sharp it is drawn: the page is drawn at the scale that
 * makes the box `targetWidthPx` wide and shifted so the box lands on the canvas. Neither side of the canvas
 * passes `maxSidePx`, so a tall narrow box is drawn smaller rather than asking for a huge canvas.
 */
export function pictureCaptureSize({
  picture,
  pageSize,
  targetWidthPx,
  maxSidePx,
}: {
  picture: ProposedPicture;
  pageSize: { widthPoints: number; heightPoints: number };
  targetWidthPx: number;
  maxSidePx: number;
}): PictureCaptureSize {
  const boxWidthPoints = picture.width * pageSize.widthPoints;
  const boxHeightPoints = picture.height * pageSize.heightPoints;
  const scale = Math.min(targetWidthPx / boxWidthPoints, maxSidePx / boxWidthPoints, maxSidePx / boxHeightPoints);
  return {
    scale,
    widthPx: Math.max(1, Math.round(boxWidthPoints * scale)),
    heightPx: Math.max(1, Math.round(boxHeightPoints * scale)),
  };
}

export type PictureRegionLayout = {
  /** The whole page is drawn this wide, so the box fills `frameWidthPx`. */
  pageWidthPx: number;
  frameWidthPx: number;
  /** 0 until the page's own shape is known, which hides the frame's contents until it can be placed. */
  frameHeightPx: number;
  offsetLeftPx: number;
  offsetTopPx: number;
};

/**
 * How to show only a picture's box: draw the whole page wide enough that the box is `targetWidthPx`, and
 * slide it so the box sits in the frame. A box of a tenth of the page would need a page ten times wider, so
 * the page is capped at `maxPageWidthPx` (the preview is then smaller than the target, never blurrier
 * than the cap allows), because every preview is a full canvas in memory.
 */
export function regionPreviewLayout({
  picture,
  pageSize,
  targetWidthPx,
  maxPageWidthPx,
}: {
  picture: ProposedPicture;
  /** The page's own size, or null before it is read. Only its shape is used. */
  pageSize: { widthPoints: number; heightPoints: number } | null;
  targetWidthPx: number;
  maxPageWidthPx: number;
}): PictureRegionLayout {
  const pageWidthPx = Math.max(1, Math.round(Math.min(targetWidthPx / picture.width, maxPageWidthPx)));
  const pageHeightPx = pageSize === null ? 0 : (pageWidthPx * pageSize.heightPoints) / pageSize.widthPoints;
  return {
    pageWidthPx,
    frameWidthPx: pageWidthPx * picture.width,
    frameHeightPx: pageHeightPx * picture.height,
    offsetLeftPx: -picture.x * pageWidthPx,
    offsetTopPx: -picture.y * pageHeightPx,
  };
}
