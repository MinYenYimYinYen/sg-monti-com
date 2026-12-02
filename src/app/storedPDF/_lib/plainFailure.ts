import { NextResponse } from "next/server";
import { AppError } from "@/lib/errors/AppError";

// The failures of the two plain GET routes under api/[pdfKey]. An <iframe> or a fetch of PDF bytes
// cannot read a JSON envelope, so these are plain HTTP statuses. Never cached, so a retry after a
// session refresh really reaches the server.

export function plainFailure({ status, message }: { status: number; message: string }): NextResponse {
  return new NextResponse(message, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}

/** An operational error keeps its own status and message. Anything else is logged and hidden. */
export function plainFailureOf({ error, routeName }: { error: unknown; routeName: string }): NextResponse {
  if (error instanceof AppError && error.isOperational) {
    const status = error.statusCode >= 400 && error.statusCode <= 599 ? error.statusCode : 400;
    return plainFailure({ status, message: error.message });
  }
  console.error(`[storedPDF] ${routeName} failed`, error);
  return plainFailure({ status: 500, message: "Internal Server Error" });
}
