import { createRpcHandler } from "@/lib/api/createRpcHandler";
import { HandlerMap } from "@/lib/api/types/rpcUtils";
import { AppError } from "@/lib/errors/AppError";
import { cleanMongoArray, cleanMongoObject } from "@/lib/mongoose/cleanMongoObj";
import connectToMongoDB from "@/lib/mongoose/connectToMongoDB";
import { can } from "@/permission/can";
import { getCurrentUserSaId } from "@/app/auth/_lib/currentUserServer";
import { describeBlockers } from "@/lib/relationalDelete/relationalDelete";
import { assessStudyDeletion, executeStudyDeletion } from "@/app/studyDeletion/studyDeletionRegistry";
import { checkPdfPagesUpload } from "@/app/storedPDF/_lib/checkPdfPagesUpload";
import { findCompletionProblem } from "@/app/storedPDF/storedPdfLogic";
import { parseBeginParams, parsePdfKeyParams, parsePutPagesParams } from "@/app/storedPDF/storedPdfSchema";
import { StoredPdfModel } from "@/app/storedPDF/StoredPdfModel";
import { StoredPdfPageModel } from "@/app/storedPDF/StoredPdfPageModel";
import type { StoredPdfContract } from "@/app/storedPDF/api/StoredPdfContract";

function validationError(message: string): AppError {
  return new AppError({ message, type: "VALIDATION_ERROR", statusCode: 400 });
}

const handlers: HandlerMap<StoredPdfContract> = {
  getAll: {
    capability: can.storedPdf.read,
    handler: async () => {
      await connectToMongoDB();
      // Metadata only: the bytes are in another collection, so they can never reach a list payload.
      const docs = await StoredPdfModel.find().lean();
      return { success: true, payload: cleanMongoArray(docs) };
    },
  },

  begin: {
    capability: can.storedPdf.write,
    handler: async (rawParams) => {
      const parsed = parseBeginParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);
      const { pdfKey, fileName, pageCount } = parsed.params;

      const uploadedBySaId = await getCurrentUserSaId();
      await connectToMongoDB();

      // One atomic, insert-only step, as for pictures. `timestamps: false` keeps a repeat from
      // bumping `updatedAt`, so both timestamps are set here on insert.
      const now = new Date();
      await StoredPdfModel.updateOne(
        { pdfKey },
        {
          $setOnInsert: {
            fileName,
            pageCount,
            byteLength: 0,
            status: "uploading",
            uploadedBySaId,
            createdAt: now,
            updatedAt: now,
          },
        },
        { upsert: true, timestamps: false },
      );

      const stored = await StoredPdfModel.findOne({ pdfKey }).lean();
      if (!stored) throw validationError("The PDF could not be started. Try again.");
      if (stored.fileName !== fileName || stored.pageCount !== pageCount) {
        throw validationError("That key already belongs to a different PDF.");
      }
      return { success: true, payload: cleanMongoObject(stored) };
    },
  },

  getStoredPages: {
    capability: can.storedPdf.write,
    handler: async (rawParams) => {
      const parsed = parsePdfKeyParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);
      const { pdfKey } = parsed.params;

      await connectToMongoDB();
      const doc = await StoredPdfModel.findOne({ pdfKey }).lean();
      if (!doc) throw validationError("This PDF upload was not started.");

      const pages = await StoredPdfPageModel.find({ pdfKey }).select({ pageNumber: 1 }).lean();
      const pageNumbers = pages.map((page) => page.pageNumber).sort((a, b) => a - b);
      return { success: true, payload: pageNumbers };
    },
  },

  putPages: {
    capability: can.storedPdf.write,
    handler: async (rawParams) => {
      const parsed = parsePutPagesParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);
      const { pdfKey, pages } = parsed.params;

      await connectToMongoDB();
      const doc = await StoredPdfModel.findOne({ pdfKey }).lean();
      if (!doc) throw validationError("This PDF upload was not started.");
      if (doc.status === "complete") throw validationError("This PDF is already complete.");

      const checked = checkPdfPagesUpload({ pages, pageCount: doc.pageCount });
      if (!checked.ok) throw validationError(checked.message);

      // Each page is insert-only. A page that is already stored is left as it is: a key identifies
      // one file, so the same page number always holds the same bytes.
      const now = new Date();
      await Promise.all(
        checked.pages.map(({ pageNumber, bytes }) =>
          StoredPdfPageModel.updateOne(
            { pdfKey, pageNumber },
            { $setOnInsert: { byteLength: bytes.length, data: bytes, createdAt: now, updatedAt: now } },
            { upsert: true, timestamps: false },
          ),
        ),
      );
      return { success: true, payload: checked.pages.map((page) => page.pageNumber) };
    },
  },

  complete: {
    capability: can.storedPdf.write,
    handler: async (rawParams) => {
      const parsed = parsePdfKeyParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);
      const { pdfKey } = parsed.params;

      await connectToMongoDB();
      const doc = await StoredPdfModel.findOne({ pdfKey }).lean();
      if (!doc) throw validationError("This PDF upload was not started.");
      if (doc.status === "complete") return { success: true, payload: cleanMongoObject(doc) };

      const pages = await StoredPdfPageModel.find({ pdfKey }).select({ pageNumber: 1, byteLength: 1 }).lean();
      const problem = findCompletionProblem({
        pageCount: doc.pageCount,
        storedPageNumbers: pages.map((page) => page.pageNumber),
      });
      if (problem !== null) throw validationError(problem);

      const byteLength = pages.reduce((total, page) => total + page.byteLength, 0);
      const completed = await StoredPdfModel.findOneAndUpdate(
        { pdfKey },
        { $set: { status: "complete", byteLength } },
        { new: true },
      ).lean();
      if (!completed) throw validationError("The PDF could not be completed. Try again.");
      return { success: true, payload: cleanMongoObject(completed) };
    },
  },

  assessRemove: {
    capability: can.storedPdf.delete,
    handler: async (rawParams) => {
      const parsed = parsePdfKeyParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);

      await connectToMongoDB();
      const assessment = await assessStudyDeletion({ entity: "storedPdf", keys: [parsed.params.pdfKey] });
      return { success: true, payload: assessment };
    },
  },

  remove: {
    capability: can.storedPdf.delete,
    handler: async (rawParams) => {
      const parsed = parsePdfKeyParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);

      await connectToMongoDB();
      const result = await executeStudyDeletion({ entity: "storedPdf", keys: [parsed.params.pdfKey] });
      if (!result.ok) throw validationError(describeBlockers(result.assessment));
      return { success: true, payload: { removed: result.removed } };
    },
  },
};

export const POST = createRpcHandler(handlers);

