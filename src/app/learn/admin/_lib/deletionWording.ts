import type { DeletionAffected } from "@/lib/relationalDelete/relationalDeleteTypes";

/** "3 cards, 2 pictures and 40 reviews": what a delete affects, worded for people. */
export function listAffected(affected: DeletionAffected[]): string {
  const phrases = affected.map((one) => `${one.count} ${one.label}`);
  if (phrases.length <= 1) return phrases.join("");
  return `${phrases.slice(0, -1).join(", ")} and ${phrases[phrases.length - 1]}`;
}

/**
 * True when a delete would erase what learners have done: their assignments or their reviews. The
 * dialog says so in plain words, because it is the part a manager cannot undo.
 */
export function erasesLearnerProgress(cascades: DeletionAffected[]): boolean {
  return cascades.some((cascade) => cascade.entity === "reviewLog" || cascade.entity === "deckAssignment");
}
