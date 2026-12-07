"use client";

import { formatUsd } from "@/app/anthropic/anthropicPricing";
import { totalCacheWriteTokens, totalInputTokens } from "@/app/anthropic/anthropicUsage";
import { formatPdfByteLength } from "@/app/storedPDF/storedPdfLogic";
import { estimateTokensPerPage, formatSeconds } from "@/app/learn/admin/claude/claudeCardsLogic";
import type { CallMeasurement } from "@/app/learn/admin/claude/ClaudeCardsTypes";

function formatCount(count: number): string {
  return count.toLocaleString("en-US");
}

const HEADINGS = [
  "Prompt",
  "Call",
  "Pages",
  "Page bytes",
  "Prompt tokens",
  "Cache read",
  "Cache written",
  "Out",
  "About tokens per page",
  "Read pages",
  "Claude",
  "Whole call",
  "Cost",
];

/**
 * One row per model call: what the pages weighed, what Claude counted, whether the cache was read or
 * written, and where the time went. It answers the measurement questions in `01_openQuestions.md`
 * (tokens per page, cache behaviour after a page attach, latency) from a real chapter.
 */
export function MeasurementTable({ measurements }: { measurements: CallMeasurement[] }) {
  if (measurements.length === 0) {
    return <p className="text-sm text-muted-foreground">Each model call is listed here once it finishes.</p>;
  }

  return (
    <div className="overflow-x-auto rounded-md border border-border bg-card">
      <table className="w-full text-left text-xs">
        <thead className="border-b border-border text-muted-foreground">
          <tr>
            {HEADINGS.map((heading) => (
              <th key={heading} className="whitespace-nowrap px-3 py-2 font-medium">
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {measurements.map(({ promptNumber, callNumber, measure, usage, costUsd }) => {
            const tokensPerPage = estimateTokensPerPage({ usage, documentCount: measure.documentCount });
            return (
              <tr key={`${promptNumber}:${callNumber}`} className="border-b border-border last:border-b-0">
                <td className="px-3 py-1.5">{promptNumber}</td>
                <td className="px-3 py-1.5">{callNumber}</td>
                <td className="px-3 py-1.5">{measure.documentCount}</td>
                <td className="px-3 py-1.5">{formatPdfByteLength(measure.documentBytes)}</td>
                <td className="px-3 py-1.5">{formatCount(totalInputTokens(usage))}</td>
                <td className="px-3 py-1.5">
                  {usage.cacheReadTokens === undefined ? "off" : formatCount(usage.cacheReadTokens)}
                </td>
                <td className="px-3 py-1.5">
                  {usage.cacheReadTokens === undefined ? "off" : formatCount(totalCacheWriteTokens(usage))}
                </td>
                <td className="px-3 py-1.5">{formatCount(usage.outputTokens)}</td>
                <td className="px-3 py-1.5">{tokensPerPage === null ? "none" : formatCount(tokensPerPage)}</td>
                <td className="px-3 py-1.5">{formatSeconds(measure.readMs)}</td>
                <td className="px-3 py-1.5">{formatSeconds(measure.sendMs)}</td>
                <td className="px-3 py-1.5">{formatSeconds(measure.totalMs)}</td>
                <td className="px-3 py-1.5">{formatUsd(costUsd)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
