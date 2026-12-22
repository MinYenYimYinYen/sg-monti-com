import { headers } from "next/headers";

/** Shared key when no header is present (local dev), so everyone there is one bucket. */
export const UNKNOWN_IP = "unknown";

/**
 * The caller's IP, for the per-IP login limit. Server only.
 * Vercel is the only thing in front of the app and overwrites both headers, so a caller cannot spoof
 * them. If a proxy or CDN is ever added in front of Vercel, this must change: see "Login throttling"
 * in auth.readme.md.
 */
export async function getClientIp(): Promise<string> {
  const headerStore = await headers();
  const realIp = headerStore.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwardedFirst = headerStore.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwardedFirst || UNKNOWN_IP;
}
