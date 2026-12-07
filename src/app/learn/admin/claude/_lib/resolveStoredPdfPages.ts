import type { PageRun } from "@/app/anthropic/anthropicDocuments";
import type { DocumentBlock } from "@/app/anthropic/AnthropicTypes";
import { readPdfPages } from "@/app/storedPDF/_lib/readPdfPages";
import { AppError } from "@/lib/errors/AppError";

/**
 * Server only. Reads the stored pages of a PDF and turns each into its own document, titled with the
 * file name and its real PDF page number so Claude can cite exact pages. Pages are never joined. This
 * is the resolver `expandPageReferences` is given, which keeps the anthropic module free of `storedPDF`.
 * It does not check a capability: the route does, before it expands anything.
 */
export async function resolveStoredPdfPages({ pdfKey, firstPage, lastPage }: PageRun): Promise<DocumentBlock[]> {
  const read = await readPdfPages({ pdfKey, firstPage, lastPage });
  if (!read.ok) {
    throw new AppError({ message: read.message, type: "VALIDATION_ERROR", statusCode: read.status });
  }
  return read.pages.map((page): DocumentBlock => ({
    type: "document",
    source: { type: "base64", media_type: "application/pdf", data: page.data.toString("base64") },
    title: `${read.fileName}, PDF page ${page.pageNumber}`,
  }));
}
