import { AppError } from "@/lib/errors/AppError";

// Configuration Base Values
const ACCESS_TOKEN_MINUTES = 15;
const REFRESH_TOKEN_DAYS = 7;

/** How long a loaded list of every user counts as fresh. People are added or removed rarely. */
export const USERS_LIST_STALE_MS = 15 * 60 * 1000;

/** Password-guessing limits, see "Login throttling" in auth.readme.md. */
export const LOGIN_THROTTLE = {
  /** The wait after the nth failure in a row is 2^(n-1) seconds, up to this many. */
  MAX_BACKOFF_SECONDS: 30,
  /** From this many failures in a row the account is locked, whatever the backoff says. */
  LOCK_AFTER_FAILURES: 10,
  LOCK_MINUTES: 15,
  /** Failures from one IP inside the window before that IP is refused. Generous: the shop shares one address. */
  IP_MAX_FAILURES: 30,
  IP_WINDOW_MINUTES: 15,
} as const;

export const AUTH_CONST = {
  COOKIE: {
    ACCESS_TOKEN: "sg_access_token",
    REFRESH_TOKEN: "sg_refresh_token",
  },
  EXPIRATION: {
    // JWT expects strings like "15m", "7d"
    JWT: {
      ACCESS: `${ACCESS_TOKEN_MINUTES}m`,
      REFRESH: `${REFRESH_TOKEN_DAYS}d`,
    },
    // Cookies expect Max-Age in Seconds
    COOKIE: {
      ACCESS: ACCESS_TOKEN_MINUTES * 60,
      REFRESH: REFRESH_TOKEN_DAYS * 24 * 60 * 60,
    },
  },
  SECRET: {
    get ACCESS() {
      const secret = process.env.ACCESS_SECRET;
      if (!secret) {
        throw new AppError({
          message: "Missing Environment Variable: ACCESS_SECRET",
          type: "SERVER_ERROR",
          isOperational: false,
        });
      }
      return secret;
    },
    get REFRESH() {
      const secret = process.env.REFRESH_SECRET;
      if (!secret) {
        throw new AppError({
          message: "Missing Environment Variable: REFRESH_SECRET",
          type: "SERVER_ERROR",
          isOperational: false,
        });
      }
      return secret;
    },
  },
  // All routes starting with these paths are public
  PUBLIC_PATHS: ["/auth"],
  // Reachable by everyone, signed in or not, with no auth redirects. Unlike
  // PUBLIC_PATHS, signed-in users are not bounced home. Needed for pages that
  // third parties (e.g. Intuit app review) must be able to open. /auth/logout is
  // here because it falls under the public /auth prefix, which would otherwise
  // redirect a signed-in user home before they could be signed out.
  OPEN_PATHS: ["/legal", "/auth/logout"],
} as const;
