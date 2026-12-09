"use client";

import { useState } from "react";
import Link from "next/link";
import { useSelector } from "react-redux";
import { ArrowLeft, Trash2 } from "lucide-react";
import { Button } from "@/style/components/button";
import { ChatInput } from "@/app/claudeSession/components/ChatInput";
import { ChatMessageList } from "@/app/claudeSession/components/ChatMessageList";
import { UsageSummary } from "@/app/claudeSession/components/UsageSummary";
import { useStoredPdfs } from "@/app/storedPDF/useStoredPdfs";
import { studyDeckSelect } from "@/app/studyDecks/studyDeckSelect";
import { studySectionSelect } from "@/app/studyDecks/studySections/studySectionSelect";
import { useStudySections } from "@/app/studyDecks/studySections/useStudySections";
import { AttachPagesPanel } from "@/app/learn/admin/claude/_components/AttachPagesPanel";
import { ProposalsPanel } from "@/app/learn/admin/claude/_components/ProposalsPanel";
import { QUIET_RESULT_TOOL_NAMES } from "@/app/learn/admin/claude/claudeCardsConst";
import { describeCardsToolCall } from "@/app/learn/admin/claude/claudeCardsLogic";
import { claudeCardsSelect } from "@/app/learn/admin/claude/claudeCardsSelect";
import type { CardTarget } from "@/app/learn/admin/claude/claudeCardsSlice";
import { useClaudeCards } from "@/app/learn/admin/claude/useClaudeCards";

export const DECKS_HREF = "/learn/admin";

/**
 * The conversation for one section: the chat on the left, the cards Claude has proposed on the right.
 * Mount it with a `key` of the section. The sections of the deck are loaded here because the proposals
 * panel and the approval name the section, and this screen may be reached with the store cold.
 */
export function ClaudeCardsConversation({ target }: { target: CardTarget }) {
  useStoredPdfs();
  // One array for the section hook's effect, stable while this component lives because it is keyed by section.
  const [deckKeys] = useState([target.deckKey]);
  useStudySections(deckKeys);

  const { sendPrompt, clearConversation, setImageSearchAllowed } = useClaudeCards();
  const imageSearchAllowed = useSelector(claudeCardsSelect.imageSearchAllowed);
  const turns = useSelector(claudeCardsSelect.turns);
  const pendingText = useSelector(claudeCardsSelect.pendingText);
  const totals = useSelector(claudeCardsSelect.totals);
  const contextTokens = useSelector(claudeCardsSelect.contextTokens);
  const queuedReferences = useSelector(claudeCardsSelect.queuedReferences);
  const isApproving = useSelector(claudeCardsSelect.isApproving);
  const deckByKey = useSelector(studyDeckSelect.docByKey);
  const sectionByKey = useSelector(studySectionSelect.docByKey);

  const isSending = pendingText !== null || isApproving;
  const hasConversation = turns.length > 0 || queuedReferences.length > 0;
  const deckTitle = deckByKey.get(target.deckKey)?.title ?? "";
  const sectionTitle = sectionByKey.get(target.sectionKey)?.title ?? "";

  return (
    <div className="flex h-full min-h-0">
      <div className="flex h-full min-w-0 flex-1 flex-col gap-3 border-r border-border p-4">
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Button asChild size="sm" variant="outline">
              <Link href={DECKS_HREF}>
                <ArrowLeft />
                Decks
              </Link>
            </Button>
            <h1 className="truncate text-base font-semibold">
              Cards for {deckTitle}
              {sectionTitle === "" ? "" : `, ${sectionTitle}`}
            </h1>
          </div>
          <Button
            variant="destructive"
            intensity="soft"
            size="sm"
            onClick={clearConversation}
            disabled={isSending || !hasConversation}
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Clear
          </Button>
        </div>

        <div className="shrink-0">
          <AttachPagesPanel disabled={isSending} />
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border border-border bg-card">
          <div className="min-h-0 flex-1">
            <ChatMessageList
              turns={turns}
              pendingText={pendingText}
              emptyText="Attach pages, then say what you need cards for. A long page range can take a while."
              toolDisplay={{ describeToolCall: describeCardsToolCall, quietResultToolNames: QUIET_RESULT_TOOL_NAMES }}
            />
          </div>
          <div className="flex shrink-0 flex-col gap-2 border-t border-border p-3">
            <UsageSummary totals={totals} contextTokens={contextTokens} />
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={imageSearchAllowed}
                disabled={isSending}
                onChange={(event) => setImageSearchAllowed(event.target.checked)}
              />
              Allow image search on Wikimedia Commons for my next message only
            </label>
            <ChatInput
              disabled={isSending}
              placeholder="Say what the pages hold and what you need. Enter sends, Shift+Enter adds a line."
              onSendAction={sendPrompt}
            />
          </div>
        </div>
      </div>
      <div className="h-full w-[32rem] shrink-0">
        <ProposalsPanel />
      </div>
    </div>
  );
}
