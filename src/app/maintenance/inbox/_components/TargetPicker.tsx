"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronsUpDown } from "lucide-react";
import type { EquipmentClassDoc } from "@/app/equipment/equipmentClass/EquipmentClassTypes";
import type { Equipment } from "@/app/equipment/graph/graphTypes";
import type { Created, CreateRequest } from "@/app/maintenance/inbox/_components/CreateDialog";
import { isSameTarget, splitColumns, targetPrefill, type TargetValue } from "@/app/maintenance/inbox/_lib/targetPickerLogic";
import { cn } from "@/style/utils";
import { focusAdjacent } from "@/style/components/focusAdjacent";
import { Popover, PopoverContent, PopoverTrigger } from "@/style/components/popover";

type Column = "equipment" | "class";

type Row = { value: string; label: string; hint?: string };

type TargetPickerProps = {
  id?: string;
  value: TargetValue | null;
  onChange: (value: TargetValue | null) => void;
  /** Runs each time the picker opens while something is chosen. */
  onOpen?: (value: TargetValue) => void;
  equipment: Equipment[];
  classes: EquipmentClassDoc[];
  /** Opens the create dialog; resolves what was made, or null when cancelled. */
  requestCreate: (request: CreateRequest) => Promise<Created | null>;
  disabled?: boolean;
};

/**
 * What an issue is about, in one popup with two columns: Equipment on the left, Classes on the
 * right. Typing narrows both. The column a row sits in is the decision (a piece of equipment, or a
 * whole class), so nothing has to be asked before the options are seen. Up and Down move in the
 * active column; Right at the end of the text or Left at its start changes column, so ordinary caret
 * movement still works. Enter picks. Tab takes the highlighted row when something was typed and
 * moves on to the next field, so Tab keeps its ordinary job. Below both columns sits one
 * `Add "text"…` row (reached with Down past the last row, and the only row when nothing matches):
 * Enter or a click on it opens the create dialog, which guesses what is being added and where it
 * belongs, and lets Kevin change both. It is never decided here from the text.
 *
 * Opening with something already chosen types its label into the search, selected, with its own row
 * highlighted in its own column (`targetPrefill`), so typing replaces it and Enter or Tab straight
 * through keeps it. Choosing what is already chosen changes nothing, so a re-pick does not rewrite the draft.
 */
export function TargetPicker({ id, value, onChange, onOpen, equipment, classes, requestCreate, disabled = false }: TargetPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [columnChoice, setColumnChoice] = useState<Column | null>(null);
  const [index, setIndex] = useState(0);
  const [footerChoice, setFooterChoice] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const tabbedAway = useRef(false);
  /** The text the picker opened with, while it is still there untouched. */
  const prefilled = useRef("");

  const { equipmentRows, classRows } = splitColumns({ query, equipment, classes, selected: value });
  const typed = query.trim();
  const columns: Record<Column, Row[]> = { equipment: equipmentRows, class: classRows };

  // With no choice made by the keys, start in Equipment when it has matches, else in Classes.
  const column: Column = columnChoice ?? (equipmentRows.length === 0 && classRows.length > 0 ? "class" : "equipment");
  const rows = columns[column];
  const activeIndex = Math.min(index, Math.max(rows.length - 1, 0));

  // The add row shows whenever something is typed, and is the highlighted one when nothing matches.
  const addVisible = typed !== "";
  const nothingMatches = equipmentRows.length === 0 && classRows.length === 0;
  const footerActive = addVisible && (footerChoice || nothingMatches);
  const active = footerActive ? undefined : rows[activeIndex];

  const chosenLabel =
    value?.kind === "equipment"
      ? equipment.find((item) => item.equipmentKey === value.key)?.x.label
      : value?.kind === "class"
        ? classes.find((item) => item.classKey === value.key)?.label
        : undefined;

  useEffect(() => {
    document.querySelector('[data-target-row-active="true"]')?.scrollIntoView({ block: "nearest" });
  }, [column, activeIndex, query]);

  function reset() {
    setQuery("");
    setColumnChoice(null);
    setIndex(0);
    setFooterChoice(false);
    prefilled.current = "";
  }

  function close() {
    setOpen(false);
    reset();
  }

  function handleOpenChange(next: boolean) {
    if (!next) {
      close();
      return;
    }
    setOpen(true);
    if (!value) return;
    onOpen?.(value);
    const prefill = targetPrefill({ value, equipment, classes });
    if (!prefill) return;
    prefilled.current = prefill.query;
    setQuery(prefill.query);
    setColumnChoice(prefill.column);
    setIndex(prefill.index);
    setFooterChoice(false);
  }

  function pick(next: TargetValue) {
    if (!isSameTarget(next, value)) onChange(next);
    close();
  }

  async function openCreate() {
    if (!addVisible || isCreating) return;
    setIsCreating(true);
    const text = typed;
    close();
    const created = await requestCreate({ kind: "target", text });
    setIsCreating(false);
    if (created && created.kind !== "part") onChange({ kind: created.kind, key: created.key });
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        setColumnChoice(column);
        if (footerActive) break;
        if (activeIndex >= rows.length - 1 && addVisible) setFooterChoice(true);
        else setIndex(Math.min(activeIndex + 1, rows.length - 1));
        break;
      case "ArrowUp":
        event.preventDefault();
        setColumnChoice(column);
        if (footerActive && !nothingMatches) {
          setFooterChoice(false);
          setIndex(Math.max(rows.length - 1, 0));
        } else if (!footerActive) {
          setIndex(Math.max(activeIndex - 1, 0));
        }
        break;
      case "ArrowRight":
        if (column === "equipment" && input.selectionStart === input.value.length) {
          event.preventDefault();
          setColumnChoice("class");
          setIndex(0);
          setFooterChoice(false);
        }
        break;
      case "ArrowLeft":
        if (column === "class" && input.selectionStart === 0 && input.selectionEnd === 0) {
          event.preventDefault();
          setColumnChoice("equipment");
          setIndex(0);
          setFooterChoice(false);
        }
        break;
      case "Enter":
        event.preventDefault();
        if (active) pick({ kind: column, key: active.value });
        else void openCreate();
        break;
      case "Tab": {
        event.preventDefault();
        if (typed !== "" && query !== prefilled.current && active) {
          const next: TargetValue = { kind: column, key: active.value };
          if (!isSameTarget(next, value)) onChange(next);
        }
        tabbedAway.current = true;
        close();
        if (triggerRef.current) focusAdjacent(triggerRef.current, event.shiftKey ? -1 : 1);
        break;
      }
    }
  }

  function renderColumn(columnName: Column, title: string) {
    const list = columns[columnName];
    return (
      <div className="flex min-w-0 flex-col">
        <div className="border-b border-border px-3 py-1.5 text-xs font-medium text-muted-foreground">{title}</div>
        <ul role="listbox" aria-label={title} className="max-h-64 flex-1 overflow-y-auto p-1">
          {list.length === 0 && <li className="px-2 py-1.5 text-sm text-muted-foreground">Nothing matches.</li>}
          {list.map((row, rowIndex) => {
            const isActive = !footerActive && columnName === column && rowIndex === activeIndex;
            const isChosen = value?.kind === columnName && value.key === row.value;
            return (
              <li
                key={row.value}
                role="option"
                aria-selected={isChosen}
                data-target-row-active={isActive}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => pick({ kind: columnName, key: row.value })}
                className={cn(
                  "flex cursor-pointer items-center justify-between gap-2 rounded-sm px-2 py-1.5 text-sm",
                  isActive && "bg-muted",
                  isChosen && "font-medium",
                )}
              >
                <span className="truncate">{row.label}</span>
                {row.hint && <span className="text-xs text-muted-foreground">{row.hint}</span>}
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button
          ref={triggerRef}
          id={id}
          type="button"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className="flex h-9 w-full items-center justify-between gap-2 rounded-md border border-input bg-card px-3 text-left text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span className={cn("truncate", !chosenLabel && "text-muted-foreground/70")}>
            {chosenLabel ?? "Pick equipment or a class..."}
          </span>
          <ChevronsUpDown className="size-4 shrink-0 opacity-50" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-[36rem] max-w-[90vw] p-0"
        onOpenAutoFocus={(event) => {
          // The prefilled text is selected, so the first key typed replaces it.
          if (!prefilled.current) return;
          event.preventDefault();
          inputRef.current?.focus();
          inputRef.current?.select();
        }}
        onCloseAutoFocus={(event) => {
          // After Tab, focus has already moved on; do not pull it back to the button.
          if (tabbedAway.current) event.preventDefault();
          tabbedAway.current = false;
        }}
      >
        <input
          ref={inputRef}
          autoFocus
          value={query}
          placeholder="Type to search; Enter on something new adds it"
          onChange={(event) => {
            setQuery(event.target.value);
            setColumnChoice(null);
            setIndex(0);
            setFooterChoice(false);
          }}
          onKeyDown={handleKeyDown}
          className="h-10 w-full border-b border-border bg-transparent px-3 text-sm outline-none placeholder:text-muted-foreground"
        />
        <div className="grid grid-cols-2 divide-x divide-border">
          {renderColumn("equipment", "Equipment")}
          {renderColumn("class", "Equipment Classes")}
        </div>
        {addVisible && (
          <div
            role="option"
            aria-selected={false}
            data-target-row-active={footerActive}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => void openCreate()}
            className={cn(
              "cursor-pointer border-t border-border px-3 py-2 text-sm text-primary",
              footerActive && "bg-muted",
            )}
          >
            Add &quot;{typed}&quot;…
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
