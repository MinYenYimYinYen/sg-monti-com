const FOCUSABLE = 'input, select, textarea, button, a[href], [tabindex]:not([tabindex="-1"])'

/**
 * Moves focus to the next (or previous) tabbable element after `from`, as a Tab press would. Used by
 * pickers that open a popup in a portal, where a real Tab would land outside the form.
 */
export function focusAdjacent(from: HTMLElement, step: 1 | -1) {
  const tabbable = Array.from(document.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => !el.hasAttribute("disabled") && el.offsetParent !== null && !el.closest("[data-radix-popper-content-wrapper]"),
  )
  tabbable[tabbable.indexOf(from) + step]?.focus()
}
