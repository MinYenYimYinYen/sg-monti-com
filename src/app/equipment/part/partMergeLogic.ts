import { wouldCreateCycle } from "@/app/equipment/_lib/wouldCreateCycle";

type MergePart = { partKey: string; classKey: string; name: string; parentPartKey?: string };

function sameName(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

/**
 * Why `fromKey` cannot be merged into `intoKey`, or null. A merge moves the work lines and the
 * sub-parts of the first part onto the second and removes the first, so the two must share a class,
 * the survivor cannot be inside the part that goes, and a moving sub-part cannot meet a sub-part of
 * the same name already under the survivor. `parts` is every part, retired included. Shared by the
 * server (which stays the authority) and the dialog (which shows the reason before asking).
 */
export function partMergeProblem({
  fromKey,
  intoKey,
  parts,
}: {
  fromKey: string;
  intoKey: string;
  parts: MergePart[];
}): string | null {
  if (fromKey === intoKey) return "A part cannot be merged into itself.";
  const from = parts.find((part) => part.partKey === fromKey);
  const into = parts.find((part) => part.partKey === intoKey);
  if (!from || !into) return "That part no longer exists.";
  if (from.classKey !== into.classKey) return "Parts can only be merged within the same class.";

  const parentByKey = new Map(parts.map((part) => [part.partKey, part.parentPartKey] as const));
  if (wouldCreateCycle({ key: fromKey, parentKey: intoKey, parentByKey })) {
    return "A part cannot be merged into one of its own sub-parts.";
  }

  // The part that goes may itself sit under the survivor, so it is not one of the names to meet.
  const staying = parts.filter((part) => part.parentPartKey === intoKey && part.partKey !== fromKey);
  const clashes = parts.filter(
    (part) => part.parentPartKey === fromKey && staying.some((other) => sameName(other.name, part.name)),
  );
  if (clashes.length > 0) {
    const names = clashes.map((part) => part.name).join(", ");
    return `${names} already ${clashes.length === 1 ? "exists" : "exist"} under ${into.name}. Merge ${
      clashes.length === 1 ? "those two parts" : "each of those pairs"
    } first.`;
  }
  return null;
}
