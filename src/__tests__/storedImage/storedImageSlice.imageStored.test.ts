import { describe, expect, it } from "vitest";
import reducer, { storedImageActions } from "@/app/storedImage/storedImageSlice";
import type { StoredImageDoc } from "@/app/storedImage/StoredImageTypes";

function doc(imageKey: string, widthPx = 500): StoredImageDoc {
  return {
    imageKey,
    mimeType: "image/jpeg",
    widthPx,
    heightPx: 375,
    byteLength: 40_000,
    uploadedBySaId: "sa",
    createdAt: "2026-12-09T00:00:00.000Z",
    updatedAt: "2026-12-09T00:00:00.000Z",
  };
}

describe("imageStored", () => {
  it("adds a picture the server stored for the client", () => {
    const state = reducer(undefined, storedImageActions.imageStored(doc("a")));
    expect(state.docs.map((stored) => stored.imageKey)).toEqual(["a"]);
  });

  it("replaces a picture it already lists instead of duplicating it", () => {
    let state = reducer(undefined, storedImageActions.imageStored(doc("a", 500)));
    state = reducer(state, storedImageActions.imageStored(doc("a", 330)));
    expect(state.docs).toHaveLength(1);
    expect(state.docs[0].widthPx).toBe(330);
  });
});
