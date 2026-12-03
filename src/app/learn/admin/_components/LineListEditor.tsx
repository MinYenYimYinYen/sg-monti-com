"use client";

import { useRef } from "react";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { Button } from "@/style/components/button";
import { Input } from "@/style/components/input";
import { addLine, moveLine, removeLine, setLine, whatEnterDoes } from "@/app/learn/admin/_lib/cardAnswerDraft";

/**
 * The lines of a list or steps answer: one field per line, with add, remove and move. Steps are
 * numbered because their order matters; a list is bulleted. The limits come in from the module's
 * constants. Lines are keyed by position, which is fine for plain controlled fields.
 *
 * These lines move with arrow buttons, not by dragging: they are fields inside a form, where a drag
 * would fight with selecting text, unlike the sections and cards lists.
 *
 * Enter works like a list in a text editor: on the last line it starts a new one, on any other it
 * moves to the next line and selects its text, so typing replaces it. Enter never submits the form
 * from here. A line added by Enter or by "Add line" is focused as soon as it exists.
 */
export function LineListEditor({
  lines,
  isNumbered,
  maxLines,
  maxLineChars,
  onChangeAction,
}: {
  lines: string[];
  isNumbered: boolean;
  maxLines: number;
  maxLineChars: number;
  onChangeAction: (lines: string[]) => void;
}) {
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  // The line that was just added. Its field does not exist until the next render, so it is focused
  // from its ref callback when it mounts, which is the first moment it can be.
  const indexToFocusRef = useRef<number | null>(null);

  function focusLine(index: number) {
    const input = inputRefs.current[index];
    if (!input) return;
    input.focus();
    input.select();
  }

  function appendLine() {
    indexToFocusRef.current = lines.length;
    onChangeAction(addLine(lines));
  }

  function handleKeyDown({ event, index }: { event: React.KeyboardEvent<HTMLInputElement>; index: number }) {
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
    // Enter in a field of the card form would otherwise save the card.
    event.preventDefault();
    const action = whatEnterDoes({ lines, index, maxLines });
    if (action === "focusNextLine") focusLine(index + 1);
    if (action === "addLine") appendLine();
  }

  return (
    <div className="flex flex-col gap-2">
      {lines.map((line, index) => (
        <div key={index} className="flex items-center gap-1.5">
          <span className="w-5 shrink-0 text-right text-sm text-muted-foreground">
            {isNumbered ? `${index + 1}.` : "\u2022"}
          </span>
          <Input
            value={line}
            maxLength={maxLineChars}
            aria-label={`Line ${index + 1}`}
            ref={(input) => {
              inputRefs.current[index] = input;
              if (input !== null && indexToFocusRef.current === index) {
                indexToFocusRef.current = null;
                input.focus();
                input.select();
              }
            }}
            onChange={(event) => onChangeAction(setLine({ lines, index, value: event.target.value }))}
            onKeyDown={(event) => handleKeyDown({ event, index })}
          />
          <Button
            type="button"
            size="icon"
            variant="primary"
            intensity="ghost"
            aria-label={`Move line ${index + 1} up`}
            disabled={index === 0}
            onClick={() => onChangeAction(moveLine({ lines, index, offset: -1 }))}
          >
            <ArrowUp />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="primary"
            intensity="ghost"
            aria-label={`Move line ${index + 1} down`}
            disabled={index === lines.length - 1}
            onClick={() => onChangeAction(moveLine({ lines, index, offset: 1 }))}
          >
            <ArrowDown />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="destructive"
            intensity="ghost"
            aria-label={`Remove line ${index + 1}`}
            disabled={lines.length === 1}
            onClick={() => onChangeAction(removeLine({ lines, index }))}
          >
            <X />
          </Button>
        </div>
      ))}
      <div className="flex items-center justify-between">
        <Button
          type="button"
          size="sm"
          variant="primary"
          intensity="soft"
          disabled={lines.length >= maxLines}
          onClick={appendLine}
        >
          <Plus />
          Add line
        </Button>
        <span className="text-xs text-muted-foreground">
          {lines.length}/{maxLines} lines
        </span>
      </div>
    </div>
  );
}
