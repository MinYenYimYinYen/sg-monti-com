# Credit card transaction entry and posting: overview

Refactor of `/qbo/importCCTxn`. Splits the work in two: cardholders categorize their own transactions (`/qbo/ccTxnEntry`), and the accountant reviews, edits and posts (the refactored `importCCTxn` pages). Hard rules: only the posting op writes expenses to QuickBooks, and a cardholder never creates a vendor or an account in live data.

> **Agents:** read this file first in every conversation. Read other planning files only when the table at the bottom says to.
> Before ending a conversation, update "Where we left off" (rewrite, do not append) and the workflow checkboxes.
> `src/app/qbo/planning/qboPlan.md` is the QBO-wide plan. Where it conflicts with these files on the import feature, these files win (its "Post tab stays" decision is superseded, see the dated note there).

## Goal

The accountant uploads card CSVs. Each cardholder gets a notification and categorizes their own transactions (vendor and account), or flags what they cannot answer. The accountant sees everything on one review-and-post page: maps what is unmapped, edits what is mapped, ignores what will be handled in QuickBooks directly, and posts the rest. Desktop use.

## Modules (planned)

> **Agents:** read `01_dataRequirements.md` before changing or implementing any module below.

| Module | Responsibility |
|---|---|
| `src/app/qbo/importCCTxn` (existing, refactored) | CSV import, stored rows, shared merchant mappings, skip rules, and the accountant's review-and-post page. Knows nothing about the cardholder page. |
| `src/app/qbo/ccTxnEntry` (new) | The cardholder page, `getMyOpenRows`, the narrow save op for entries, and the `myUnmappedRows` selector. Imports `importCCTxn`; nothing imports it. |
| Shared row component | One row component for mapping and editing, used by both pages. Lives in `importCCTxn/_components` for now (confirmed, answer A14 in `02_openQuestions.md`). |
| Notification section | A section in `src/components/navBar/notifications/` with its own loader and count, linking to `/qbo/ccTxnEntry`. |

Not a data module: `myUnmappedRows` (derived from the caller's open rows, the merchant mappings and the card assignments).

## Workflow and status

Mark `[x]` when done. Detail only the next step or two.

- [x] 1. Planning folder and decisions (this folder)
- [x] 2. Permissions: new card-entry group, `ccTransactionEntries` (read, write, delete). Built, not tsc checked, nothing gated by it yet. Bundle update is the user's.
- [x] 3. Row data: optional `entryFlag` on `ImportRow`, optional mapping fields, `dismissed` status, `getOpenRows` stops loading skipped rows, unresolved flag blocks posting in the pre-flight. Built, not tsc checked, IDE tools were down. Nothing writes `dismissed` or `entryFlag` yet (steps 5, 7 and 9).
- [x] 4. Shared row component (extracted from `MapRowLine` and its pickers), session-only ignore toggle, partial save. Built, not tsc checked. The cardholder page's slots are not built yet (step 7).
- [x] 5. Review-and-post page (Map and Post merged, no date range, "Post N, dismiss M"). Built at `/qbo/importCCTxn/review`, not tsc checked, not tried by hand. The old Map and Post routes still exist but are out of the tabs (see `90_cleanupPhase.md`).
- [x] 6. Picker X: remove a suggestion (accountant gate, confirm dialog). Built, not tsc checked, not tried by hand.
- [x] 7. Entry page `/qbo/ccTxnEntry`: `getMyOpenRows`, narrow save op, `myUnmappedRows`. Built, not tsc checked, not tried by hand. No help flow yet (step 9), so a cardholder cannot say "I do not know".
- [x] 8. Notification section. Built, not tsc checked, not tried by hand.
- [x] 9. Help flow: cardholder flags, accountant's "needs your input" group, vendor creation hand-off. Built, not tsc checked, not tried by hand.
- [ ] 10. Cleanup (only when the user says so, see `90_cleanupPhase.md`)

## Where we left off

**Do first:**
1. The user adds `ccTransactionEntries` (and the read-only `qboVendors.read`, `qboAccounts.read`, `ccMerchantMappings.read`) to a cardholder bundle in Users and Bundles (`/permission/users`). A new resource is in no bundle, so only superusers hold it until then.
2. Steps 1 to 9 are built. Next is the user's end-to-end test of the Review page, the cardholder page, the notification and the help flow. Until it passes: no entry in `NavMenu.tsx`, and the old Map and Post tabs stay. After it: the cleanup (step 10), only when the user says so (`90_cleanupPhase.md`), then tests and `npx tsc --noEmit`, which the user deferred to the end.

**Latest handoff (2026-12-11, seventh pass): step 9 built** (answers A23 to A26).
- Data: `EntryFlagReason` `itemPurchase` is now `inventoryPurchase`. `entryFlag.note` is gone (type, model, labels, `RowEntryInfo`): the row's single `cardholderNote` is the note, required for the reason `other` (`FLAG_REASON_NEEDING_NOTE`), optional otherwise. New `CARDHOLDER_FLAG_REASONS` (what a cardholder may choose: `unknownVendor`, `unknownCategory`, `inventoryPurchase`, `other`; `unexpectedVendor` stays automatic) in `importCCTxn/types/ImportRowTypes.ts`. Wording is in `importCCTxn/_lib/importEntryFlagLabels.ts` (`entryFlagReasonLabels` for the accountant, `cardholderFlagChoiceLabels` for the cardholder: "I don't know the vendor", "I don't know the category", "Inventory purchase", "Other (tell us in the note)").
- Cardholder (`ccTxnEntry/`): a "Need help?" dropdown on every row (`_components/EntryHelpPicker.tsx`, the `Select` component; "No help needed" withdraws). `RowEntryChange` and the draft carry `flagReason` (a reason sets the flag, `null` withdraws it). `planFlagWrite` in `_lib/ccTxnEntryPlanUtils.ts` decides the write: an explicit choice wins over the automatic `unexpectedVendor`, and withdrawing never removes the automatic flag. The server refuses a reason that is not a cardholder choice and `other` with no note (`isFlagMissingNote`); the page shows the same message, turns the note field required, and keeps Save off (`rowIdsMissingNote`, `canSave`). `clearMyEntry` leaves an `unexpectedVendor` flag alone. A row with a help choice is not counted as waiting (so not in the notification count) and shows no green check.
- Accountant (`importCCTxn/`): `DecisionDraft.resolvedFlagRowIds` (saved on Save, unlike ignoring), `setFlagResolved`, and on the row view `hasOpenFlag`, `isFlagResolved`, `canResolveFlag`. A Resolve (or Undo resolve) button sits beside Ignore on a flagged row, enabled when a vendor and an expense account are filled in with no problem. A resolved row counts as ready; an open flag does not. `SaveDecisionsParams.resolveFlagRowIds` is applied by `resolveFlags` in `importDecisionServer.ts` after the mappings and row accounts, and `resolveImportRowFlag` (`importRowAccessServer.ts`) clears the flag only for a pending or failed row whose stored data gives it a vendor and an account (so it can never hide a row that cannot post). A flag resolved in the draft shows struck through until saved.
- Review page: flagged rows are listed first under "Needs your input (N)" (`splitRowsNeedingInput`, `importDecisionSelect.reviewGroups`). The split reads the stored flag, so a row moves to the main list after a save clears it, not while you work. The New vendor "+" button is solid (stronger) on an `unknownVendor` row, with a tooltip saying so; the dialog already offers the existing vendor if the name exists. Inventory purchases: Ignore, and they are dismissed on the next post run.
- Not done: a cardholder cannot create a vendor (A25). `suggestedBySaId` (question 8) is still waiting for the pages to be tried.

**Sixth pass, step 8 built** (answer A22). Under `src/components/navBar/notifications/`, following the existing card-complaints section:
- `CcTxnEntryLoader.tsx` (mounted beside the popover trigger in `NotificationsPopover`, so the count stays current while the tray is closed) loads the caller's rows and the saved merchant mappings through `useCcTxnEntry({ autoLoad: true, isQuiet: true })`. `isQuiet` is a new option that turns off the loading overlay, because this runs on every page. It sits inside two `GatedPanel renderNull` gates: `ccTransactionEntries.read` and `ccMerchantMappings.read`.
- `CcTxnEntryNotice.tsx` is the section body: the count, a sentence, and a link to `/qbo/ccTxnEntry` (it closes the tray on click). `ccTxnEntryWording.ts` has the headline text. `NotificationsPopover.tsx` adds the section "Credit Card Transactions" (gated by the same two reads), and `ccTxnEntrySelect.myUnmappedCount` is added to the badge total.
- The count is rows still missing a vendor or an account in saved data. A row the cardholder has flagged for help is not counted. The count is read when the tray mounts and after a save on the page. It is not refreshed in the background, so a row the accountant posts only leaves the count on the next page load.
- Anyone who holds `ccTransactionEntries.read` and `ccMerchantMappings.read` and has no card assigned (for example the accountant) gets zero, so the section stays hidden for them.
- Not done on purpose: no entry in `NavMenu.tsx` (the user's rule).

**Fifth pass, step 7 built** (answers A20, A21). All new files under `src/app/qbo/ccTxnEntry/`, plus one line in `src/store/reducers/index.ts` (`ccTxnEntry`):
- Page `/qbo/ccTxnEntry`: own `layout.tsx` (gated by `ccTransactionEntries.read`, outside importCCTxn's layout; deps hook loads accounts, vendors and the caller's rows, not customers or employees), `page.tsx`, `_components/` `EntryPanel`, `EntrySaveBar`, `EntryRowLine`, `EntryVendorPicker`, `EntryAccountPicker`. The row uses the shared `TxnRowLayout` with its own slots and state, and none of the accountant's controls. A note box (`cardholderNote`, answer A16) is on every row. No X on suggestions (accountant only). Vendor and account lists come from `qboVendors.read` and `qboAccounts.read` as is (A20).
- Ops (`api/CcTxnEntryContract.ts`, `api/route.ts`, `createQboRpcHandler`): `getMyOpenRows` (`ccTransactionEntries.read`; pending charges on cards assigned to the verified caller, mapped and unmapped, A21), `saveMyEntries` (`.write`), `clearMyEntry` (`.delete`; clears the row's own account, flag and note, never a mapping). Ownership is decided on the server from the card assignments (`_lib/ccTxnEntryServer.ts`, `loadVerifiedCaller`), never from the request. A row that is not the caller's reads as "not yours to change".
- Save rules (`_lib/ccTxnEntryPlanUtils.ts`, applied by `_lib/ccTxnEntrySaveServer.ts`): a pick fills a missing vendor or default account on the shared mapping of the row's merchant (created if new, with no confirmed descriptions, A9), using atomic "only if still missing" updates, so it never replaces a vendor and two people cannot overwrite each other. A vendor that differs from the saved one is stored as an `unexpectedVendor` flag on the row (A7), and the cardholder still sees their own pick (A11). An account that is the mapping's default needs no row account; any other is stored on the row. The note is trimmed; empty clears it. Rows are written only while still `pending`.
- State: `ccTxnEntrySlice` (`myOpenRows`, `drafts`, save status and failures), `ccTxnEntrySelect` (`entryView`, `displayRowIds`, `myUnmappedRows`, `myUnmappedCount`, `rowChanges`, `canSave`), `useCcTxnEntry`. A save reloads the merchant mappings, so every row of the merchant then shows the saved value. A row with a help flag is not counted in `myUnmappedRows`. `myUnmappedCount` is what step 8's badge reads.
- The cardholder's bundle needs `ccTransactionEntries` (read, write, delete) plus `qboVendors.read`, `qboAccounts.read` and `ccMerchantMappings.read`. Without `ccMerchantMappings.read` the page still loads rows but shows no saved merchants (and a refusal toast).
- Known limits: two people filling the same new merchant at the same instant can still race on the mapping's creation (the unique index makes one of them fail with a duplicate-key error, and a retry succeeds). No unsaved-changes guard on leaving the page. The accountant's Review page shows a cardholder's note and any flag through `RowEntryInfo`, but there is no "accept or reject the flag" action yet (step 9).

**Fourth pass, step 6 built** (answers A18, A19). Under `src/app/qbo/importCCTxn/`:
- The X appears on a suggestion in the vendor and account pickers, for users holding `ccMerchantMappings.delete` only. In the vendor picker only suggestions that a saved mapping produced get one; name matches from the vendor list do not (A3). Every account suggestion comes from a saved mapping, so every one gets one. `OptionPicker` takes `removableIds` and `onRemoveAction`, and shows the X only in the "Suggested" section.
- It clears one half (A18): the vendor (which also empties that mapping's confirmed descriptions), or the default account, or one of the "other accounts". It acts on the row's own merchant mapping and every look-alike merchant's mapping (same `buildMerchantSuggestionKey`) that holds the suggestion (A19). A mapping left with no vendor, default account or other accounts is deleted.
- Server: new op `clearMappingPart` (`{ merchantKey, part: "vendor" | "account", id }`, gated by `ccMerchantMappings.delete`). `_lib/importMappingClearServer.ts` uses targeted `$unset` and `$pull` (never a whole-document write, so posting's atomic `$addToSet` is safe), and its delete re-checks the mapping is still empty. Pure logic in `_lib/importMappingClearUtils.ts` (`findMappingsHolding`, `applyClear`, `buildClearUpdate`, `describeSuggestionClear`). It never touches a row, so a row's own `accountId` stays.
- UI: `ClearSuggestionDialog` lists the merchants affected, which mappings would be deleted, and how many open rows lose a filled-in value. The slice replaces the saved mappings and drops the deleted ones from the server's answer.
- `deleteMerchantMapping` is now unused: logged in `90_cleanupPhase.md`.
- The old Map and Post tabs are back beside "Review (new)", per the user's rule above.

**Third pass, step 5 built** (answer A17: one list of pending, failed, unknown and posting rows). Under `src/app/qbo/importCCTxn/`:
- New tab "Review (new)" (`review/page.tsx`, `_components/ReviewPanel.tsx`) sits beside the Map and Post tabs in `layout.tsx`, which stay until Review is tested. `ReviewRowLine` picks `MapRowLine` (pending, failed; failed rows show the last failure message) or `StuckRowLine` (unknown, posting: only Look in QuickBooks). `MapSaveBar` takes a `runSlot`, filled with `ReviewRunButton`.
- Run = "Post N, dismiss M". `ReviewRunButton` (disabled while the draft has unsaved changes, because the server posts stored data) calls `previewRows` with the ready rows and remembers the ignored ones (`importPost.runDismissRowIds`). `RowsConfirmDialog` shows the preview (`RowsPreviewNotes`), and its button calls `postRows({ rowIds, dismissRowIds })`. Pure logic: `_lib/importReviewRunUtils.ts` (`planReviewRun`, `collectReadyRowIds`, `describeRunButton`, status helpers).
- A row is in the run only when it is ready (vendor, account, no problem, no `entryFlag`), not ignored, and a charge. A not-ready row is left alone, never blocked, so a finished part of a month posts while another part is still open.
- Server: new op `previewRows` (`ccExpensePlans.read`); `postRows` takes optional `dismissRowIds` (still `qboExpensePostings.write`). `postRows` dismisses first (`dismissImportRows`: only pending or failed rows, never a row also being posted), then posts, and returns `dismissedCount` (new on `PostRowsResult`, shown on `PostRunResults`). A run may be dismiss-only.
- Selectors: `importRowSelect.editableRows` (pending, failed) now feeds the draft views, row map, save payload and display order; `reviewRows` (all four statuses) feeds the page. `importDecisionSelect.reviewDisplayRowIds`, `reviewRow`, `runPlan`. A row with an `entryFlag` is never `isReady`.
- The date-range code (`previewBatch`, `BatchPostCard`, `BatchConfirmDialog`, `validateBatchRange`, `summarizeBatchPreview`) is kept for the old Post tab only.

**Second pass, step 4 built.** Under `src/app/qbo/importCCTxn/`:
- `_components/TxnRowLayout.tsx` is the shared row component (layout only: check, transaction, amount, then vendor, account, action and notes slots). `MapRowLine` now uses it. The cardholder page fills the same slots with its own pickers and state in step 7. It must not reuse `MapRowVendorPicker`/`MapRowAccountPicker` as they are: those read the accountant's draft (`importDecisionSelect`).
- Session-only ignore replaces the per-row skip. `DecisionDraft.skippedRowIds` is now `ignoredRowIds` (`setRowIgnored`, `isIgnored`, `ignoreSource` on the row view). It is never sent on Save and does not count as a draft change. Discard and a successful save keep it (`discardPicksFromDraft`). An ignored row's pickers are disabled (`OptionPicker` has a `disabled` prop). The row button says Ignore and Restore.
- `SaveDecisionsParams` no longer has `skippedRowIds`. Save is allowed with rows still not ready (`selectCanSave` needs only something to save). `MappingDecision.vendorId` and `defaultAccountId` are optional, so a half-mapping saves.
- `RowEntryInfo.tsx` shows the cardholder's note (`ImportRow.cardholderNote`, answer A16) and `entryFlag` on the accountant's row. `_lib/importEntryFlagLabels.ts` holds the reason wording (placeholder wording, settle it in step 9).
- Nothing yet writes `dismissed`: step 5 does it on a confirmed post run. Until then an ignored row only dims and is forgotten on reload.

**Earlier handoff, step 3 built.** Changes, all under `src/app/qbo/importCCTxn/` unless noted:
- `ImportRow`: new status `dismissed`, optional `entryFlag` (`EntryFlag`, `ENTRY_FLAG_REASONS` in `types/ImportRowTypes.ts`), and the model carries both.
- `getOpenRows` (`loadOpenImportRows`) no longer loads `skipped` rows. The `commitImport` reducer also leaves skipped rows out of `openRows`, so the browser matches a reload. The skipped-row selectors and Restore UI are now empty or dead: logged in `90_cleanupPhase.md`.
- `MerchantMapping`: `vendorId` and `defaultAccountId` are optional in the type and model (answer A15). `validateMerchantMapping` wants at least one. `storeMerchantMapping` takes both as optional and leaves an omitted part alone (an omitted vendor keeps the confirmed list). `confirmMerchant` only updates a mapping that has a vendor. Suggest, account and post-context helpers tolerate a missing part. The Map tab's draft logic treats a half-mapping with no default account like an unmapped family.
- Pre-flight: `checkRowReadyToPost` (the one place both `assembleCheckInput` and `buildCheckInput` end) blocks a row with an `entryFlag`, and reports a missing vendor or expense account in its own words.
- `src/permission/groups/cardEntry.ts` now has a description.

Not tsc checked: the IDE tools (`ide_*`) dropped their connection during the work, so there were no diagnostics. Not tried by hand. No tests were written (none asked for). Existing tests in `src/__tests__/qbo/importCCTxn/` may need a look: `makeMapping` in `importTestHelpers.ts` and the `checkRowReadyToPost` messages. Nothing writes `dismissed` or `entryFlag` yet.

**Awaiting the user:** the end-to-end test (see "Do first"). Also question 8 (is `suggestedBySaId` needed? The user chose to try the empty-`confirmedMerchants` signal first, so this waits until the pages are tried).

## Rules

- The old Map and Post tabs stay until the Review page has been tested end to end. No entry is added to `src/components/navBar/NavMenu.tsx` for Review or `/qbo/ccTxnEntry` until then (user, 2026-12-11). The rule is about `NavMenu.tsx` only: the nav bar's notification may link to `/qbo/ccTxnEntry` (user, 2026-12-11, answer A22).
- Plan in phases. Do not plan later steps in detail early.
- Follow `AGENTS.md` and its skills.
- Keep this file short. Put detail in other planning files.
- A shared type change (optional mapping fields, `ImportRow` additions) ends with a reminder to run `npx tsc --noEmit`.

## Other planning docs (read only when stated)

| File | Read when |
|---|---|
| `01_dataRequirements.md` | Before changing or implementing any module above, and when planning anything touching its data, deletion or access |
| `02_openQuestions.md` | Before building a piece that an open question names under "Settle in" |
| `90_cleanupPhase.md` | When leaving anything old behind (add a line), and when the user says it is time to remove the old code |