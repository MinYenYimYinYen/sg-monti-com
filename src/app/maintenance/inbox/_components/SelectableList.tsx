import { cn } from "@/style/utils";

type SelectableListProps = {
  items: { key: string; label: string }[];
  selectedKey: string;
  onSelect: (key: string) => void;
  emptyText: string;
};

/** A plain list with one highlighted row, shared by the three manage tabs. */
export function SelectableList({ items, selectedKey, onSelect, emptyText }: SelectableListProps) {
  if (items.length === 0) return <p className="p-2 text-sm text-muted-foreground">{emptyText}</p>;
  return (
    <ul className="flex flex-col">
      {items.map((item) => (
        <li key={item.key}>
          <button
            type="button"
            aria-current={item.key === selectedKey}
            onClick={() => onSelect(item.key)}
            className={cn(
              "w-full rounded-md px-2 py-1 text-left text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
              item.key === selectedKey && "bg-muted font-medium",
            )}
          >
            {item.label}
          </button>
        </li>
      ))}
    </ul>
  );
}
