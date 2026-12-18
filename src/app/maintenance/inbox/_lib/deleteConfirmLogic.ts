import type { EquipmentDeletionEntity } from "@/app/equipment/deletion/equipmentDeletionTypes";
import type { DeletionAffected } from "@/lib/relationalDelete/relationalDeleteTypes";

/** The word for each kind of record in the dialog's sentences. */
const ENTITY_NOUN: Record<EquipmentDeletionEntity, string> = {
  equipmentClass: "equipment class",
  part: "part",
  equipment: "equipment",
  maintenanceRequest: "request",
  maintenanceIssue: "issue",
};

export function entityNoun(entity: EquipmentDeletionEntity): string {
  return ENTITY_NOUN[entity];
}

/**
 * What Kevin must type before Delete enables: the record's name where it has one (so he has read
 * which one it is), and DELETE for a request or an issue, which are named only by their note.
 */
export function confirmationWord({ entity, label }: { entity: EquipmentDeletionEntity; label: string }): string {
  if (entity === "maintenanceRequest" || entity === "maintenanceIssue") return "DELETE";
  return label.trim() === "" ? "DELETE" : label.trim();
}

/** True when what was typed is the confirmation word, ignoring case and surrounding spaces. */
export function isDeleteConfirmed({ typed, word }: { typed: string; word: string }): boolean {
  return typed.trim().toLowerCase() === word.toLowerCase();
}

/** "3 issues and 2 pieces of equipment": the affected kinds, worded for a sentence. */
export function describeAffected(affected: DeletionAffected[]): string {
  const pieces = affected.map((one) => `${one.count} ${one.label}`);
  if (pieces.length <= 1) return pieces.join("");
  return `${pieces.slice(0, -1).join(", ")} and ${pieces[pieces.length - 1]}`;
}
