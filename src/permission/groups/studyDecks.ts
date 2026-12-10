import { defineGroup } from "@/permission/defineGroup";

// The agTest study system (src/app/agTest/planning). Decks, cards, assignments and each user's
// progress are added here as their modules are built. Pictures and PDFs are not here: they know
// nothing about decks and live in `storedDocuments`.
export const studyDecksGroup = defineGroup({
  key: "studyDecks",
  name: "Study decks",
  description: "Flash card decks that prepare employees for licensing exams",
  resources: {
    // `read` lists every deck and its sections, which is the author's view. A student sees decks
    // through assignment, not through this capability. `write` creates and edits a deck and its
    // sections, and orders the sections. Sections have no resource of their own: they are part of
    // the deck's structure. `delete` removes a deck or a section and, with it, all of its cards and
    // every user's review history on them, so treat it as an administrator's permission.
    studyDecks: { name: "Study decks", verbs: ["read", "write", "delete"] },
    // `read` lists the cards of a deck in every status, which is the author's view. `write` creates
    // and edits cards and attaches pictures. `delete` removes a card with every user's schedule and
    // review history on it, and its picture too when no other card shows it. `delete` also reads the
    // cards that learners have reported (`getComplaints`), which is what fills the flash card reports
    // in the notifications tray: the people who can remove a card are the ones asked to look at it.
    // Resolving a report takes `write`.
    studyCards: { name: "Study cards", verbs: ["read", "write", "delete"] },
    // `read` lists every user's assignments, which is the manager's view. `write` assigns a deck to
    // a user, sets its goal date and replaces an existing assignment. A new assignment also gives
    // the learner the study access they lack (studySession.read and .write, storedImage.read), and
    // only a manager who holds those can: keep them in the manager's bundle. `delete` unassigns and
    // also deletes the user's progress on that attempt, so treat it as an administrator's permission.
    deckAssignments: { name: "Deck assignments", verbs: ["read", "write", "delete"] },
    // `read` shows every learner's progress on a deck: who has answered, when, how much, and how
    // often they knew it. That is a named person's study record, so give it to managers
    // deliberately. It reports on assignments, so it is not a way to read a card or a deck.
    studyProgress: { name: "Study progress report", verbs: ["read"] },
    // What the studying user's own screen calls. It grants the use of those handlers and nothing
    // about anyone else: each handler takes the caller from the session and never from the
    // request, so a student can only ever reach their own assignments. Not every handler needs its
    // own verb, so this resource has only the ones some handler checks. `read` loads the caller's
    // assignments and their own review history. `write` records the caller's own answers, and lets
    // them report a card that does not make sense (`submitCardComplaint`, on a card of their own deck).
    studySession: { name: "Study session (own decks)", verbs: ["read", "write"] },
  },
});
