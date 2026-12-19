# Equipment maintenance: quick entry ideas

Ideas for speeding up Kevin's data entry. None are built. Read this when starting the quick-entry optimization.

## Function keys for field navigation

Idea (2026-12-17, user): bind function keys to jump straight to a field (F2 equipment, F3 part, F4 comment, and so on), so Kevin can enter an issue without Tab-walking or the mouse.

Things to settle before building:
- **Browser and OS conflicts.** F1 help, F3 find, F5 reload, F6 address bar, F10 menu, F11 fullscreen and F12 devtools all have default meaning. Overriding reload or devtools by default is unacceptable. Check whether the shop kiosk browser mode (fullscreen or app mode) frees some of them, and what the keyboard on the shop PC really has.
- **Never a mystery.** Show the key on the field label (a `kbd` chip; shadcn `kbd` is not installed yet) so nobody has to remember it.
- **Tab is the baseline.** Tab order must always work without any function key. Keys are a shortcut layer on top, never the only path.
- **Scope.** Bind keys only while the inbox form has focus, and release them elsewhere.
- Alternatives to compare: Alt+letter accelerators (underlined letter in the label), or a "/" key to open a field finder.

## An action menu on `@` (or right-click)

Idea (2026-12-17, user): typing `@` in a field opens a menu of actions (create, edit, retire) instead of inserting a mention, or a right-click Radix context menu, or both, where `@` just opens and focuses the same menu. `src/components/MentionEditor/` (Tiptap 3 with the suggestion plugin) already exists, and a suggestion's select handler can run any action without inserting anything, so this is possible there. On a plain textarea or the pickers, a keydown handler plus the `cmdk` Command popup does the same without a rich-text editor. No context-menu component is installed (add it with shadcn if wanted). The create dialog (`CreateDialog`, opened with `requestCreate`) and its saves in `useCreateOnTheFly` (`src/app/maintenance/inbox/`) can be opened from any menu. Revisit after trying the pickers and 5d.

## Already in place
- Part picker: type `Pump > Diaphragm > Hose Clamp` (the hint in the box); the list narrows by level and Enter creates what is missing (one dialog, all rows) or picks the exact part.
- Reopening a picker that has a choice (the target picker and each line's part picker) re-selects it in the manage panel and starts the search with the choice typed and selected, so typing replaces it and Esc, Tab or Enter on the untouched text keeps it.
- `Combobox` (`src/style/components/combobox.tsx`): typing filters, Enter picks, and Tab takes the highlighted option and moves on, so a field can be filled by typing and pressing Tab. It can also create (`onCreate`), by Enter or click only, which opens the dialog for parts.
- `TargetPicker`: two columns (Equipment, Equipment Classes) in one popup; Up/Down within a column (Down past the last row reaches the add row), Right at the end of the text or Left at its start changes column, Enter picks or opens the create dialog, Tab takes the highlighted row and moves on. `Truck 8 Spray Rig` is type, Enter, Enter: both pieces of equipment are made, the spray rig inside the truck.
