"use client"

import * as React from "react"
import { Check, ChevronsUpDown, X } from "lucide-react"

import { cn } from "@/style/utils"
import { filterOptions, type ComboboxOption } from "@/style/components/filterOptions"
import { focusAdjacent } from "@/style/components/focusAdjacent"
import { Popover, PopoverAnchor, PopoverContent } from "@/style/components/popover"
import { Command as CommandPrimitive } from "cmdk"
import { Command, CommandEmpty, CommandItem, CommandList } from "@/style/components/command"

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
  disabled?: boolean
  id?: string
  className?: string
}

/**
 * A searchable single choice: a text box that opens a filtered list. The box shows the chosen
 * option's label, selected when the list opens, so typing replaces it (until then the whole list shows,
 * unless a custom `filter` reads the label as a path). Typing narrows the list (every word must match,
 * see `filterOptions`), arrows move, Enter picks, Esc closes. Tab takes the highlighted option when
 * something was typed, then moves on to the next field, so the keyboard path through a form never
 * needs the mouse.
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
  disabled = false,
  id,
  className,
}: ComboboxProps) {
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState("")
  const [active, setActive] = React.useState("")
  const inputRef = React.useRef<HTMLInputElement>(null)
  const anchorRef = React.useRef<HTMLDivElement>(null)
  /** Set when typing opened the list, so the typed text is not selected (the next key would replace it). */
  const skipSelect = React.useRef(false)
  /** The text the list opened with, while it is still there untouched. */
  const prefilled = React.useRef("")

  // The untouched label of the chosen option is not a search: show every option until the text changes.
  const untouched = prefilled.current !== "" && query === prefilled.current && filter === filterOptions
  const visible = untouched ? options : filter(options, query)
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
    if (chosen) {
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

  // On open the text in the box (the chosen option, if any) is selected, so typing replaces it.
  React.useEffect(() => {
    if (!open) return
    inputRef.current?.focus()
    if (!skipSelect.current) inputRef.current?.select()
    skipSelect.current = false
  }, [open])

  function handleKeyDown(event: React.KeyboardEvent) {
    if (!open) {
      if (event.key === "ArrowDown" || event.key === "Enter") {
        event.preventDefault()
        handleOpenChange(true)
      }
      return
    }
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
    close()
    if (inputRef.current) focusAdjacent(inputRef.current, event.shiftKey ? -1 : 1)
  }

  return (
    <div className={cn("flex items-center gap-1", className)}>
      <Command
        shouldFilter={false}
        value={active}
        onValueChange={setActive}
        onKeyDown={handleKeyDown}
        className="h-auto w-full flex-1 overflow-visible rounded-none bg-transparent"
      >
        <Popover open={open} onOpenChange={handleOpenChange}>
          <PopoverAnchor asChild>
            <div ref={anchorRef} className="relative">
              <CommandPrimitive.Input
                ref={inputRef}
                id={id}
                role="combobox"
                aria-expanded={open}
                disabled={disabled}
                autoComplete="off"
                value={open ? query : (chosen?.label ?? "")}
                onValueChange={(text) => {
                  if (!open) {
                    skipSelect.current = true
                    handleOpenChange(true)
                  }
                  setQuery(text)
                }}
                placeholder={open ? searchPlaceholder : placeholder}
                onFocus={(event) => event.currentTarget.select()}
                onClick={() => {
                  if (!open) handleOpenChange(true)
                }}
                className="flex h-9 w-full rounded-md border border-input bg-card px-3 pr-8 text-sm shadow-sm placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
              />
              <button
                type="button"
                tabIndex={-1}
                aria-label={open ? "Close list" : "Open list"}
                disabled={disabled}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => (open ? close() : (inputRef.current?.focus(), handleOpenChange(true)))}
                className="absolute inset-y-0 right-0 flex items-center px-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ChevronsUpDown className="size-4 opacity-50" />
              </button>
            </div>
          </PopoverAnchor>
          <PopoverContent
            align="start"
            className="w-(--radix-popover-trigger-width) min-w-56 p-0"
            onOpenAutoFocus={(event) => event.preventDefault()}
            onInteractOutside={(event) => {
              if (anchorRef.current?.contains(event.target as Node)) event.preventDefault()
            }}
          >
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
          </PopoverContent>
        </Popover>
      </Command>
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
