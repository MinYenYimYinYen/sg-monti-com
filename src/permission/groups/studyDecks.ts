import { defineGroup } from "@/permission/defineGroup";

// The agTest study system (src/app/agTest/planning). Kept apart from the old `study` group so that
// group can be deleted whole when the old module goes.
export const studyDecksGroup = defineGroup({
  key: "studyDecks",
  name: "Study decks",
  description: "Decks, cards and pictures that prepare employees for licensing exams",
  resources: {
    // `read` lists the pictures' metadata and fetches the bytes from /storedImage/api/<imageKey>.
    // There are no per-image checks: a student gets `read` through a permission bundle, and the
    // deck and card ops decide which pictures a student is shown. `write` uploads a picture.
    // `delete` removes one. A picture that a card uses cannot be deleted, so it is safe to hold.
    storedImage: { name: "Stored images", verbs: ["read", "write", "delete"] },
  },
});
