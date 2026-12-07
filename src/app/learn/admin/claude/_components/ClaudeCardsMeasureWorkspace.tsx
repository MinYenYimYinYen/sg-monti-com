"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/style/components/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/style/components/select";
import { ChatInput } from "@/app/claudeSession/components/ChatInput";
import { ChatMessageList } from "@/app/claudeSession/components/ChatMessageList";
import { UsageSummary } from "@/app/claudeSession/components/UsageSummary";
import { MODEL_OPTIONS, type AnthropicModelId } from "@/app/anthropic/anthropicConst";
import {
  latestContextTokens,
  parseCacheTtl,
  parseModelId,
  sumConversationTotals,
} from "@/app/anthropic/anthropicLogic";
import type { CacheTtl } from "@/app/anthropic/AnthropicTypes";
import { useStoredPdfs } from "@/app/storedPDF/useStoredPdfs";
import { AttachPagesPanel } from "@/app/learn/admin/claude/_components/AttachPagesPanel";
import { MeasurementTable } from "@/app/learn/admin/claude/_components/MeasurementTable";
import { MEASURE_DEFAULT_CACHE_TTL, MEASURE_DEFAULT_MODEL } from "@/app/learn/admin/claude/claudeCardsConst";
import { useClaudeCardsMeasure } from "@/app/learn/admin/claude/useClaudeCardsMeasure";

/**
 * A temporary measurement surface for the card-writing route (plan piece 3). Attach a page range of a
 * stored PDF, ask something, and read off tokens per page, cache writes and reads, and where the time
 * goes. It is replaced by the real conversation screen in piece 4, and is in no nav menu. Mounted
 * inside the capability gates, so the PDF list loads only once the gate is open.
 */
export function ClaudeCardsMeasureWorkspace() {
  useStoredPdfs();
  const { turns, pendingText, queuedReferences, measurements, attachPages, removeQueuedReference, sendPrompt, clearChat } =
    useClaudeCardsMeasure();
  const [model, setModel] = useState<AnthropicModelId>(MEASURE_DEFAULT_MODEL);
  const [cacheTtl, setCacheTtl] = useState<CacheTtl | undefined>(MEASURE_DEFAULT_CACHE_TTL);

  const isSending = pendingText !== null;
  const totals = sumConversationTotals(turns);

  return (
    <div className="h-full overflow-y-auto">
      <div className="flex flex-col gap-4 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-lg font-semibold">Claude card writing: measurements</h1>
          <Select value={model} onValueChange={(value) => setModel(parseModelId(value))}>
            <SelectTrigger className="w-56">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MODEL_OPTIONS.map(({ modelId, label }) => (
                <SelectItem key={modelId} value={modelId}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={cacheTtl ?? "off"} onValueChange={(value) => setCacheTtl(parseCacheTtl(value))}>
            <SelectTrigger className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="off">Caching off</SelectItem>
              <SelectItem value="5m">Cache 5 minutes</SelectItem>
              <SelectItem value="1h">Cache 1 hour</SelectItem>
            </SelectContent>
          </Select>
          <Button
            variant="destructive"
            intensity="soft"
            size="sm"
            onClick={clearChat}
            disabled={isSending || (turns.length === 0 && measurements.length === 0 && queuedReferences.length === 0)}
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Clear
          </Button>
        </div>

        <AttachPagesPanel
          queuedReferences={queuedReferences}
          disabled={isSending}
          onAttachAction={attachPages}
          onRemoveAction={removeQueuedReference}
        />

        <div className="flex h-[480px] min-h-0 flex-col overflow-hidden rounded-md border border-border bg-card">
          <div className="min-h-0 flex-1">
            <ChatMessageList
              turns={turns}
              pendingText={pendingText}
              emptyText="Attach pages, then ask about them. A prompt with a long range can take a while."
            />
          </div>
          <div className="flex shrink-0 flex-col gap-2 border-t border-border p-3">
            <UsageSummary totals={totals} contextTokens={latestContextTokens(turns)} />
            <ChatInput
              disabled={isSending}
              placeholder="Ask about the attached pages. Enter sends, Shift+Enter adds a line."
              onSendAction={(text) => void sendPrompt({ text, model, cacheTtl })}
            />
          </div>
        </div>

        <MeasurementTable measurements={measurements} />
      </div>
    </div>
  );
}
