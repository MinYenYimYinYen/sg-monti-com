import { assessDeletion, executeDeletion } from "@/lib/relationalDelete/relationalDelete";
import type { DeletionRegistry } from "@/lib/relationalDelete/relationalDeleteTypes";
import { StoredImageModel } from "@/app/storedImage/StoredImageModel";

// Server only. The one place that knows how every study record relates to the others when
// something is deleted. It sits above the study modules because it has to import all of their
// models, and a child module never imports its parent. The rules and the reasoning are in
// src/lib/relationalDelete/relationalDelete.readme.md, and the planned outcomes are in
// src/app/agTest/planning/01_dataRequirements.md ("Deletion").
//
// Add each module here when it is built: its entity, then a `children` entry on whatever it points
// at. A new module is not finished until its delete rules are in this file.

export type StudyDeletionEntity = "storedImage";

const registry: DeletionRegistry<StudyDeletionEntity> = {
  storedImage: {
    label: { singular: "picture", plural: "pictures" },
    deleteKeys: async (imageKeys) => {
      await StoredImageModel.deleteMany({ imageKey: { $in: imageKeys } });
    },
    // Cards will point at a picture, and a picture in use is blocked (`rule: "block"`). That entry
    // is added with the `studyCards` module, which does not exist yet.
    children: [],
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
