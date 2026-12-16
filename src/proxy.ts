import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify, JWTPayload } from "jose";
import { AUTH_CONST } from "@/app/auth/_lib/authConst";
import { TokenPayload } from "@/app/auth/_types/authTypes";
import {
  accessCookieOptions,
  issueRenewedTokens,
  refreshCookieOptions,
} from "@/app/auth/_lib/refreshToken";

// -----------------------------------------------------------------------------
// Configuration & Helpers
// -----------------------------------------------------------------------------

const ACCESS_SECRET = process.env.ACCESS_SECRET;
const REFRESH_SECRET = process.env.REFRESH_SECRET;
const ENCODED_ACCESS_SECRET = new TextEncoder().encode(ACCESS_SECRET);
const ENCODED_REFRESH_SECRET = new TextEncoder().encode(REFRESH_SECRET);

interface CustomJwtPayload extends JWTPayload, TokenPayload {}

function isCurrentPayload(payload: JWTPayload): boolean {
  return !!payload.userName && typeof payload.hasCapabilities === "boolean";
}

async function verifyAccessToken(
  token: string | undefined,
): Promise<CustomJwtPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, ENCODED_ACCESS_SECRET);
    // Tokens without userName or hasCapabilities are out of date: treat as signed out (forces re-login).
    return isCurrentPayload(payload) ? (payload as CustomJwtPayload) : null;
  } catch {
    return null;
  }
}

async function verifyRefreshToken(
  token: string | undefined,
): Promise<CustomJwtPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, ENCODED_REFRESH_SECRET);
    // Tokens without userName or hasCapabilities are out of date: treat as signed out (forces re-login).
    return isCurrentPayload(payload) ? (payload as CustomJwtPayload) : null;
  } catch {
    return null;
  }
}

async function tryRefreshToken(
  request: NextRequest,
): Promise<{ user: CustomJwtPayload; newTokens: RenewedTokens } | null> {
  const refreshToken = request.cookies.get(AUTH_CONST.COOKIE.REFRESH_TOKEN)?.value;
  const refreshPayload = await verifyRefreshToken(refreshToken);

  if (!refreshPayload) return null;

  // Sliding session: a new refresh token goes out with the new access token.
  return { user: refreshPayload, newTokens: issueRenewedTokens(refreshPayload) };
}

type RenewedTokens = ReturnType<typeof issueRenewedTokens>;

function nextWithHeaders(
  request: NextRequest,
  user: CustomJwtPayload | null,
  newTokens?: RenewedTokens,
) {
  const requestHeaders = new Headers(request.headers);
  if (user) {
    if (user.saId) requestHeaders.set("x-user-id", user.saId);
  }

  const response = NextResponse.next({ request: { headers: requestHeaders } });

  // If we refreshed the session, set both new cookies
  if (newTokens) {
    response.cookies.set(AUTH_CONST.COOKIE.ACCESS_TOKEN, newTokens.accessToken, accessCookieOptions());
    response.cookies.set(AUTH_CONST.COOKIE.REFRESH_TOKEN, newTokens.refreshToken, refreshCookieOptions());
  }

  return response;
}

// -----------------------------------------------------------------------------
// Main Proxy Logic
// -----------------------------------------------------------------------------

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. GATHER CONTEXT
  const token = request.cookies.get(AUTH_CONST.COOKIE.ACCESS_TOKEN)?.value;
  let user = await verifyAccessToken(token);
  let newTokens: RenewedTokens | undefined;

  // If access token is invalid/expired, try to refresh using the refresh token
  if (!user) {
    const refreshResult = await tryRefreshToken(request);
    if (refreshResult) {
      user = refreshResult.user;
      newTokens = refreshResult.newTokens;
    }
  }

  const isPublic = Array.from(AUTH_CONST.PUBLIC_PATHS).some((path) =>
    pathname.startsWith(path),
  );
  // Match ALL Next.js API routes (*/api or /api/*), not just /auth/api
  const isApi = pathname.includes("/api");
  const isStatic = pathname.startsWith("/_next") || pathname === "/favicon.ico";
  const isOpen = AUTH_CONST.OPEN_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
  const isAppliedPage = pathname === "/auth/applied";
  const isChangePasswordPage = pathname === "/auth/changePassword";

  const isAuthenticated = !!user;
  // A user nobody has given access yet. The claim is fixed when the token is issued, so this is a
  // UX gate only: the server decides every op from the database.
  const isAppliedUser = user?.hasCapabilities === false;
  const mustChangePassword = user?.mustChangePassword;

  // 2. LOGIC GATES (Order Matters!)

  // GATE A: Infrastructure (Always Allow)
  if (isApi || isStatic || isOpen) {
    return nextWithHeaders(request, user, newTokens);
  }

  // GATE B: The "Applied" Sandbox
  // If user is "applied", they are confined to the applied page.
  if (isAppliedUser) {
    if (isAppliedPage) return nextWithHeaders(request, user, newTokens);
    return NextResponse.redirect(new URL("/auth/applied", request.url));
  }

  // GATE B.1: Force Password Change
  // If user must change password, they are confined to the change-password page.
  if (mustChangePassword) {
    if (isChangePasswordPage)
      return nextWithHeaders(request, user, newTokens);
    return NextResponse.redirect(new URL("/auth/changePassword", request.url));
  }

  // GATE C: Protect the "Applied" Page
  // If user is NOT "applied" (Active or Guest), they cannot see this page.
  if (isAppliedPage) {
    const dest = isAuthenticated ? "/" : "/auth/login";
    return NextResponse.redirect(new URL(dest, request.url));
  }

  // GATE C.1: Protect the "Change Password" Page
  // If user does NOT need to change password, they shouldn't be here (unless we allow voluntary changes later)
  // For now, let's redirect them home if they try to access it manually but don't need to.
  if (isChangePasswordPage && !mustChangePassword) {
    const dest = isAuthenticated ? "/" : "/auth/login";
    return NextResponse.redirect(new URL(dest, request.url));
  }

  // GATE D: Standard Auth Protection
  // Guest trying to access a protected route -> Login
  if (!isAuthenticated && !isPublic) {
    const loginUrl = new URL("/auth/login", request.url);
    loginUrl.searchParams.set("from", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // GATE E: Already Logged In
  // Active user trying to access a public route (Login/Register) -> Home (or original destination)
  if (isAuthenticated && isPublic) {
    const from = request.nextUrl.searchParams.get("from") || "/";
    return NextResponse.redirect(new URL(from, request.url));
  }

  // GATE F: Default Pass-through
  return nextWithHeaders(request, user, newTokens);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
