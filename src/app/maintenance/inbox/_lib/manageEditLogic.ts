import { wouldCreateCycle } from "@/app/equipment/_lib/wouldCreateCycle";
import type { SaveEquipmentParams } from "@/app/equipment/equipment/EquipmentTypes";
import type { SavePartParams } from "@/app/equipment/part/PartTypes";

// Checks for the manage panel's detail editor. The server stays the authority on keys, classes and
// cycles; these only give Kevin the reason before he presses Save. Each looks at every other record,
// retired included, so a retired record still holds its name and number.

/** The numbers the editor reads: digits only, from 1. Anything else is NaN so it is refused. */
export function parseEquipmentNumber(text: string): number {
  const trimmed = text.trim();
  return /^\d+$/.test(trimmed) ? Number(trimmed) : Number.NaN;
}

type ParentLike = { key: string; parentKey?: string };

/**
 * The keys that may become `key`'s parent: anything that is not `key` itself or one of its own
 * descendants (which would make a loop).
 */
export function parentCandidates<T extends ParentLike>(key: string, all: T[]): T[] {
  const parentByKey = new Map(all.map((item) => [item.key, item.parentKey] as const));
  return all.filter((item) => !wouldCreateCycle({ key, parentKey: item.key, parentByKey }));
}

type EquipmentLike = { equipmentKey: string; classKey: string; equipmentId: number };

/** Why this equipment cannot be saved with this number, or null. The class never changes. */
export function equipmentEditProblem({
  equipmentKey,
  classKey,
  numberText,
  equipment,
}: {
  equipmentKey: string;
  classKey: string;
  numberText: string;
  equipment: EquipmentLike[];
}): string | null {
  const number = parseEquipmentNumber(numberText);
  if (!Number.isInteger(number) || number < 1) return "The number is a whole number from 1.";
  const taken = equipment.some(
    (item) => item.equipmentKey !== equipmentKey && item.classKey === classKey && item.equipmentId === number,
  );
  return taken ? "That class already has equipment with this number (retired included)." : null;
}

/** Why this class cannot be saved with this label, or null. */
export function classEditProblem({
  classKey,
  label,
  classes,
}: {
  classKey: string;
  label: string;
  classes: { classKey: string; label: string }[];
}): string | null {
  const wanted = label.trim().toLowerCase();
  if (wanted === "") return "Give the class a name.";
  if (label.includes(">")) return "A class name cannot contain >.";
  const taken = classes.some((item) => item.classKey !== classKey && item.label.trim().toLowerCase() === wanted);
  return taken ? "Another class already has this name." : null;
}

type PartLike = { partKey: string; classKey: string; name: string; parentPartKey?: string };

/** Why this part cannot be saved with this name and parent, or null. */
export function partEditProblem({
  partKey,
  classKey,
  name,
  parentPartKey,
  parts,
}: {
  partKey: string;
  classKey: string;
  name: string;
  parentPartKey?: string;
  parts: PartLike[];
}): string | null {
  const wanted = name.trim().toLowerCase();
  if (wanted === "") return "Give the part a name.";
  if (name.includes(">")) return "A part name cannot contain >.";
  const taken = parts.some(
    (part) =>
      part.partKey !== partKey &&
      part.classKey === classKey &&
      part.parentPartKey === parentPartKey &&
      part.name.trim().toLowerCase() === wanted,
  );
  if (taken) return "That part already has a part with this name under the same parent.";
  if (parentPartKey !== undefined) {
    const parent = parts.find((part) => part.partKey === parentPartKey);
    if (!parent || parent.classKey !== classKey) return "A part and its parent must be in the same class.";
    const parentByKey = new Map(parts.map((part) => [part.partKey, part.parentPartKey] as const));
    if (wouldCreateCycle({ key: partKey, parentKey: parentPartKey, parentByKey })) {
      return "A part cannot sit under itself or under one of its own parts.";
    }
  }
  return null;
}

// Drag to reparent. A drop is the same edit as the detail editor's parent field, so it follows the
// same rules; these return the reason a drop is refused, or null when it is allowed.

type DragEquipment = { equipmentKey: string; parentEquipmentKey?: string };

/** Why `dragKey` cannot be dropped on `targetKey` (null is the top level), or null. */
export function equipmentDropProblem({
  dragKey,
  targetKey,
  equipment,
}: {
  dragKey: string;
  targetKey: string | null;
  equipment: DragEquipment[];
}): string | null {
  const dragged = equipment.find((item) => item.equipmentKey === dragKey);
  if (!dragged) return "That equipment is not loaded.";
  if (targetKey === null) return dragged.parentEquipmentKey === undefined ? "It is already at the top level." : null;
  if (dragged.parentEquipmentKey === targetKey) return "It is already carried by this.";
  const parentByKey = new Map(equipment.map((item) => [item.equipmentKey, item.parentEquipmentKey] as const));
  if (wouldCreateCycle({ key: dragKey, parentKey: targetKey, parentByKey })) {
    return "Equipment cannot be carried by itself or by something it carries.";
  }
  return null;
}

/** Where a part is dropped: on another part, on a class header, or on the top-level strip. */
export type PartDropTarget = { kind: "part"; key: string } | { kind: "class"; classKey: string } | { kind: "top" };

/** Why the part cannot be dropped there, or null. A part never leaves its class. */
export function partDropProblem({
  dragKey,
  target,
  parts,
}: {
  dragKey: string;
  target: PartDropTarget;
  parts: PartLike[];
}): string | null {
  const dragged = parts.find((part) => part.partKey === dragKey);
  if (!dragged) return "That part is not loaded.";

  let parentPartKey: string | undefined;
  if (target.kind === "part") {
    if (target.key === dragged.partKey) return "A part cannot sit under itself.";
    parentPartKey = target.key;
  } else if (target.kind === "class" && target.classKey !== dragged.classKey) {
    return "A part stays in its class.";
  }
  if (dragged.parentPartKey === parentPartKey) {
    return parentPartKey === undefined ? "It is already a top-level part." : "It is already in this part.";
  }
  return partEditProblem({
    partKey: dragged.partKey,
    classKey: dragged.classKey,
    name: dragged.name,
    parentPartKey,
    parts,
  });
}

type EquipmentRecord = {
  equipmentKey: string;
  classKey: string;
  equipmentId: number;
  modelNumber?: string;
  serialNumber?: string;
  retired?: boolean;
};

/** The whole equipment record with a new parent (undefined for the top level). */
export function equipmentReparentParams(item: EquipmentRecord, parentEquipmentKey: string | undefined): SaveEquipmentParams {
  return {
    equipmentKey: item.equipmentKey,
    classKey: item.classKey,
    equipmentId: item.equipmentId,
    ...(item.modelNumber && { modelNumber: item.modelNumber }),
    ...(item.serialNumber && { serialNumber: item.serialNumber }),
    ...(parentEquipmentKey && { parentEquipmentKey }),
    ...(item.retired && { retired: true }),
  };
}

type PartRecord = PartLike & { retired?: boolean };

/** The whole part record with a new parent (undefined for the top level). */
export function partReparentParams(item: PartRecord, parentPartKey: string | undefined): SavePartParams {
  return {
    partKey: item.partKey,
    classKey: item.classKey,
    name: item.name,
    ...(parentPartKey && { parentPartKey }),
    ...(item.retired && { retired: true }),
  };
}
