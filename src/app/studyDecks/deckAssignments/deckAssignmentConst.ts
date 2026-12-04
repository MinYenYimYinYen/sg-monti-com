/** How long a loaded list of assignments counts as fresh. */
export const DECK_ASSIGNMENT_LIST_STALE_MS = 15 * 60 * 1000;

/**
 * What a learner needs to open the study screen and see their cards: their own assignments and
 * answers, and the pictures on the cards. Assigning a deck gives the learner whichever of these
 * they lack (`deckAssignments.save`). It lives here, not in `studySession`, because that module is a
 * leaf that data modules may not import. The picture right is needed because the picture route
 * checks it, and the card ops decide which pictures a learner is shown.
 *
 * Granting follows the Users screen's rule: the manager must hold each of these themselves (or be a
 * superuser), so a manager's bundle must include them.
 */
export const STUDY_LEARNER_CAPABILITIES = [
  "studySession.read",
  "studySession.write",
  "storedImage.read",
] as const;
