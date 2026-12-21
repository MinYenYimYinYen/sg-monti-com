import { CreatedUpdated } from "@/lib/mongoose/mongooseTypes";

/**
 * A class-level component with no identity of its own: a hose reel, or the swivel inside it. Parts nest
 * through `parentPartKey`, and a child shares its parent's class. The library starts empty and
 * grows as Kevin works, so a parent is saved before its children.
 *
 * Points at its class by `classKey` only, never by the class's type. `classKey` cannot change
 * once saved. Parts are shared by every piece of equipment of the class: which equipment a part
 * was worked on is recorded in the issue's `partWork`, not here.
 */
export type PartDoc = CreatedUpdated & {
  partKey: string;
  classKey: string;
  parentPartKey?: string;
  name: string;
  /** Hidden from pickers instead of deleted, since issues and work lines point at the part. */
  retired?: boolean;
};

/** Merge the part `fromKey` into the part `intoKey`. The survivor keeps its own name. */
export type MergePartParams = { fromKey: string; intoKey: string };

/** What a merge would do, for the dialog. `problem` is why it cannot be done, or null. */
export type PartMergeAssessment = {
  problem: string | null;
  /** Issues with a work line on the part that goes. */
  issues: number;
  workLines: number;
  /** Parts that sit directly under it and would move under the survivor. */
  childParts: number;
};

/** What a merge did, so the client can update without reloading the parts. */
export type PartMergeResult = {
  fromKey: string;
  intoKey: string;
  /** The parts that moved under the survivor. */
  childPartKeys: string[];
  issues: number;
  workLines: number;
};

/** What the client sends to save a part. The key is minted client-side. */
export type SavePartParams = {
  partKey: string;
  classKey: string;
  parentPartKey?: string;
  name: string;
  retired?: boolean;
};
