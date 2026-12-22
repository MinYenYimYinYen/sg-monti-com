import { LOGIN_THROTTLE } from "@/app/auth/_lib/authConst";

/**
 * Milliseconds the account must still wait before another password check, 0 when it may be tried.
 * `failedCount` is the failures in a row since the last success (absent on the user means 0).
 */
export function accountWaitMs({
  failedCount,
  lastFailedAt,
  now,
}: {
  failedCount: number;
  lastFailedAt: Date | undefined;
  now: Date;
}): number {
  if (failedCount <= 0 || !lastFailedAt) return 0;

  const waitSeconds =
    failedCount >= LOGIN_THROTTLE.LOCK_AFTER_FAILURES
      ? LOGIN_THROTTLE.LOCK_MINUTES * 60
      : Math.min(2 ** (failedCount - 1), LOGIN_THROTTLE.MAX_BACKOFF_SECONDS);

  const openAt = lastFailedAt.getTime() + waitSeconds * 1000;
  return Math.max(0, openAt - now.getTime());
}

/** True when this IP has failed too often inside the window. */
export function isIpBlocked(recentFailures: number): boolean {
  return recentFailures >= LOGIN_THROTTLE.IP_MAX_FAILURES;
}

/** "Try again in 5 seconds." / "Try again in 12 minutes." */
export function tryAgainMessage(waitMs: number): string {
  const seconds = Math.ceil(waitMs / 1000);
  if (seconds < 60) return `Try again in ${seconds} second${seconds === 1 ? "" : "s"}.`;
  const minutes = Math.ceil(seconds / 60);
  return `Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`;
}
