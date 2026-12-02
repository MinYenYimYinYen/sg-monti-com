import { defineGroup } from "@/permission/defineGroup";

// Documents kept as bytes in the database, the pictures and the PDFs. They are used by the agTest
// study system (src/app/agTest/planning) but know nothing about it, so they are not in a study group.
export const storedDocumentsGroup = defineGroup({
  key: "storedDocuments",
  name: "Stored documents",
  description: "Pictures and PDFs that are stored in the database",
  resources: {
    // `read` lists the pictures' metadata and fetches the bytes from /storedImage/api/<imageKey>.
    // There are no per-image checks: a student gets `read` through a permission bundle, and the
    // deck and card ops decide which pictures a student is shown. `write` uploads a picture.
    // `delete` removes one. A picture that a card uses cannot be deleted, so it is safe to hold.
    storedImage: { name: "Stored images", verbs: ["read", "write", "delete"] },
    // `read` lists the PDFs' metadata, including unfinished uploads. `write` uploads or resumes one,
    // and `delete` removes one with all of its pages. As with pictures, there are no per-PDF checks.
    storedPdf: { name: "Stored PDFs", verbs: ["read", "write", "delete"] },
  },
});
