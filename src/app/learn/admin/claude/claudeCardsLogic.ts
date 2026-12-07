import type { AnthropicModelId } from "@/app/anthropic/anthropicConst";
import { MAX_DOCUMENTS_PER_REQUEST } from "@/app/anthropic/anthropicConst";
import { computeCallCost } from "@/app/anthropic/anthropicPricing";
import { totalInputTokens } from "@/app/anthropic/anthropicUsage";
import type { TokenUsage } from "@/app/anthropic/AnthropicTypes";
import { findRangeProblem } from "@/app/storedPDF/storedPdfLogic";
import type { StoredPdfDoc } from "@/app/storedPDF/StoredPdfTypes";
import type { CallMeasurement, SendMeasure } from "@/app/learn/admin/claude/ClaudeCardsTypes";

/**
 * One row per model call. `measures` and `usagePerCall` line up because the tool loop records both
 * only for a call that succeeded, and a failed call ends the run.
 */
export function buildCallMeasurements({
  promptNumber,
  model,
  measures,
  usagePerCall,
}: {
  promptNumber: number;
  model: AnthropicModelId;
  measures: SendMeasure[];
  usagePerCall: TokenUsage[];
}): CallMeasurement[] {
  return usagePerCall.flatMap((usage, index) => {
    const measure = measures[index];
    if (measure === undefined) return [];
    return [{ promptNumber, callNumber: index + 1, measure, usage, costUsd: computeCallCost({ model, usage }) }];
  });
}

/**
 * About how many tokens one page costs: the whole prompt over the pages in it. It is a ceiling, since
 * the prompt also holds the system text and the conversation, so on a long chapter it is close.
 */
export function estimateTokensPerPage({ usage, documentCount }: { usage: TokenUsage; documentCount: number }): number | null {
  if (documentCount === 0) return null;
  return Math.round(totalInputTokens(usage) / documentCount);
}

/** Why the chosen pages cannot be attached, or null when they can. */
export function findAttachProblem({
  doc,
  firstPage,
  lastPage,
}: {
  doc: StoredPdfDoc | undefined;
  firstPage: number;
  lastPage: number;
}): string | null {
  if (doc === undefined) return "Choose a PDF.";
  if (doc.status !== "complete") return "This PDF is not fully uploaded yet.";
  const rangeProblem = findRangeProblem({ firstPage, lastPage, pageCount: doc.pageCount });
  if (rangeProblem !== null) return rangeProblem;
  const pageCount = lastPage - firstPage + 1;
  if (pageCount > MAX_DOCUMENTS_PER_REQUEST) {
    return `That is ${pageCount} pages. One request can carry ${MAX_DOCUMENTS_PER_REQUEST}.`;
  }
  return null;
}

export function formatSeconds(milliseconds: number): string {
  return `${(milliseconds / 1000).toFixed(1)} s`;
}
