/**
 * A pair of records that would end up the same thing after a merge: `moveKey` is the one that would
 * move, `keepKey` the one already there. `label` says what they have in common, for the dialog.
 */
export type MergeClash = {
  kind: "equipment" | "part";
  moveKey: string;
  keepKey: string;
  label: string;
};

/**
 * The verdict on a merge, from the loaded records (the server runs the same check on the database
 * and stays the authority). `problem` is why it cannot be done, or null. `clashes` lists the pairs
 * Kevin must rename or delete first; it is empty when the problem is something else.
 */
export type MergeCheck = {
  problem: string | null;
  clashes: MergeClash[];
};

export function mergeRefused(problem: string): MergeCheck {
  return { problem, clashes: [] };
}

export const MERGE_OK: MergeCheck = { problem: null, clashes: [] };

export function sameText(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

export function pluralize(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}
