import { NextRequest, NextResponse } from "next/server";
import { assertCapability } from "@/app/auth/_lib/assertCapability";
import { AppError } from "@/lib/errors/AppError";
import connectToMongoDB from "@/lib/mongoose/connectToMongoDB";
import { can } from "@/permission/can";
import { parseImageKey } from "@/app/storedImage/storedImageSchema";
import { StoredImageModel } from "@/app/storedImage/StoredImageModel";

// The one route in the repo that serves data outside createRpcHandler: it answers a plain browser
// GET (`<Image src="/storedImage/api/<imageKey>">`) with the raw bytes, so the browser does the
// fetching, lazy loading and caching. It checks the capability itself. Failures are plain HTTP
// statuses, not the JSON envelope, because an <img> cannot read a body.

// A key never changes what it points at, so the browser may keep it for good. `private` keeps a
// shared cache from storing a picture that is behind a capability.
const BYTES_CACHE_CONTROL = "private, max-age=31536000, immutable";

// Never cached, so the component's retry after a session refresh really reaches the server.
function failure({ status, message }: { status: number; message: string }): NextResponse {
  return new NextResponse(message, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export async function GET(_request: NextRequest, { params }: { params: Promise<{ imageKey: string }> }) {
  try {
    // Before anything else, so a caller without access learns nothing about which keys exist.
    await assertCapability(can.storedImage.read);

    const parsed = parseImageKey((await params).imageKey);
    if (!parsed.ok) return failure({ status: 400, message: "Invalid image key" });

    await connectToMongoDB();
    // Not lean: a hydrated document hands back `data` as a Buffer, where a lean read returns the driver's Binary wrapper.
    const image = await StoredImageModel.findOne({ imageKey: parsed.imageKey }).select({ mimeType: 1, data: 1 });
    if (!image) return failure({ status: 404, message: "Image not found" });

    return new NextResponse(new Uint8Array(image.data), {
      headers: {
        "Content-Type": image.mimeType,
        "Content-Length": String(image.data.length),
        "Cache-Control": BYTES_CACHE_CONTROL,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    if (e instanceof AppError && e.isOperational) {
      const status = e.statusCode >= 400 && e.statusCode <= 599 ? e.statusCode : 400;
      return failure({ status, message: e.message });
    }
    console.error("[storedImage] GET failed", e);
    return failure({ status: 500, message: "Internal Server Error" });
  }
}
