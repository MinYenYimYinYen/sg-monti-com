import { assessDeletion, executeDeletion } from "@/lib/relationalDelete/relationalDelete";
import type { DeletionRegistry } from "@/lib/relationalDelete/relationalDeleteTypes";
import { StoredImageModel } from "@/app/storedImage/StoredImageModel";
import { StoredPdfModel } from "@/app/storedPDF/StoredPdfModel";
import { StoredPdfPageModel } from "@/app/storedPDF/StoredPdfPageModel";
import { StoredPdfPagePartModel } from "@/app/storedPDF/StoredPdfPagePartModel";
import { StudyDeckModel } from "@/app/studyDecks/StudyDeckModel";
import { StudySectionModel } from "@/app/studyDecks/studySections/StudySectionModel";
import { StudyCardModel } from "@/app/studyDecks/studySections/studyCards/StudyCardModel";
import { DeckAssignmentModel } from "@/app/studyDecks/deckAssignments/DeckAssignmentModel";
import { ReviewLogModel } from "@/app/studyDecks/studySections/studyCards/reviewLogs/ReviewLogModel";

// Server only. The one place that knows how every study record relates to the others when
// something is deleted. It sits above the study modules because it has to import all of their
// models, and a child module never imports its parent. The rules and the reasoning are in
// src/lib/relationalDelete/relationalDelete.readme.md, and the planned outcomes are in
// src/app/agTest/planning/01_dataRequirements.md ("Deletion").
//
// Add each module here when it is built: its entity, then a `children` entry on whatever it points
// at. A new module is not finished until its delete rules are in this file.

export type StudyDeletionEntity =
  | "storedImage"
  | "storedPdf"
  | "studyDeck"
  | "studySection"
  | "studyCard"
  | "deckAssignment"
  | "reviewLog";

const registry: DeletionRegistry<StudyDeletionEntity> = {
  storedImage: {
    label: { singular: "picture", plural: "pictures" },
    deleteKeys: async (imageKeys) => {
      await StoredImageModel.deleteMany({ imageKey: { $in: imageKeys } });
    },
    // A picture a card shows cannot be deleted directly (`rule: "block"`). Deleting the card is the
    // way to free it, and `studyCard` sweeps the picture then if no other card shows it.
    children: [
      {
        entity: "studyCard",
        rule: "block",
        findKeys: async (imageKeys) => {
          const cardKeys: string[] = await StudyCardModel.distinct("cardKey", { "image.imageKey": { $in: imageKeys } });
          return cardKeys;
        },
      },
    ],
  },
  storedPdf: {
    label: { singular: "PDF", plural: "PDFs" },
    // The pages and their parts are part of the PDF, not separate entities, so they go with it here. The PDF is
    // marked `uploading` first: if the page delete fails part way, a PDF that still lists as
    // `complete` would be missing pages. This way it shows as unfinished, and the delete can be run again.
    deleteKeys: async (pdfKeys) => {
      await StoredPdfModel.updateMany({ pdfKey: { $in: pdfKeys } }, { $set: { status: "uploading", byteLength: 0 } });
      await StoredPdfPageModel.deleteMany({ pdfKey: { $in: pdfKeys } });
      // Parts of big pages, including those of a page that was never committed.
      await StoredPdfPagePartModel.deleteMany({ pdfKey: { $in: pdfKeys } });
      await StoredPdfModel.deleteMany({ pdfKey: { $in: pdfKeys } });
    },
    // Nothing references a PDF: cards do not point at PDFs.
    children: [],
  },
  studyDeck: {
    label: { singular: "deck", plural: "decks" },
    deleteKeys: async (deckKeys) => {
      await StudyDeckModel.deleteMany({ deckKey: { $in: deckKeys } });
    },
    // Sections and assignments point at a deck and are deleted with it (`rule: "cascade"`). Cards
    // are reached through their sections, so the deck has no direct card entry: a card is always in
    // a section of its deck, and listing it twice would only make the engine plan it twice.
    children: [
      {
        entity: "studySection",
        rule: "cascade",
        findKeys: async (deckKeys) => {
          const sectionKeys: string[] = await StudySectionModel.distinct("sectionKey", {
            deckKey: { $in: deckKeys },
          });
          return sectionKeys;
        },
      },
      {
        entity: "deckAssignment",
        rule: "cascade",
        findKeys: async (deckKeys) => {
          const assignmentKeys: string[] = await DeckAssignmentModel.distinct("assignmentKey", {
            deckKey: { $in: deckKeys },
          });
          return assignmentKeys;
        },
      },
    ],
  },
  studySection: {
    label: { singular: "section", plural: "sections" },
    deleteKeys: async (sectionKeys) => {
      await StudySectionModel.deleteMany({ sectionKey: { $in: sectionKeys } });
    },
    // A card cannot exist outside a section, so a section's cards go with it, and through them their
    // reviews and the pictures nothing else shows. Deleting a deck's last section is allowed on
    // purpose: a new edition of the study material means re-creating its sections.
    children: [
      {
        entity: "studyCard",
        rule: "cascade",
        findKeys: async (sectionKeys) => {
          const cardKeys: string[] = await StudyCardModel.distinct("cardKey", { sectionKey: { $in: sectionKeys } });
          return cardKeys;
        },
      },
    ],
  },
  deckAssignment: {
    label: { singular: "assignment", plural: "assignments" },
    deleteKeys: async (assignmentKeys) => {
      await DeckAssignmentModel.deleteMany({ assignmentKey: { $in: assignmentKeys } });
    },
    // Progress belongs to the assignment, so a replaced or removed assignment takes its reviews
    // with it and a later one starts fresh. There is no stored schedule to delete: it is derived
    // from the reviews.
    children: [
      {
        entity: "reviewLog",
        rule: "cascade",
        findKeys: async (assignmentKeys) => {
          const reviewKeys: string[] = await ReviewLogModel.distinct("reviewKey", {
            assignmentKey: { $in: assignmentKeys },
          });
          return reviewKeys;
        },
      },
    ],
  },
  reviewLog: {
    label: { singular: "review", plural: "reviews" },
    deleteKeys: async (reviewKeys) => {
      await ReviewLogModel.deleteMany({ reviewKey: { $in: reviewKeys } });
    },
    // Nothing points at a review.
    children: [],
  },
  studyCard: {
    label: { singular: "card", plural: "cards" },
    deleteKeys: async (cardKeys) => {
      await StudyCardModel.deleteMany({ cardKey: { $in: cardKeys } });
    },
    // A card's reviews go with it: they mean nothing without the card. A deck delete reaches the
    // same reviews through its assignments as well, and the engine plans each key once.
    children: [
      {
        entity: "reviewLog",
        rule: "cascade",
        findKeys: async (cardKeys) => {
          const reviewKeys: string[] = await ReviewLogModel.distinct("reviewKey", { cardKey: { $in: cardKeys } });
          return reviewKeys;
        },
      },
    ],
    // A picture is shared by whichever cards show it, so it goes with a card only when no other card
    // still does. A deck delete sweeps once for all of its cards, so a picture used only inside the
    // deck goes and one that also appears on a card outside the deck stays.
    orphanSweeps: [
      {
        entity: "storedImage",
        findReferencedKeys: async (cardKeys) => {
          const imageKeys: string[] = await StudyCardModel.distinct("image.imageKey", {
            cardKey: { $in: cardKeys },
            image: { $ne: null },
          });
          return imageKeys;
        },
        findStillUsedKeys: async ({ candidateKeys, deletingKeys }) => {
          const imageKeys: string[] = await StudyCardModel.distinct("image.imageKey", {
            "image.imageKey": { $in: candidateKeys },
            cardKey: { $nin: deletingKeys },
          });
          return imageKeys;
        },
      },
    ],
  },
};

/** What deleting these records would do. The caller has already connected to the database. */
export function assessStudyDeletion({ entity, keys }: { entity: StudyDeletionEntity; keys: string[] }) {
  return assessDeletion({ registry, entity, keys });
}

/** Deletes these records and whatever cascades from them, unless something blocks it. The caller has already connected to the database. */
export function executeStudyDeletion({ entity, keys }: { entity: StudyDeletionEntity; keys: string[] }) {
  return executeDeletion({ registry, entity, keys });
}
