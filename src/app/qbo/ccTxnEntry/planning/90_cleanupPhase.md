# Cleanup phase

Old things left behind by the refactor. Add a line whenever something is left behind. Act on this only when the user says it is time.

**Gate (the user, 2026-12-11):** nothing below is removed until the new Review page (`/qbo/importCCTxn/review`) has been tested end to end and is working. The old Map and Post tabs stay in the layout beside "Review (new)" until then. No entry is added to `src/components/navBar/NavMenu.tsx` for Review or `/qbo/ccTxnEntry` until that testing is done. (The nav bar's notification may link to `/qbo/ccTxnEntry`: that is not `NavMenu.tsx`, answer A22.)

> **Agents:** read this when leaving anything old behind (add a line), and when the user says it is time to remove the old code.

## Checklist

- [ ] `importCCTxn/_components/SkippedRowsSection.tsx` and the Restore flow (skipped rows are no longer loaded or restorable)
- [ ] Manual `setRowSkip` op and `setImportRowSkip` (replaced by the session-only ignore plus dismiss on post). Check what the always-skip rule path still needs before removing anything.
- [ ] `importCCTxn/_components/BatchPostCard.tsx` and `validateBatchRange` in `_lib/importBatchPlanUtils.ts` (the date range is gone)
- [ ] `previewBatch` date-range params and the code that filters rows by date
- [ ] The Map tab page, `MapPanel`, `MapSaveBar`, and the Post tab page and `PostPanel`, once the merged review-and-post page replaces them. Update the `TABS` in `importCCTxn/layout.tsx`.
- [ ] `PostRowLine`, `RowAccountPicker` and `ConfirmMerchantCheckbox` (the Post tab's immediate-save controls that overlap the Map tab)
- [ ] `deleteMerchantMapping` op, thunk, hook action and slice case. The picker X now uses `clearMappingPart` (one half of a mapping), so nothing calls it. Keep it only if a "delete this merchant's mapping" button is wanted.
- [ ] `upsertMerchantMapping` op (no screen calls it; the whole-list write conflicts with posting's atomic updates)
- [ ] Skipped-row selectors in `importRowSelect.ts` (`skippedRows`, `restorableSkippedRows`, `autoSkippedCount`), `isRestorableSkip` and `countAutoSkipped` in `_lib/importSkipUtils.ts` and their tests. `getOpenRows` no longer loads skipped rows, so after a reload they are always empty; only rows skipped in the current session show.
- [ ] `ImportRowStatus` `skipped` handling in `setImportRowSkip` (it still accepts a `skipped` row to restore it, which nothing can reach after a reload).
- [ ] The `map/page.tsx` and `post/page.tsx` routes and `MapPanel`, `PostPanel`, and the "Map" and "Post" entries in `TABS`. Rename "Review (new)" to "Review" at the same time. Only after the gate above.
- [ ] `previewBatch` op, `previewBatch` in `importPostLookupServer.ts`, `BatchPreview`, `summarizeBatchPreview`, `pickRowsInRange`, `closeBatchPreview` and `batchPreview` state in the post slice, plus their tests. `summarizeRowsPreview` is the one to keep.
- [ ] `PostConfirmDialog`, `previewPost` and the single-row `postRow`, if the Review page never offers a single-row post (it does not today).
- [ ] The `isReady` check for the Map tab's old "every row must be ready" rule is gone; `selectProgress`'s `notReadyRowCount` is now only a display number.
- [ ] The old Map tab (`MapPanel`) also shows the Resolve button and flags, because it shares `MapRowLine`, but it has no "Needs your input" group. It goes with the old tabs.
- [ ] `MapRowLine` (and `MapPanel`, `MapSaveBar`) keep their names though the page they belong to will be the merged review-and-post page. Rename when the old pages go.
- [ ] `qboPlan.md`: the "Post tab stays" paragraph and the role wording (office and admin) once the permission group exists. Strike through with a dated pointer, never delete silently.