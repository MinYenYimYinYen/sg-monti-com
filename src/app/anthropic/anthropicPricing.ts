import type { AnthropicModelId } from "@/app/anthropic/anthropicConst";
import type { TokenUsage } from "@/app/anthropic/AnthropicTypes";
import { totalInputTokens } from "@/app/anthropic/anthropicUsage";

/**
 * Read from Anthropic's pricing page on this date. Prices change, so the cost the page shows is an
 * estimate: compare it with the Claude Console usage report before relying on it.
 */
export const PRICES_READ_ON = "2026-12-05";

/**
 * The three cache prices are listed per model, not derived, because they are not one multiple of the
 * input price everywhere: a read is 0.05 times input on Sonnet 5.5 and Opus 5.5 and 0.1 times on
 * Haiku 5.5. A write is 1.25 times input for 5 minutes and 2 times for 1 hour.
 */
type PriceRate = {
  inputPerMTok: number;
  outputPerMTok: number;
  cacheWrite5mPerMTok: number;
  cacheWrite1hPerMTok: number;
  cacheReadPerMTok: number;
};

type ModelPrice = {
  standard: PriceRate;
  /**
   * Haiku 5.5 charges a higher rate for a request whose prompt is over 100,000 tokens. The prompt
   * counts cache reads and writes too, and each request is priced on its own.
   */
  longPrompt?: { aboveInputTokens: number; rate: PriceRate };
};

const MODEL_PRICES: Record<AnthropicModelId, ModelPrice> = {
  "claude-haiku-5-5": {
    standard: {
      inputPerMTok: 0.1,
      outputPerMTok: 0.5,
      cacheWrite5mPerMTok: 0.125,
      cacheWrite1hPerMTok: 0.2,
      cacheReadPerMTok: 0.01,
    },
    longPrompt: {
      aboveInputTokens: 100_000,
      rate: {
        inputPerMTok: 0.5,
        outputPerMTok: 2.5,
        cacheWrite5mPerMTok: 0.625,
        cacheWrite1hPerMTok: 1,
        cacheReadPerMTok: 0.05,
      },
    },
  },
  "claude-sonnet-5-5": {
    standard: {
      inputPerMTok: 2,
      outputPerMTok: 10,
      cacheWrite5mPerMTok: 2.5,
      cacheWrite1hPerMTok: 4,
      cacheReadPerMTok: 0.1,
    },
  },
  "claude-opus-5-5": {
    standard: {
      inputPerMTok: 4,
      outputPerMTok: 20,
      cacheWrite5mPerMTok: 5,
      cacheWrite1hPerMTok: 8,
      cacheReadPerMTok: 0.2,
    },
  },
};

const TOKENS_PER_MTOK = 1_000_000;

/** With no cache fields on the usage this is plain input and output, exactly as before caching existed. */
export function computeCallCost({ model, usage }: { model: AnthropicModelId; usage: TokenUsage }): number {
  const { standard, longPrompt } = MODEL_PRICES[model];
  const rate = longPrompt && totalInputTokens(usage) > longPrompt.aboveInputTokens ? longPrompt.rate : standard;
  return (
    (usage.inputTokens * rate.inputPerMTok +
      (usage.cacheReadTokens ?? 0) * rate.cacheReadPerMTok +
      (usage.cacheWrite5mTokens ?? 0) * rate.cacheWrite5mPerMTok +
      (usage.cacheWrite1hTokens ?? 0) * rate.cacheWrite1hPerMTok +
      usage.outputTokens * rate.outputPerMTok) /
    TOKENS_PER_MTOK
  );
}

/** Priced call by call, because the rate depends on each request's own prompt size. */
export function computeTotalCost({
  model,
  usagePerCall,
}: {
  model: AnthropicModelId;
  usagePerCall: TokenUsage[];
}): number {
  return usagePerCall.reduce((total, usage) => total + computeCallCost({ model, usage }), 0);
}

export function formatUsd(amount: number): string {
  if (amount === 0) return "$0.00";
  return `$${amount.toFixed(amount < 0.01 ? 5 : 4)}`;
}
