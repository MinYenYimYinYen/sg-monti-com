"use client";

import { Label } from "@/style/components/label";

/**
 * A labelled multi-line field with a counter against its limit. The limit is passed in from the
 * module's constants, so the screen never holds a number of its own.
 */
export function TextAreaField({
  id,
  label,
  value,
  maxLength,
  rows,
  autoFocus = false,
  onChangeAction,
}: {
  id: string;
  label: string;
  value: string;
  maxLength: number;
  rows: number;
  autoFocus?: boolean;
  onChangeAction: (value: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between">
        <Label htmlFor={id}>{label}</Label>
        <span className="text-xs text-muted-foreground">
          {value.length}/{maxLength}
        </span>
      </div>
      <textarea
        id={id}
        value={value}
        maxLength={maxLength}
        rows={rows}
        autoFocus={autoFocus}
        className="flex w-full rounded-md border border-input bg-card px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground/50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
        onChange={(event) => onChangeAction(event.target.value)}
      />
    </div>
  );
}
