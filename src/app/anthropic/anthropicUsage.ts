import type { TokenUsage } from "@/app/anthropic/AnthropicTypes";

/**
 * Every token of the prompt, cached or not. With caching the API's `inputTokens` is only what came
 * after the last cache breakpoint, so the size of the prompt, its price step and the context left for
 * the next prompt must all be read from this and never from `inputTokens` alone.
 */
export function totalInputTokens(usage: TokenUsage): number {
  return usage.inputTokens + (usage.cacheReadTokens ?? 0) + totalCacheWriteTokens(usage);
}

export function totalCacheWriteTokens(usage: TokenUsage): number {
  return (usage.cacheWrite5mTokens ?? 0) + (usage.cacheWrite1hTokens ?? 0);
}

/** One call's tokens on a line for a server log. The cache figures show only when caching was on. */
export function describeUsage(usage: TokenUsage): string {
  const cache =
    usage.cacheReadTokens === undefined
      ? ""
      : `, cache ${usage.cacheReadTokens} read ${totalCacheWriteTokens(usage)} written`;
  return `${usage.inputTokens} in${cache}, ${usage.outputTokens} out`;
}
