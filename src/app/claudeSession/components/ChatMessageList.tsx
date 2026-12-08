"use client";

import { useEffect, useRef } from "react";
import { Notice } from "@/app/permission/_components/Notice";
import { extractText, findToolUses } from "@/app/anthropic/anthropicLogic";
import { formatUsd } from "@/app/anthropic/anthropicPricing";
import type { ChatMessage, ChatTurn, ToolUseBlock, TurnStats } from "@/app/anthropic/AnthropicTypes";
import { MarkdownView } from "@/lib/tiptap/MarkdownView";
import { cn } from "@/style/utils";

function formatCount(count: number): string {
  return count.toLocaleString("en-US");
}

/**
 * How a screen shows its own tools. Both are optional, and a screen that passes neither gets the default:
 * every call as `Called name {json}` and every result as text. `describeToolCall` returns a line to show
 * instead of the default for a call, and `quietResultToolNames` are the tools whose successful result is
 * only a receipt for Claude, so it is not shown. A failed result is always shown.
 */
export type ToolDisplay = {
  describeToolCall?: (toolUse: ToolUseBlock) => string | null;
  quietResultToolNames?: string[];
};

function describeToolCalls({ message, display }: { message: ChatMessage; display: ToolDisplay }): string[] {
  return findToolUses(message.content).map(
    (toolUse) => display.describeToolCall?.(toolUse) ?? `Called ${toolUse.name} ${JSON.stringify(toolUse.input)}`,
  );
}

function describeToolResults({
  message,
  toolNamesById,
  display,
}: {
  message: ChatMessage;
  toolNamesById: Map<string, string>;
  display: ToolDisplay;
}): string[] {
  return message.content.flatMap((block) => {
    if (block.type !== "tool_result") return [];
    const toolName = toolNamesById.get(block.tool_use_id);
    const isQuiet = toolName !== undefined && (display.quietResultToolNames ?? []).includes(toolName);
    if (isQuiet && !block.is_error) return [];
    return [`${block.is_error ? "Tool error" : "Tool result"}: ${block.content}`];
  });
}

// The user's own text is shown as typed, so line breaks are kept. Assistant text is markdown and is
// laid out by the viewer, where preserved whitespace would double the spacing.
function Bubble({ role, children }: { role: "user" | "assistant"; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "max-w-[85%] rounded-lg px-3 py-2 text-sm",
        role === "user"
          ? "ml-auto whitespace-pre-wrap bg-primary text-primary-foreground"
          : "border border-border bg-card text-foreground",
      )}
    >
      {children}
    </div>
  );
}

function ToolLine({ text }: { text: string }) {
  return (
    <div className="max-w-[85%] truncate rounded-md bg-accent/10 px-3 py-1 font-mono text-xs text-muted-foreground" title={text}>
      {text}
    </div>
  );
}

function StatsLine({ stats }: { stats: TurnStats }) {
  return (
    <div className="text-xs text-muted-foreground">
      {formatCount(stats.inputTokens)} in, {formatCount(stats.outputTokens)} out, about {formatUsd(stats.costUsd)}
      {stats.apiCalls > 1 ? `, ${stats.apiCalls} model calls` : ""}
      {stats.cacheReadTokens !== undefined
        ? `, cache: ${formatCount(stats.cacheReadTokens)} read, ${formatCount(stats.cacheWriteTokens ?? 0)} written`
        : ""}
    </div>
  );
}

function TurnView({ turn, display }: { turn: ChatTurn; display: ToolDisplay }) {
  // A result carries only the id of its call, so the name is found from the calls in the same turn.
  const toolNamesById = new Map(
    turn.replies.flatMap((reply) => (reply.role === "assistant" ? findToolUses(reply.content) : [])).map((toolUse) => [toolUse.id, toolUse.name] as const),
  );
  return (
    <div className="flex flex-col gap-2">
      <Bubble role="user">{extractText(turn.prompt.content)}</Bubble>
      {turn.replies.map((reply, replyIndex) => {
        const text = extractText(reply.content);
        const lines =
          reply.role === "assistant"
            ? describeToolCalls({ message: reply, display })
            : describeToolResults({ message: reply, toolNamesById, display });
        return (
          <div key={replyIndex} className="flex flex-col gap-2">
            {lines.map((line, lineIndex) => (
              <ToolLine key={lineIndex} text={line} />
            ))}
            {reply.role === "assistant" && text !== "" ? (
              <Bubble role="assistant">
                <MarkdownView markdown={text} />
              </Bubble>
            ) : null}
          </div>
        );
      })}
      {turn.notice !== null ? <Notice tone="warning">{turn.notice}</Notice> : null}
      {turn.stats !== null ? <StatsLine stats={turn.stats} /> : null}
    </div>
  );
}

export function ChatMessageList({
  turns,
  pendingText,
  emptyText,
  toolDisplay = {},
}: {
  turns: ChatTurn[];
  pendingText: string | null;
  /** Shown before the first prompt, so each screen can say what fits it. */
  emptyText: string;
  toolDisplay?: ToolDisplay;
}) {
  const bottomRef = useRef<HTMLDivElement>(null);

  // Keeps the newest message in view. This only moves the scroll position; it sets no state.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [turns.length, pendingText]);

  return (
    <div className="h-full overflow-y-auto">
      <div className="flex flex-col gap-6 p-4">
        {turns.length === 0 && pendingText === null ? (
          <div className="text-sm text-muted-foreground">{emptyText}</div>
        ) : null}
        {turns.map((turn, turnIndex) => (
          <TurnView key={turnIndex} turn={turn} display={toolDisplay} />
        ))}
        {pendingText !== null ? (
          <div className="flex flex-col gap-2">
            <Bubble role="user">{pendingText}</Bubble>
            <div className="text-sm text-muted-foreground">Waiting for Claude...</div>
          </div>
        ) : null}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
