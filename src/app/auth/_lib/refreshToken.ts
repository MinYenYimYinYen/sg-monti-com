import type { cookies } from "next/headers";
import { AUTH_CONST } from "@/app/auth/_lib/authConst";
import { TokenPayload } from "@/app/auth/_types/authTypes";
import { buildTokenPayload, signAccessToken, signRefreshToken } from "@/app/auth/_lib/tokenUtils";

// Server only. Shared by proxy.ts and the auth `refresh` op, so both renew a session the same way.

/**
 * Signs a new access token and a new refresh token from a verified refresh payload. Re-issuing the
 * refresh token makes the session sliding: it lasts the refresh window from the last renewal, not
 * from login. There is no database check here by decision (HR revokes terminated staff).
 */
export function issueRenewedTokens(payload: TokenPayload): { accessToken: string; refreshToken: string } {
  const claims = buildTokenPayload(payload);
  return { accessToken: signAccessToken(claims), refreshToken: signRefreshToken(claims) };
}

function baseCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path: "/",
  };
}

export function accessCookieOptions() {
  return { ...baseCookieOptions(), maxAge: AUTH_CONST.EXPIRATION.COOKIE.ACCESS };
}

export function refreshCookieOptions() {
  return { ...baseCookieOptions(), maxAge: AUTH_CONST.EXPIRATION.COOKIE.REFRESH };
}

/** Sets both session cookies from a route handler. proxy.ts sets them on its response instead. */
export function setSessionCookies(
  cookieStore: Awaited<ReturnType<typeof cookies>>,
  { accessToken, refreshToken }: { accessToken: string; refreshToken: string },
) {
  cookieStore.set(AUTH_CONST.COOKIE.ACCESS_TOKEN, accessToken, accessCookieOptions());
  cookieStore.set(AUTH_CONST.COOKIE.REFRESH_TOKEN, refreshToken, refreshCookieOptions());
}
