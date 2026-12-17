export type ComboboxOption = { value: string; label: string; hint?: string };

/**
 * The options whose label (or hint) contains every word typed, in any order and any case, so
 * "truck 8" and "8 truck" both find "Truck 8". An empty query keeps everything, in the given order.
 */
export function filterOptions(options: ComboboxOption[], query: string): ComboboxOption[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return options;
  return options.filter((option) => {
    const text = `${option.label} ${option.hint ?? ""}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
}
