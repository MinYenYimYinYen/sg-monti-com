"use client"

import * as React from "react"
import { Check, ChevronsUpDown, X } from "lucide-react"

import { cn } from "@/style/utils"
import { filterOptions, type ComboboxOption } from "@/style/components/filterOptions"
import { focusAdjacent } from "@/style/components/focusAdjacent"
import { Popover, PopoverContent, PopoverTrigger } from "@/style/components/popover"
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/style/components/command"

const CREATE_VALUE = "__create__"

type ComboboxProps = {
  options: ComboboxOption[]
  /** The chosen option's value, or "" for none. */
  value: string
  onChange: (value: string) => void
  placeholder?: string
  searchPlaceholder?: string
  /** Shows a clear button while something is chosen. */
  allowClear?: boolean
  /**
   * Adds a last row, `Add "typed text"…`, while the typed text matches no option exactly. It runs
   * with the typed text and resolves the new option's value, or null if it could not be made. Only
   * Enter or a click runs it: Tab never creates anything.
   */
  onCreate?: (text: string) => Promise<string | null>
  /** Replaces the word match that narrows the list, for options that are not plain words (paths). */
  filter?: (options: ComboboxOption[], query: string) => ComboboxOption[]
  /** Whether the typed text offers the add row. By default: when no option's label equals it. */
  shouldCreate?: (typed: string) => boolean
  /** When true for the typed text, Enter runs `onCreate` instead of picking the highlighted row. */
  createOnEnter?: (typed: string) => boolean
  /** Runs each time the list opens, by click or keyboard. */
  onOpen?: () => void
  /**
   * Opens with the chosen option's label typed in, highlighted and selected, so typing replaces it. For
   * options whose label is also how they are typed (paths). Tab straight through leaves the choice alone.
   */
  prefillChosen?: boolean
  disabled?: boolean
  id?: string
  className?: string
}

/**
 * A searchable single choice: a button that opens a filtered list. Typing narrows the list (every
 * word must match, see `filterOptions`), arrows move, Enter picks, Esc closes. Tab takes the
 * highlighted option when something was typed, then moves on to the next field, so the keyboard
 * path through a form never needs the mouse.
 */
export function Combobox({
  options,
  value,
  onChange,
  placeholder = "Select...",
  searchPlaceholder = "Type to search...",
  allowClear = false,
  onCreate,
  filter = filterOptions,
  shouldCreate,
  createOnEnter,
  onOpen,
  prefillChosen = false,
  disabled = false,
  id,
  className,
}: ComboboxProps) {
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState("")
  const [active, setActive] = React.useState("")
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const tabbedAway = React.useRef(false)
  /** The text the list opened with, while it is still there untouched. */
  const prefilled = React.useRef("")

  const visible = filter(options, query)
  const chosen = options.find((option) => option.value === value)
  const typed = query.trim()
  const canCreate =
    !!onCreate &&
    typed !== "" &&
    (shouldCreate
      ? shouldCreate(typed)
      : !options.some((option) => option.label.trim().toLowerCase() === typed.toLowerCase()))

  function close() {
    setOpen(false)
    setQuery("")
    prefilled.current = ""
  }

  function handleOpenChange(next: boolean) {
    if (!next) {
      close()
      return
    }
    setOpen(true)
    onOpen?.()
    if (prefillChosen && chosen) {
      prefilled.current = chosen.label
      setQuery(chosen.label)
      setActive(chosen.value)
    }
  }

  function pick(next: string) {
    onChange(next)
    close()
  }

  async function create() {
    const created = await onCreate?.(typed)
    if (created) pick(created)
  }

  function handleKeyDown(event: React.KeyboardEvent) {
    if (event.key === "Enter" && canCreate && createOnEnter?.(typed)) {
      // Stops cmdk from picking the highlighted row: this text names something that does not exist.
      event.preventDefault()
      void create()
      return
    }
    if (event.key !== "Tab") return
    event.preventDefault()
    const highlighted = visible.find((option) => option.value === active)
    if (query.trim() !== "" && query !== prefilled.current && highlighted) onChange(highlighted.value)
    tabbedAway.current = true
    close()
    if (triggerRef.current) focusAdjacent(triggerRef.current, event.shiftKey ? -1 : 1)
  }

  return (
    <div className={cn("flex items-center gap-1", className)}>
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
            <span className={cn("truncate", !chosen && "text-muted-foreground/70")}>
              {chosen ? chosen.label : placeholder}
            </span>
            <ChevronsUpDown className="size-4 shrink-0 opacity-50" />
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="w-(--radix-popover-trigger-width) min-w-56 p-0"
          onOpenAutoFocus={(event) => {
            // The prefilled text is selected, so the first key typed replaces it.
            if (!prefilled.current) return
            event.preventDefault()
            inputRef.current?.focus()
            inputRef.current?.select()
          }}
          onCloseAutoFocus={(event) => {
            // After Tab, focus has already moved on; do not pull it back to the button.
            if (tabbedAway.current) event.preventDefault()
            tabbedAway.current = false
          }}
        >
          <Command shouldFilter={false} value={active} onValueChange={setActive} onKeyDown={handleKeyDown}>
            <CommandInput ref={inputRef} value={query} onValueChange={setQuery} placeholder={searchPlaceholder} />
            <CommandList>
              <CommandEmpty>Nothing matches.</CommandEmpty>
              {visible.map((option) => (
                <CommandItem key={option.value} value={option.value} onSelect={() => pick(option.value)}>
                  <Check className={cn("size-4", option.value === value ? "opacity-100" : "opacity-0")} />
                  <span className="truncate">{option.label}</span>
                  {option.hint && <span className="ml-auto text-xs text-muted-foreground">{option.hint}</span>}
                </CommandItem>
              ))}
              {canCreate && (
                <CommandItem value={CREATE_VALUE} onSelect={create}>
                  <span className="truncate">Add &quot;{typed}&quot;…</span>
                </CommandItem>
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {allowClear && chosen && !disabled && (
        <button
          type="button"
          aria-label="Clear"
          onClick={() => onChange("")}
          className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          <X className="size-4" />
        </button>
      )}
    </div>
  )
}
