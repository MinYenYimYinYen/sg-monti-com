import type { DeletionRemoved } from "@/lib/relationalDelete/relationalDeleteTypes";
import { executeStudyDeletion } from "@/app/studyDecks/deletion/studyDeletionRegistry";

/**
 * Deletes the picture a card save took off the card, unless another card still shows it. It asks the
 * delete engine to delete the picture, and the engine already refuses while a card shows it (a
 * picture has a `block` child entry for cards), so "does any other card use it" is the engine's
 * answer and not a second check here. Call it after the card is written, so the saved card no longer
 * counts as showing it. The caller has already connected to the database.
 *
 * Returns what was removed. A picture another card shows is simply left, and so is one the engine
 * could not delete: the card is already saved, and failing the save now would make a retry look like
 * "nothing changed" and never sweep. The leftover is an unused picture, which `/storedImage` can
 * delete. Only the failure is logged, because a refusal is the expected case.
 */
export async function sweepReplacedCardImage(imageKey: string): Promise<DeletionRemoved[]> {
  try {
    const result = await executeStudyDeletion({ entity: "storedImage", keys: [imageKey] });
    return result.ok ? result.removed : [];
  } catch {
    console.error(`[studyCards] Could not delete the picture ${imageKey} that a card save replaced.`);
    return [];
  }
}
