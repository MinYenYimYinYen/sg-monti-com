import { z } from "zod";
import {
  PDF_MAX_PAGE_BYTES,
  PDF_MAX_PAGE_PARTS,
  PDF_MAX_PAGES,
  PDF_MAX_PAGES_PER_REQUEST,
  PDF_PART_BYTES,
} from "@/app/storedPDF/storedPdfConst";
import { maxBase64Length } from "@/app/storedPDF/storedPdfLogic";
import type {
  BeginStoredPdfParams,
  CommitStoredPdfPageParams,
  PutStoredPdfPagePartParams,
  PutStoredPdfPagesParams,
} from "@/app/storedPDF/StoredPdfTypes";

// The route trusts nothing in the body. Each page's base64 text is capped here, before it is decoded.

export type Parsed<Params> = { ok: true; params: Params } | { ok: false; message: string };

function parseWith<Params>({ schema, raw }: { schema: z.ZodType<Params>; raw: unknown }): Parsed<Params> {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: `Invalid request. ${z.prettifyError(parsed.error)}` };
  return { ok: true, params: parsed.data };
}

const beginParamsSchema = z.object({
  pdfKey: z.uuid(),
  fileName: z.string().trim().min(1).max(255),
  pageCount: z.number().int().min(1).max(PDF_MAX_PAGES),
});

const putPagesParamsSchema = z.object({
  pdfKey: z.uuid(),
  pages: z
    .array(
      z.object({
        pageNumber: z.number().int().min(1).max(PDF_MAX_PAGES),
        // One request's size, not the page limit: a bigger page goes up in parts, so a body larger than
        // the platform accepts is refused here, before it is decoded.
        dataBase64: z.string().min(1).max(maxBase64Length(PDF_PART_BYTES)),
      }),
    )
    .min(1)
    .max(PDF_MAX_PAGES_PER_REQUEST),
});

const putPagePartParamsSchema = z.object({
  pdfKey: z.uuid(),
  pageNumber: z.number().int().min(1).max(PDF_MAX_PAGES),
  partNumber: z.number().int().min(1).max(PDF_MAX_PAGE_PARTS),
  dataBase64: z.string().min(1).max(maxBase64Length(PDF_PART_BYTES)),
});

const commitPageParamsSchema = z.object({
  pdfKey: z.uuid(),
  pageNumber: z.number().int().min(1).max(PDF_MAX_PAGES),
  partCount: z.number().int().min(1).max(PDF_MAX_PAGE_PARTS),
  byteLength: z.number().int().min(1).max(PDF_MAX_PAGE_BYTES),
});

const pdfKeyParamsSchema = z.object({ pdfKey: z.uuid() });

export function parseBeginParams(raw: unknown): Parsed<BeginStoredPdfParams> {
  return parseWith({ schema: beginParamsSchema, raw });
}

export function parsePutPagesParams(raw: unknown): Parsed<PutStoredPdfPagesParams> {
  return parseWith({ schema: putPagesParamsSchema, raw });
}

export function parsePutPagePartParams(raw: unknown): Parsed<PutStoredPdfPagePartParams> {
  return parseWith({ schema: putPagePartParamsSchema, raw });
}

export function parseCommitPageParams(raw: unknown): Parsed<CommitStoredPdfPageParams> {
  return parseWith({ schema: commitPageParamsSchema, raw });
}

export function parsePdfKeyParams(raw: unknown): Parsed<{ pdfKey: string }> {
  return parseWith({ schema: pdfKeyParamsSchema, raw });
}

// The query of a range read, `?from=6&to=26`. A query value is always text, so it is coerced, and
// the checks that need the PDF's page count are done where the PDF is loaded (findRangeProblem).
const rangeReadSchema = z.object({
  pdfKey: z.uuid(),
  firstPage: z.coerce.number().int().min(1).max(PDF_MAX_PAGES),
  lastPage: z.coerce.number().int().min(1).max(PDF_MAX_PAGES),
});

const pageReadSchema = z.object({
  pdfKey: z.uuid(),
  pageNumber: z.coerce.number().int().min(1).max(PDF_MAX_PAGES),
});

export type ParsedPageRead = { ok: true; pdfKey: string; pageNumber: number } | { ok: false };

/** The path of a single page read, `/storedPDF/api/<pdfKey>/<pageNumber>`. */
export function parsePageRead({ pdfKey, pageNumber }: { pdfKey: unknown; pageNumber: unknown }): ParsedPageRead {
  const parsed = pageReadSchema.safeParse({ pdfKey, pageNumber });
  return parsed.success ? { ok: true, pdfKey: parsed.data.pdfKey, pageNumber: parsed.data.pageNumber } : { ok: false };
}

export type RangeReadParams = z.infer<typeof rangeReadSchema>;

export type ParsedRangeRead = { ok: true; params: RangeReadParams } | { ok: false };

export function parseRangeRead({
  pdfKey,
  from,
  to,
}: {
  pdfKey: unknown;
  from: unknown;
  to: unknown;
}): ParsedRangeRead {
  const parsed = rangeReadSchema.safeParse({ pdfKey, firstPage: from, lastPage: to });
  return parsed.success ? { ok: true, params: parsed.data } : { ok: false };
}
