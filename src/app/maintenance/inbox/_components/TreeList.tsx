"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { usageHint } from "@/app/maintenance/inbox/_lib/inboxLogic";
import type { TreeRow } from "@/app/maintenance/inbox/_lib/treeLogic";
import { cn } from "@/style/utils";

/** Where a row is dropped: on a row (a node or a header), or on the top-level strip (null). */
export type TreeDropTarget = { key: string; kind: TreeRow["kind"] } | null;

type TreeListProps = {
  rows: TreeRow[];
  selectedKey: string;
  onSelect: (key: string) => void;
  onToggle: (key: string) => void;
  emptyText: string;
  /** Present when the user may reparent: rows become draggable. */
  drag?: {
    canDrop: (dragKey: string, target: TreeDropTarget) => boolean;
    onDrop: (dragKey: string, target: TreeDropTarget) => void;
    topLabel: string;
  };
};

function hintFor(row: TreeRow): string {
  const collapsedParent = row.hasChildren && !row.isExpanded;
  const text = usageHint(collapsedParent ? row.rolled : row.own);
  return text && collapsedParent && row.kind === "node" ? `${text} (with nested)` : text;
}

/**
 * A tree of rows, already flattened and ordered by `buildTreeRows`: this only draws them. Follows the
 * ARIA tree pattern: Up and Down move (and select), Right opens, Left closes or goes to the parent,
 * Enter selects (or toggles a header). The selected row scrolls into view. With `drag`, a node can be
 * dragged onto a row or onto the top-level strip; a target that would be refused never accepts the
 * drop, so it shows the not-allowed cursor. Reparenting also stays in the detail editor, which is the
 * keyboard path.
 */
export function TreeList({ rows, selectedKey, onSelect, onToggle, emptyText, drag }: TreeListProps) {
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const [dragKey, setDragKey] = useState("");
  const [overKey, setOverKey] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    buttons.current.get(selectedKey)?.scrollIntoView({ block: "nearest" });
  }, [selectedKey]);

  if (rows.length === 0) return <p className="p-2 text-sm text-muted-foreground">{emptyText}</p>;

  const tabStopKey = rows.some((row) => row.key === selectedKey) ? selectedKey : rows[0].key;

  function focusRow(row: TreeRow | undefined) {
    if (!row) return;
    buttons.current.get(row.key)?.focus();
    if (row.kind === "node") onSelect(row.key);
  }

  function handleKeyDown(event: React.KeyboardEvent, row: TreeRow, index: number) {
    if (event.key === "ArrowDown") focusRow(rows[index + 1]);
    else if (event.key === "ArrowUp") focusRow(rows[index - 1]);
    else if (event.key === "Home") focusRow(rows[0]);
    else if (event.key === "End") focusRow(rows.at(-1));
    else if (event.key === "ArrowRight") {
      if (row.hasChildren && !row.isExpanded) onToggle(row.key);
      else if (row.isExpanded) focusRow(rows[index + 1]);
    } else if (event.key === "ArrowLeft") {
      if (row.isExpanded) onToggle(row.key);
      else focusRow([...rows.slice(0, index)].reverse().find((earlier) => earlier.depth < row.depth));
    } else if (event.key === "Enter" || event.key === " ") {
      if (row.kind === "header") onToggle(row.key);
      else onSelect(row.key);
    } else return;
    event.preventDefault();
  }

  function dropProps(target: TreeDropTarget, overId: string | null) {
    if (!drag) return {};
    return {
      onDragOver: (event: React.DragEvent) => {
        if (!dragKey || !drag.canDrop(dragKey, target)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        setOverKey(overId);
      },
      onDragLeave: () => setOverKey((current) => (current === overId ? undefined : current)),
      onDrop: (event: React.DragEvent) => {
        event.preventDefault();
        const dropped = dragKey;
        setDragKey("");
        setOverKey(undefined);
        if (dropped && drag.canDrop(dropped, target)) drag.onDrop(dropped, target);
      },
    };
  }

  return (
    <div>
      {drag && dragKey && (
        <div
          className={cn(
            "sticky top-0 z-10 mb-1 rounded-md border border-dashed border-border bg-background px-2 py-1 text-xs text-muted-foreground",
            overKey === null && "border-primary bg-primary/10 text-foreground",
          )}
          {...dropProps(null, null)}
        >
          {drag.topLabel}
        </div>
      )}
      <ul role="tree" className="flex flex-col">
        {rows.map((row, index) => {
          const isSelected = row.kind === "node" && row.key === selectedKey;
          const hint = hintFor(row);
          return (
            <li
              key={row.key}
              role="treeitem"
              aria-level={row.depth + 1}
              aria-expanded={row.hasChildren ? row.isExpanded : undefined}
              aria-selected={row.kind === "node" ? isSelected : undefined}
              draggable={!!drag && row.kind === "node"}
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = "move";
                event.dataTransfer.setData("text/plain", row.key);
                setDragKey(row.key);
              }}
              onDragEnd={() => {
                setDragKey("");
                setOverKey(undefined);
              }}
              {...dropProps({ key: row.key, kind: row.kind }, row.key)}
              className={cn(
                "flex items-center rounded-md",
                isSelected && "bg-muted",
                overKey === row.key && "bg-primary/10 ring-1 ring-primary",
                dragKey === row.key && "opacity-50",
              )}
              style={{ paddingLeft: `${row.depth * 1}rem` }}
            >
              {row.hasChildren ? (
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label={row.isExpanded ? "Collapse" : "Expand"}
                  onClick={() => onToggle(row.key)}
                  className="shrink-0 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  {row.isExpanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                </button>
              ) : (
                <span className="size-6 shrink-0" />
              )}
              <button
                type="button"
                ref={(element) => {
                  if (element) buttons.current.set(row.key, element);
                  else buttons.current.delete(row.key);
                }}
                tabIndex={row.key === tabStopKey ? 0 : -1}
                onClick={() => (row.kind === "header" ? onToggle(row.key) : onSelect(row.key))}
                onKeyDown={(event) => handleKeyDown(event, row, index)}
                className={cn(
                  "flex min-w-0 flex-1 items-baseline justify-between gap-2 rounded-md px-1 py-1 text-left text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
                  isSelected && "font-medium",
                  row.kind === "header" && "font-semibold",
                  row.retired && "text-muted-foreground",
                )}
              >
                <span className="truncate">
                  {row.label}
                  {row.retired ? " (retired)" : ""}
                </span>
                {hint && <span className="shrink-0 text-xs font-normal text-muted-foreground">{hint}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
