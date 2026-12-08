import { api } from "@/lib/api/api";
import type { DataResponse } from "@/lib/api/types/responses";
import type { OpMap } from "@/lib/api/types/rpcUtils";
import { AppError } from "@/lib/errors/AppError";
import type { StoredPdfContract } from "@/app/storedPDF/api/StoredPdfContract";
import type {
  BeginStoredPdfParams,
  CommitStoredPdfPageParams,
  PutStoredPdfPagePartParams,
  PutStoredPdfPagesParams,
  StoredPdfDoc,
} from "@/app/storedPDF/StoredPdfTypes";

// The upload ops, called without `createStandardThunk`: that factory would put a request's pages,
// about 4 MB of base64, in the action's `meta.arg`, where devtools and the dedup hash would hold
// them. The upload loop in storedPdfUploadThunk.ts calls these, and Redux sees progress only.

const API_PATH = "/storedPDF/api";

/**
 * One request to the route. `api()` returns an operational failure as data, so it is turned into a
 * thrown AppError here: the upload loop treats a thrown error as the end of the run.
 */
async function callStoredPdfApi<TPayload>(body: OpMap<StoredPdfContract>): Promise<TPayload> {
  const response = await api<DataResponse<TPayload>>(API_PATH, { method: "POST", body });
  if (!response.success) {
    throw new AppError({ message: response.message, type: "API_ERROR", statusCode: response.code ?? 500 });
  }
  return response.payload;
}

export function beginStoredPdf(params: BeginStoredPdfParams): Promise<StoredPdfDoc> {
  return callStoredPdfApi<StoredPdfDoc>({ op: "begin", ...params });
}

export function getStoredPdfPageNumbers(pdfKey: string): Promise<number[]> {
  return callStoredPdfApi<number[]>({ op: "getStoredPages", pdfKey });
}

export function putStoredPdfPages(params: PutStoredPdfPagesParams): Promise<number[]> {
  return callStoredPdfApi<number[]>({ op: "putPages", ...params });
}

export function putStoredPdfPagePart(params: PutStoredPdfPagePartParams): Promise<number> {
  return callStoredPdfApi<number>({ op: "putPagePart", ...params });
}

export function commitStoredPdfPage(params: CommitStoredPdfPageParams): Promise<number> {
  return callStoredPdfApi<number>({ op: "commitPage", ...params });
}

export function completeStoredPdf(pdfKey: string): Promise<StoredPdfDoc> {
  return callStoredPdfApi<StoredPdfDoc>({ op: "complete", pdfKey });
}
