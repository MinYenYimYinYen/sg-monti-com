import { useEffect, useRef } from "react";
import { cn } from "@/style/utils";

type SelectableListProps = {
  items: { key: string; label: string; hint?: string }[];
  selectedKey: string;
  onSelect: (key: string) => void;
  emptyText: string;
};

/**
 * A plain list with one highlighted row, shared by the three manage tabs. When the selection changes
 * the row scrolls into view, so a pick made elsewhere is never hidden in a long list.
 */
export function SelectableList({ items, selectedKey, onSelect, emptyText }: SelectableListProps) {
  const selectedRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    selectedRef.current?.scrollIntoView({ block: "nearest" });
  }, [selectedKey]);

  if (items.length === 0) return <p className="p-2 text-sm text-muted-foreground">{emptyText}</p>;
  return (
    <ul className="flex flex-col">
      {items.map((item) => (
        <li key={item.key}>
          <button
            ref={item.key === selectedKey ? selectedRef : undefined}
            type="button"
            aria-current={item.key === selectedKey}
            onClick={() => onSelect(item.key)}
            className={cn(
              "flex w-full items-baseline justify-between gap-2 rounded-md px-2 py-1 text-left text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
              item.key === selectedKey && "bg-muted font-medium",
            )}
          >
            <span>{item.label}</span>
            {item.hint && <span className="shrink-0 text-xs font-normal text-muted-foreground">{item.hint}</span>}
          </button>
        </li>
      ))}
    </ul>
  );
}
