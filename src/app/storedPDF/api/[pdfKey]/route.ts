import { NextRequest, NextResponse } from "next/server";
import { assertCapability } from "@/app/auth/_lib/assertCapability";
import { can } from "@/permission/can";
import { plainFailure, plainFailureOf } from "@/app/storedPDF/_lib/plainFailure";
import { readPdfPageRange } from "@/app/storedPDF/_lib/readPdfPageRange";
import { parseRangeRead } from "@/app/storedPDF/storedPdfSchema";

// A range of pages joined into one PDF: `/storedPDF/api/<pdfKey>?from=6&to=26`. No screen uses it
// today, because the viewer draws one page at a time from the per-page route
// ([pageNumber]/route.ts). It is kept for download, where one file is needed, and as the plain-HTTP
// twin of `readPdfPageRange`, which an AI tool calls on the server. Serving data outside
// createRpcHandler began with the picture route (storedImage/api/[imageKey]/route.ts). It checks the
// capability itself, and failures are plain HTTP statuses, not the JSON envelope.

// Next reads this at build time, so it must be a literal. Joining a long range takes a while, and
// the platform counts the time spent sending the response against it.
export const maxDuration = 60;

// A key names one file whose pages never change, so a range of it never changes either. `private`
// keeps a shared cache from storing a document that is behind a capability.
const RANGE_CACHE_CONTROL = "private, max-age=31536000, immutable";

// The response is sent in slices rather than as one body. The platform's 4.5 MB limit on a response
// body does not apply to a streamed one, and a joined range can be larger than that.
const STREAM_SLICE_BYTES = 64 * 1024;

function toStream(bytes: Uint8Array): ReadableStream<Uint8Array> {
  let offset = 0;
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      if (offset >= bytes.length) {
        controller.close();
        return;
      }
      controller.enqueue(bytes.subarray(offset, offset + STREAM_SLICE_BYTES));
      offset += STREAM_SLICE_BYTES;
    },
  });
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ pdfKey: string }> }) {
  const startedAt = performance.now();
  try {
    // Before anything else, so a caller without access learns nothing about which keys exist.
    await assertCapability(can.storedPdf.read);
    const authMs = performance.now() - startedAt;

    const { searchParams } = request.nextUrl;
    const parsed = parseRangeRead({
      pdfKey: (await params).pdfKey,
      from: searchParams.get("from"),
      to: searchParams.get("to"),
    });
    if (!parsed.ok) return plainFailure({ status: 400, message: "Invalid PDF request" });

    // The read and the join are one step here: `readPdfPageRange` does both. Time spent in the join
    // alone is what to look at when tuning pdf-lib (see 90_cleanupPhase.md), so the cost is shown as
    // one figure for now and can be split by timing inside that function.
    const readStartedAt = performance.now();
    const read = await readPdfPageRange(parsed.params);
    if (!read.ok) return plainFailure({ status: read.status, message: read.message });
    const readAndJoinMs = performance.now() - readStartedAt;

    // No Content-Length on purpose: it would make this a fixed-size response, which the platform
    // limits to 4.5 MB.
    return new NextResponse(toStream(read.bytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": "inline",
        "Cache-Control": RANGE_CACHE_CONTROL,
        "X-Content-Type-Options": "nosniff",
        // Shows in the browser's Timing tab, as on the per-page route.
        "Server-Timing": `auth;dur=${authMs.toFixed(0)}, read-and-join;dur=${readAndJoinMs.toFixed(0)}`,
      },
    });
  } catch (e) {
    return plainFailureOf({ error: e, routeName: "range GET" });
  }
}
