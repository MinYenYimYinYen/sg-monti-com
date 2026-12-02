import { assessDeletion, executeDeletion } from "@/lib/relationalDelete/relationalDelete";
import type { DeletionRegistry } from "@/lib/relationalDelete/relationalDeleteTypes";
import { StoredImageModel } from "@/app/storedImage/StoredImageModel";
import { StoredPdfModel } from "@/app/storedPDF/StoredPdfModel";
import { StoredPdfPageModel } from "@/app/storedPDF/StoredPdfPageModel";
import { StudyDeckModel } from "@/app/studyDecks/StudyDeckModel";
import { StudyCardModel } from "@/app/studyDecks/studyCards/StudyCardModel";

// Server only. The one place that knows how every study record relates to the others when
// something is deleted. It sits above the study modules because it has to import all of their
// models, and a child module never imports its parent. The rules and the reasoning are in
// src/lib/relationalDelete/relationalDelete.readme.md, and the planned outcomes are in
// src/app/agTest/planning/01_dataRequirements.md ("Deletion").
//
// Add each module here when it is built: its entity, then a `children` entry on whatever it points
// at. A new module is not finished until its delete rules are in this file.

export type StudyDeletionEntity = "storedImage" | "storedPdf" | "studyDeck" | "studyCard";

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
    // The pages are part of the PDF, not a separate entity, so they go with it here. The PDF is
    // marked `uploading` first: if the page delete fails part way, a PDF that still lists as
    // `complete` would be missing pages. This way it shows as unfinished, and the delete can be run again.
    deleteKeys: async (pdfKeys) => {
      await StoredPdfModel.updateMany({ pdfKey: { $in: pdfKeys } }, { $set: { status: "uploading", byteLength: 0 } });
      await StoredPdfPageModel.deleteMany({ pdfKey: { $in: pdfKeys } });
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
    // Cards and assignments point at a deck and are deleted with it (`rule: "cascade"`). The
    // assignments entry is added with the `deckAssignments` module, which does not exist yet.
    children: [
      {
        entity: "studyCard",
        rule: "cascade",
        findKeys: async (deckKeys) => {
          const cardKeys: string[] = await StudyCardModel.distinct("cardKey", { deckKey: { $in: deckKeys } });
          return cardKeys;
        },
      },
    ],
  },
  studyCard: {
    label: { singular: "card", plural: "cards" },
    deleteKeys: async (cardKeys) => {
      await StudyCardModel.deleteMany({ cardKey: { $in: cardKeys } });
    },
    // The schedules and review logs that point at a card are added with `cardSchedules` and
    // `reviewLogs`, as cascades, which do not exist yet.
    children: [],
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
