import { describe, expect, it } from "vitest";
import { pictureCaptureSize } from "@/app/learn/admin/claude/_tools/pictureLogic";

const page = { widthPoints: 612, heightPoints: 792 };

describe("pictureCaptureSize", () => {
  it("makes the box the target width, however small it is on the page", () => {
    const size = pictureCaptureSize({
      picture: { page: 1, x: 0.1, y: 0.1, width: 0.2, height: 0.1 },
      pageSize: page,
      targetWidthPx: 1200,
      maxSidePx: 2400,
    });
    expect(size.widthPx).toBe(1200);
    // The shape of the box on the page: 0.1 * 792 high over 0.2 * 612 wide.
    expect(size.heightPx).toBe(Math.round(1200 * ((0.1 * 792) / (0.2 * 612))));
  });

  it("draws the page at the scale that gives that width", () => {
    const size = pictureCaptureSize({
      picture: { page: 1, x: 0, y: 0, width: 0.5, height: 0.5 },
      pageSize: page,
      targetWidthPx: 1200,
      maxSidePx: 2400,
    });
    expect(size.scale).toBeCloseTo(1200 / (0.5 * 612));
  });

  it("keeps a tall narrow box under the side limit", () => {
    const size = pictureCaptureSize({
      picture: { page: 1, x: 0.4, y: 0.05, width: 0.05, height: 0.9 },
      pageSize: page,
      targetWidthPx: 1200,
      maxSidePx: 2400,
    });
    expect(size.heightPx).toBeLessThanOrEqual(2400);
    expect(size.widthPx).toBeLessThan(1200);
  });

  it("never returns an empty canvas", () => {
    const size = pictureCaptureSize({
      picture: { page: 1, x: 0, y: 0, width: 0.0001, height: 0.0001 },
      pageSize: page,
      targetWidthPx: 1200,
      maxSidePx: 2400,
    });
    expect(size.widthPx).toBeGreaterThanOrEqual(1);
    expect(size.heightPx).toBeGreaterThanOrEqual(1);
  });
});
