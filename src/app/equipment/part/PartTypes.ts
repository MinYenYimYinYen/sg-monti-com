import { CreatedUpdated } from "@/lib/mongoose/mongooseTypes";

/** A make of a part Kevin has used, with a note on it. */
export type PartBrand = {
  brand: string;
  comments: string;
};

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
  brands: PartBrand[];
  /** Hidden from pickers instead of deleted, since issues and work lines point at the part. */
  retired?: boolean;
};

/** What the client sends to save a part. The key is minted client-side. */
export type SavePartParams = {
  partKey: string;
  classKey: string;
  parentPartKey?: string;
  name: string;
  brands: PartBrand[];
  retired?: boolean;
};
