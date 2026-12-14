"use client";

import { useState } from "react";
import { ChevronDown, X } from "lucide-react";
import { Button } from "@/style/components/button";
import { Input } from "@/style/components/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/style/components/popover";
import { cn } from "@/style/utils";

export type PickerOption = {
  id: string;
  label: string;
};

/**
 * A searchable single-choice list. Suggested options are listed first and highlighted, and also
 * stay in their natural place in the full list (also highlighted), so the list never reorders
 * under a user who knows where something is. A suggestion can offer an X to remove it
 * (`removableIds` with `onRemoveAction`); the owner decides what removing means.
 */
export function OptionPicker({
  options,
  suggestedIds,
  value,
  selectedLabel,
  placeholder,
  onSelectAction,
  className,
  disabled,
  removableIds,
  onRemoveAction,
}: {
  options: PickerOption[];
  suggestedIds: Set<string>;
  value: string;
  /** Shown when the chosen id is not among the options (for example an inactive vendor). */
  selectedLabel: string | null;
  placeholder: string;
  onSelectAction: (id: string) => void;
  /** Sizes the button. The default is a fixed width; pass "w-full" to fill a grid cell. */
  className?: string;
  /** For a row that is ignored: the picker shows its value but cannot be opened. */
  disabled?: boolean;
  /** Suggested options that get an X. Leave out to show none (name matches never get one). */
  removableIds?: Set<string>;
  /** Called with the option id when its X is pressed. The picker closes first. */
  onRemoveAction?: (id: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");

  const needle = query.trim().toLowerCase();
  const matchingOptions = needle
    ? options.filter((option) => option.label.toLowerCase().includes(needle))
    : options;
  const suggestedOptions = matchingOptions.filter((option) => suggestedIds.has(option.id));

  const chosenLabel = options.find((option) => option.id === value)?.label ?? selectedLabel;

  const handleOpenChange = (nextOpen: boolean) => {
    setIsOpen(nextOpen);
    if (!nextOpen) setQuery("");
  };

  const choose = (id: string) => {
    onSelectAction(id);
    handleOpenChange(false);
  };

  const renderOption = (option: PickerOption, section: string) => {
    const choice = (
      <button
        type="button"
        onClick={() => choose(option.id)}
        className={cn(
          "w-full rounded px-2 py-1.5 text-left text-sm hover:bg-accent/20",
          suggestedIds.has(option.id) && "bg-primary/10 font-medium",
          option.id === value && "ring-1 ring-primary",
        )}
      >
        {option.label}
      </button>
    );
    // The X is only for a suggestion that a saved mapping put here, and only in the Suggested
    // section, so the full list stays free of it. It is a sibling of the choice, never inside it.
    const isRemovable =
      onRemoveAction !== undefined && section === "suggested" && removableIds?.has(option.id);
    if (!isRemovable) return <div key={`${section}:${option.id}`}>{choice}</div>;

    return (
      <div key={`${section}:${option.id}`} className="flex items-center gap-1">
        <div className="min-w-0 flex-1">{choice}</div>
        <button
          type="button"
          aria-label={`Remove the suggestion ${option.label}`}
          title="Remove this suggestion"
          onClick={() => {
            handleOpenChange(false);
            onRemoveAction(option.id);
          }}
          className="shrink-0 rounded p-1 text-muted-foreground hover:bg-destructive/20 hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  };

  return (
    <Popover open={isOpen} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          disabled={disabled}
          className={cn("w-64 justify-between font-normal", className)}
          aria-label={placeholder}
        >
          <span className={cn("truncate", !chosenLabel && "text-muted-foreground")}>
            {chosenLabel ?? placeholder}
          </span>
          <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 space-y-2 p-2">
        <Input
          autoFocus
          placeholder="Search..."
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <div className="max-h-72 space-y-0.5 overflow-y-auto">
          {suggestedOptions.length > 0 && (
            <>
              <div className="px-2 pt-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Suggested
              </div>
              {suggestedOptions.map((option) => renderOption(option, "suggested"))}
              <div className="px-2 pt-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                All
              </div>
            </>
          )}
          {matchingOptions.map((option) => renderOption(option, "all"))}
          {matchingOptions.length === 0 && (
            <div className="px-2 py-3 text-sm text-muted-foreground">Nothing matches.</div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
