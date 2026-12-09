import { AppError } from "@/lib/errors/AppError";
import { COMMONS_RETRY_MAX_WAIT_MS, COMMONS_TIMEOUT_MS, COMMONS_USER_AGENT } from "@/app/learn/admin/claude/claudeCardsConst";

/** How long to wait before the retry: the server's `Retry-After` in seconds, held to our cap, or one second. */
export function retryWaitMs(retryAfterHeader: string | null): number {
  const seconds = Number(retryAfterHeader);
  if (retryAfterHeader === null || !Number.isFinite(seconds) || seconds < 0) return 1_000;
  return Math.min(seconds * 1_000, COMMONS_RETRY_MAX_WAIT_MS);
}

/** A rate limit or a server that is briefly unavailable, which is worth one more try. */
function isRetryable(status: number): boolean {
  return status === 429 || status === 503;
}

/**
 * One request to Wikimedia. It identifies the app (Wikimedia throttles clients that do not), gives up after
 * `COMMONS_TIMEOUT_MS`, and tries once more after a 429 or 503, waiting as long as the server asks up to
 * `COMMONS_RETRY_MAX_WAIT_MS`. It returns the response whatever its status, so the caller words its own
 * error; it throws only when the server cannot be reached at all.
 */
export async function fetchCommons({ url, followRedirects }: { url: URL | string; followRedirects: boolean }): Promise<Response> {
  async function attempt(): Promise<Response> {
    try {
      return await fetch(url, {
        redirect: followRedirects ? "follow" : "error",
        signal: AbortSignal.timeout(COMMONS_TIMEOUT_MS),
        headers: { "User-Agent": COMMONS_USER_AGENT },
      });
    } catch {
      throw new AppError({ message: "Wikimedia Commons did not answer in time.", type: "API_ERROR", statusCode: 504 });
    }
  }

  const first = await attempt();
  if (!isRetryable(first.status)) return first;
  await new Promise((resolve) => setTimeout(resolve, retryWaitMs(first.headers.get("retry-after"))));
  return attempt();
}

/** The words for a refused request. A 429 says to wait, because that is what the manager can do about it. */
export function describeCommonsStatus(status: number): string {
  return status === 429 || status === 503
    ? "Wikimedia is limiting requests right now. Wait a minute and try again."
    : `Wikimedia Commons returned ${status}.`;
}
