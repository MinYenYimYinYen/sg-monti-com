import { NextRequest, NextResponse } from "next/server";
import { assertCapability } from "@/app/auth/_lib/assertCapability";
import connectToMongoDB from "@/lib/mongoose/connectToMongoDB";
import { can } from "@/permission/can";
import { loadPageParts } from "@/app/storedPDF/_lib/loadPageParts";
import { plainFailure, plainFailureOf } from "@/app/storedPDF/_lib/plainFailure";
import { parsePageRead } from "@/app/storedPDF/storedPdfSchema";
import { StoredPdfModel } from "@/app/storedPDF/StoredPdfModel";
import { StoredPdfPageModel } from "@/app/storedPDF/StoredPdfPageModel";

// One stored page, as the PDF of its own that it is. This is what the viewer fetches: each page is
// drawn on its own, so nothing is joined. A page that fits one request is sent as it is stored. A bigger
// one (up to PDF_MAX_PAGE_BYTES) is stored in parts and streamed, because a fixed-size response over the
// platform's 4.5 MB body limit is refused and a streamed one is not. The browser's `fetch` calls it, and
// the bytes go into the page cache (pageCache/), never into Redux. It checks the capability itself.
// A joined range, for download or an AI tool, is the route one level up.

// A key names one file whose pages never change, so a page of it never changes either. `private`
// keeps a shared cache from storing a document that is behind a capability.
const PAGE_CACHE_CONTROL = "private, max-age=31536000, immutable";

function toStream(parts: Buffer[]): ReadableStream<Uint8Array> {
  let nextPart = 0;
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      if (nextPart >= parts.length) {
        controller.close();
        return;
      }
      controller.enqueue(new Uint8Array(parts[nextPart]));
      nextPart += 1;
    },
  });
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ pdfKey: string; pageNumber: string }> },
) {
  const startedAt = performance.now();
  try {
    // Before anything else, so a caller without access learns nothing about which keys exist.
    await assertCapability(can.storedPdf.read);
    const authMs = performance.now() - startedAt;

    const { pdfKey, pageNumber: rawPageNumber } = await params;
    const parsed = parsePageRead({ pdfKey, pageNumber: rawPageNumber });
    if (!parsed.ok) return plainFailure({ status: 400, message: "Invalid PDF request" });

    await connectToMongoDB();
    const connectedAt = performance.now();

    const doc = await StoredPdfModel.findOne({ pdfKey: parsed.pdfKey }).select({ status: 1, pageCount: 1 }).lean();
    if (!doc) return plainFailure({ status: 404, message: "PDF not found" });
    if (doc.status !== "complete") return plainFailure({ status: 409, message: "This PDF is not fully uploaded" });
    if (parsed.pageNumber > doc.pageCount) {
      return plainFailure({ status: 404, message: `This PDF has ${doc.pageCount} pages` });
    }

    // Not lean: a hydrated document hands back `data` as a Buffer, where a lean read returns the driver's Binary wrapper.
    const page = await StoredPdfPageModel.findOne({ pdfKey: parsed.pdfKey, pageNumber: parsed.pageNumber }).select({
      byteLength: 1,
      partCount: 1,
      data: 1,
    });
    if (!page) return plainFailure({ status: 404, message: "Page not found" });

    // A page too big for one document is read from its parts. It is checked before any byte is sent, so a
    // lost part is a 409 with a reason and never a file that stops short.
    let parts: Buffer[] | null = null;
    if (page.partCount > 0) {
      const loadedParts = await loadPageParts({ pdfKey: parsed.pdfKey, pages: [page] });
      if (!loadedParts.ok) return plainFailure({ status: 409, message: loadedParts.message });
      parts = loadedParts.partsByPageNumber.get(page.pageNumber) ?? null;
    }
    const readAt = performance.now();

    const headers = {
      "Content-Type": "application/pdf",
      "Cache-Control": PAGE_CACHE_CONTROL,
      "X-Content-Type-Options": "nosniff",
      // Shows in the browser's Timing tab, so a slow page can be traced to the step that was slow.
      "Server-Timing": [
        `auth;dur=${authMs.toFixed(0)}`,
        `connect;dur=${(connectedAt - startedAt - authMs).toFixed(0)}`,
        `read;dur=${(readAt - connectedAt).toFixed(0)}`,
      ].join(", "),
    };

    if (parts !== null) {
      // Streamed, with no Content-Length: a fixed-size response is limited to 4.5 MB by the platform and a
      // streamed one is not, and this page is bigger than a request is allowed to be.
      return new NextResponse(toStream(parts), { headers });
    }
    if (page.data === undefined) return plainFailure({ status: 404, message: "Page not found" });
    return new NextResponse(new Uint8Array(page.data), {
      headers: { ...headers, "Content-Length": String(page.data.length) },
    });
  } catch (e) {
    return plainFailureOf({ error: e, routeName: "page GET" });
  }
}
