import { filterOptions, type ComboboxOption } from "@/style/components/filterOptions";

/**
 * Whether typing `>` creates things ("Truck 8 > Spray Rig", "Pump > Diaphragm"). Off, `>` is silently
 * read as a space when text is turned into a create guess, and Enter on a `>` path no longer jumps
 * to the create dialog. The path search for parts is unaffected.
 */
export const easyAddEntities = false;

/** Typed text as the create dialog should read it: `>` is only meaningful while `easyAddEntities` is on. */
export function creationText(text: string): string {
  return easyAddEntities ? text : text.replaceAll(">", " ").replace(/\s+/g, " ").trim();
}

/** What an issue is about: a piece of equipment, or a whole class. Exactly one is ever stored. */
export type TargetValue = { kind: "equipment" | "class"; key: string };

type ClassLike = { classKey: string; label: string; retired?: boolean };
type EquipmentLike = {
  equipmentKey: string;
  classKey: string;
  equipmentId: number;
  retired?: boolean;
  serialNumber?: string;
  x: { label: string; pathLabel: string };
};

/**
 * The two columns of the target picker, each filtered by what was typed. Retired equipment and classes
 * are left out unless they are the current choice, so an old issue still shows what it is about. Equipment sorts
 * by number the way people count ("Truck 2" before "Truck 12").
 */
export function splitColumns({
  query,
  equipment,
  classes,
  selected,
}: {
  query: string;
  equipment: EquipmentLike[];
  classes: ClassLike[];
  selected: TargetValue | null;
}): { equipmentRows: ComboboxOption[]; classRows: ComboboxOption[] } {
  const equipmentOptions = equipment
    .filter((item) => !item.retired || (selected?.kind === "equipment" && selected.key === item.equipmentKey))
    .map((item) => ({ value: item.equipmentKey, label: item.x.pathLabel, hint: item.serialNumber }))
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
  const classOptions = classes
    .filter((item) => !item.retired || (selected?.kind === "class" && selected.key === item.classKey))
    .map((item) => ({ value: item.classKey, label: item.label }))
    .sort((a, b) => a.label.localeCompare(b.label));
  return {
    // ">" reads as a space: "Truck 8 > Spr" finds Spray Rig 8 carried by Truck 8, by its path.
    equipmentRows: filterOptions(equipmentOptions, query.replace(/>/g, " ")),
    classRows: filterOptions(classOptions, query),
  };
}

export function isSameTarget(a: TargetValue | null, b: TargetValue | null): boolean {
  return a !== null && b !== null && a.kind === b.kind && a.key === b.key;
}

/**
 * How the target picker opens when something is already chosen: the choice's label typed into the
 * search, and the highlight on its row in its own column. The column matters: with "Toro" the class
 * typed, "Toro 1" the equipment also matches, and Enter must still pick the class. Null when nothing
 * is chosen or the choice is not loaded.
 */
export function targetPrefill({
  value,
  equipment,
  classes,
}: {
  value: TargetValue | null;
  equipment: EquipmentLike[];
  classes: ClassLike[];
}): { query: string; column: TargetValue["kind"]; index: number } | null {
  if (!value) return null;
  const query =
    value.kind === "equipment"
      ? equipment.find((item) => item.equipmentKey === value.key)?.x.label
      : classes.find((item) => item.classKey === value.key)?.label;
  if (!query) return null;
  const { equipmentRows, classRows } = splitColumns({ query, equipment, classes, selected: value });
  const rows = value.kind === "equipment" ? equipmentRows : classRows;
  return { query, column: value.kind, index: Math.max(0, rows.findIndex((row) => row.value === value.key)) };
}

/** One piece of equipment the typed text proposes. Raw, so the dialog can edit it. */
export type ChainItem = {
  /** An existing class the name matched exactly, or "". */
  classKey: string;
  /** A class that does not exist yet and would be made with the equipment, or "". */
  newClassLabel: string;
  number: number;
};

export type ParsedText =
  | { kind: "class"; className: string }
  | { kind: "equipment"; items: ChainItem[] };

/**
 * Reads typed text as a chain of equipment split on ">" (as parts are), each nested in the one before.
 * A segment is a class name and an optional number: its last word, if digits only ("8", not "8A").
 * A segment with no number takes the previous one's, so "Truck 8 > Spray Rig" is Truck 8 with Spray
 * Rig 8 inside it, and "Truck 8 > Spray Rig 3" is Spray Rig 3 inside Truck 8. A class name that
 * matches an existing class exactly (any case) is that class, otherwise it is a class to make. A
 * single segment with no number is a class name ("Sprayer").
 *
 * A guess, never a decision: the dialog shows every item and Kevin can change them. Only the last
 * word is the number, so a class named "Toro 2000" reads right as "Toro 2000 4".
 */
export function parseEquipmentText(text: string, classes: ClassLike[]): ParsedText {
  const segments = text
    .split(">")
    .map((part) => part.trim().split(/\s+/).filter(Boolean))
    .filter((words) => words.length > 0)
    .map((words) => {
      const last = words[words.length - 1];
      const hasNumber = /^\d+$/.test(last) && Number(last) >= 1;
      return {
        name: (hasNumber ? words.slice(0, -1) : words).join(" "),
        number: hasNumber ? Number(last) : null,
      };
    });
  if (segments.length === 0) return { kind: "class", className: "" };
  if (segments.length === 1 && segments[0].number === null) return { kind: "class", className: segments[0].name };

  let lastNumber = 1;
  const items = segments.map((segment): ChainItem => {
    const number = segment.number ?? lastNumber;
    lastNumber = number;
    const existing = classes.find((item) => item.label.trim().toLowerCase() === segment.name.toLowerCase());
    return { classKey: existing?.classKey ?? "", newClassLabel: existing ? "" : segment.name, number };
  });
  return { kind: "equipment", items };
}

/** The key of the equipment that already is this class and number (retired included), or "". */
export function findExistingEquipment(item: ChainItem, equipment: EquipmentLike[]): string {
  if (!item.classKey) return "";
  return equipment.find((e) => e.classKey === item.classKey && e.equipmentId === item.number)?.equipmentKey ?? "";
}

/**
 * Why a chain cannot be saved, or null. Every item needs a class and a whole number from 1. An item
 * that already exists is fine (it is reused). Two new items may not be the same class and number.
 */
export function chainProblem(items: ChainItem[]): string | null {
  if (items.length === 0) return "Add at least one piece of equipment.";
  const seen = new Set<string>();
  for (const item of items) {
    const className = item.classKey || item.newClassLabel.trim();
    if (!className) return "Every row needs a class.";
    if (className.includes(">")) return "A class name cannot contain >.";
    if (!Number.isInteger(item.number) || item.number < 1) return "Every number is a whole number from 1.";
    const identity = `${item.classKey || item.newClassLabel.trim().toLowerCase()}#${item.number}`;
    if (seen.has(identity)) return "Two rows are the same equipment.";
    seen.add(identity);
  }
  return null;
}

/** False when this equipment already exists (retired included): same class, same number. */
export function canCreateEquipment(
  { classKey, equipmentId }: { classKey: string; equipmentId: number },
  equipment: EquipmentLike[],
): boolean {
  return Number.isInteger(equipmentId) && equipmentId >= 1 && !equipment.some((item) => item.classKey === classKey && item.equipmentId === equipmentId);
}

/** False for an empty text or for a class that already has this label. */
export function canCreateClass(text: string, classes: ClassLike[]): boolean {
  const label = text.trim().toLowerCase();
  return label !== "" && !label.includes(">") && !classes.some((item) => item.label.trim().toLowerCase() === label);
}

type PartLike = { classKey: string; name: string; parentPartKey?: string };

/** False for an empty name or one that a part of this class already has under the same parent. */
export function canCreatePart(
  { classKey, name, parentPartKey }: { classKey: string; name: string; parentPartKey?: string },
  parts: PartLike[],
): boolean {
  const wanted = name.trim().toLowerCase();
  return (
    wanted !== "" &&
    !parts.some(
      (part) =>
        part.classKey === classKey && part.parentPartKey === parentPartKey && part.name.trim().toLowerCase() === wanted,
    )
  );
}

/** "Wheels > Back Left > Tire" as ["Wheels", "Back Left", "Tire"]; empty names are dropped. */
export function parsePartPath(text: string): string[] {
  return text
    .split(">")
    .map((name) => name.trim())
    .filter((name) => name !== "");
}

type PartPathLike = { partKey: string; classKey: string; name: string; parentPartKey?: string };

/**
 * Walks a typed path down the class's existing parts by name (case-insensitive), level by level.
 * `parentKey` is the deepest part that already exists (undefined when even the first name is new);
 * `toCreate` is the names below it that still need creating, outermost first. When `toCreate` is
 * empty the whole path exists and `parentKey` is the part it names.
 */
export function resolvePartPath({
  names,
  classKey,
  parts,
}: {
  names: string[];
  classKey: string;
  parts: PartPathLike[];
}): { parentKey: string | undefined; toCreate: string[] } {
  let parentKey: string | undefined;
  for (let index = 0; index < names.length; index++) {
    const name = names[index].toLowerCase();
    const found = parts.find(
      (part) => part.classKey === classKey && part.parentPartKey === parentKey && part.name.trim().toLowerCase() === name,
    );
    if (!found) return { parentKey, toCreate: names.slice(index) };
    parentKey = found.partKey;
  }
  return { parentKey, toCreate: [] };
}

/** True when the typed text names parts that do not all exist yet, so an add row and a dialog make sense. */
export function partPathNeedsCreate(text: string, classKey: string, parts: PartPathLike[]): boolean {
  const names = parsePartPath(text);
  return names.length > 0 && resolvePartPath({ names, classKey, parts }).toCreate.length > 0;
}

/** The number after the one typed: "8" is "9". Blank when the text is not a whole number. */
export function nextNumberText(text: string): string {
  const trimmed = text.trim();
  return /^\d+$/.test(trimmed) ? String(Number(trimmed) + 1) : "";
}

/** A part row in the create form. `nested` means it goes inside the row above; `inKey` is an existing part it goes in. */
export type PartRowDraft = { id: string; name: string; nested: boolean; inKey?: string };

/**
 * Why these part rows cannot be saved, or null. Every name is needed and has no ">". A row that goes
 * in an existing part (or the top) may not repeat a name already there, and two rows with the same
 * parent (the row above when nested, else an existing part or the top) may not share a name.
 */
export function partRowsProblem({
  rows,
  classKey,
  topPartKey,
  parts,
}: {
  rows: PartRowDraft[];
  classKey: string;
  topPartKey: string;
  parts: PartLike[];
}): string | null {
  if (rows.length === 0 || rows.some((row) => row.name.trim() === "")) return "Give every part a name.";
  if (rows.some((row) => row.name.includes(">"))) return "A part name cannot contain >.";

  const seen = new Set<string>();
  for (const [index, row] of rows.entries()) {
    const isNew = row.nested && index > 0;
    const existingParent = row.inKey ?? (topPartKey || undefined);
    // A nested row sits in a part that does not exist yet, so only its siblings can clash with it.
    const parentId = isNew ? `new:${rows[index - 1].id}` : `old:${existingParent ?? ""}`;
    const identity = `${parentId}|${row.name.trim().toLowerCase()}`;
    if (seen.has(identity)) return "Two parts in the same place have this name.";
    seen.add(identity);
    if (!isNew && !canCreatePart({ classKey, name: row.name, parentPartKey: existingParent }, parts)) {
      return "A part with this name already exists there.";
    }
  }
  return null;
}
