// The vocabulary of relational deletion (see relationalDelete.readme.md). Client safe: the
// assessment and the result cross the API, so the UI imports these. No model or server imports.

/** What happens to the records that point at one being deleted. */
export type DeletionRule = "block" | "cascade";

/** A kind of record that points at another, and how to find the ones that do. */
export type DeletionChild<Name extends string> = {
  entity: Name;
  rule: DeletionRule;
  /** The keys of this child's records that point at any of `parentKeys`. */
  findKeys: (parentKeys: string[]) => Promise<string[]>;
};

/**
 * A kind of record that the deleted one points at, and that goes with it only when nothing else
 * uses it. This is the opposite direction to a child: a card points at a picture, and deleting the
 * card deletes the picture unless another card still shows it. It is never a blocker.
 */
export type DeletionSweep<Name extends string> = {
  entity: Name;
  /** The keys of `entity` records that any of `keys` point at. */
  findReferencedKeys: (keys: string[]) => Promise<string[]>;
  /**
   * Of `candidateKeys`, the ones that a record outside `deletingKeys` still points at. The records
   * being deleted do not count as uses, because they are going.
   */
  findStillUsedKeys: (params: { candidateKeys: string[]; deletingKeys: string[] }) => Promise<string[]>;
};

export type DeletionEntity<Name extends string> = {
  label: { singular: string; plural: string };
  /**
   * Removes exactly these records and nothing else. The engine has already dealt with their
   * children, so this never looks at relationships.
   */
  deleteKeys: (keys: string[]) => Promise<void>;
  /** The records that point at this one. Empty when nothing references it yet. */
  children: DeletionChild<Name>[];
  /** The records this one points at that are deleted with it once nothing else uses them. */
  orphanSweeps?: DeletionSweep<Name>[];
};

/** Every entity in one deletion graph, keyed by name. The registry is server only; it holds the models. */
export type DeletionRegistry<Name extends string> = Record<Name, DeletionEntity<Name>>;

/** How many records of one kind are affected, worded for people ("3 cards"). */
export type DeletionAffected = {
  entity: string;
  label: string;
  count: number;
};

/** What a delete would do, without doing it. The UI warns in proportion to this. */
export type DeletionAssessment = {
  /** Deleted along with the request. */
  cascades: DeletionAffected[];
  /** Stop the delete. Empty means it is allowed. */
  blockers: DeletionAffected[];
};

/** Keys that were removed, so each slice can drop them from state. */
export type DeletionRemoved = {
  entity: string;
  keys: string[];
};

export type DeletionResult = {
  removed: DeletionRemoved[];
};
