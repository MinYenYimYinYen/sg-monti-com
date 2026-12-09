import { formatPdfByteLength } from "@/app/storedPDF/storedPdfLogic";
import type { StoredPdfDoc, StoredPdfUploadRun } from "@/app/storedPDF/StoredPdfTypes";

/** What the right panel of the PDF Source tab is for: nothing yet, a new upload, or one stored PDF. */
export type PdfSourceSelection = { kind: "none" } | { kind: "new" } | { kind: "pdf"; pdfKey: string };

/** The newest upload first. Returns a copy. */
export function sortPdfsNewestFirst(docs: readonly StoredPdfDoc[]): StoredPdfDoc[] {
  return [...docs].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** "12 pages, 1.2 MB" for a stored PDF. An unfinished upload has no size yet, so it is the pages only. */
export function describePdfSize(doc: StoredPdfDoc): string {
  const pages = doc.pageCount === 1 ? "1 page" : `${doc.pageCount} pages`;
  return doc.status === "complete" ? `${pages}, ${formatPdfByteLength(doc.byteLength)}` : pages;
}

/** The day a PDF was first uploaded, for people: "Dec 7, 2026". */
export function describeUploadDate(createdAt: string): string {
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

/**
 * Whether the upload run is about this PDF, so its progress belongs on this PDF's screen. A run has
 * no key until the file is read and planned, so before then (or when it failed before then) it is
 * matched by file name, which a resume must share with the unfinished upload anyway.
 */
export function isRunForPdf({ uploadRun, doc }: { uploadRun: StoredPdfUploadRun; doc: StoredPdfDoc }): boolean {
  if (uploadRun.status === "idle") return false;
  if (uploadRun.pdfKey !== null) return uploadRun.pdfKey === doc.pdfKey;
  return uploadRun.fileName === doc.fileName;
}

/**
 * The selection to act on. A PDF that is gone (deleted, or never loaded) is no selection, so the
 * right panel asks for one again instead of showing an empty detail.
 */
export function resolveSelection({
  selection,
  docByKey,
}: {
  selection: PdfSourceSelection;
  docByKey: ReadonlyMap<string, StoredPdfDoc>;
}): PdfSourceSelection {
  if (selection.kind === "pdf" && !docByKey.has(selection.pdfKey)) return { kind: "none" };
  return selection;
}
