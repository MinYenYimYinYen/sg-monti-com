import { defineGroup } from "@/permission/defineGroup";

// The agTest study system (src/app/agTest/planning). Decks, cards, assignments and each user's
// progress are added here as their modules are built. Pictures and PDFs are not here: they know
// nothing about decks and live in `storedDocuments`.
export const studyDecksGroup = defineGroup({
  key: "studyDecks",
  name: "Study decks",
  description: "Flash card decks that prepare employees for licensing exams",
  resources: {
    // `read` lists every deck, drafts included, which is the author's view. A student sees decks
    // through assignment, not through this capability. `write` creates and edits a deck and
    // publishes it. `delete` removes a deck and, once cards exist, all of its cards with every
    // user's schedules and review history on them, so treat it as an administrator's permission.
    studyDecks: { name: "Study decks", verbs: ["read", "write", "delete"] },
    // `read` lists the cards of a deck in every status, which is the author's view. `write` creates
    // and edits cards and attaches pictures. `delete` removes a card with every user's schedule and
    // review history on it, and its picture too when no other card shows it.
    studyCards: { name: "Study cards", verbs: ["read", "write", "delete"] },
  },
});
