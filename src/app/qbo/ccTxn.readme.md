# Credit Card Transactions (import, review, post, cardholder entry)

Staff import bank CSV exports of company credit card transactions, decide a vendor and an expense account for each charge, and post them to QuickBooks Online (QBO) as purchases. Cardholders can categorize their own charges first, so the accountant starts from filled-in suggestions. This is the how-it-works doc: the rules, and the reasons behind them.

Two folders make up the feature:

- `src/app/qbo/importCCTxn/` is the import, review and posting module (the accountant's side).
- `src/app/qbo/ccTxnEntry/` is the cardholder's own page. It imports from `importCCTxn`. **`importCCTxn` never imports `ccTxnEntry`.**

## Hard rules

- **Only the posting op writes expenses to QBO.** Everything else (import, mapping, review, entry, dismiss) writes our own collections only.
- **A cardholder never creates a vendor or an account, and never replaces an existing vendor on a mapping.** A different vendor pick is recorded as a flag on the row for the accountant.
- **Posting posts stored data, never the browser draft.** The Run button is disabled while the Review draft has unsaved changes.
- **Anything unexpected is `unknown`, never `posted`.** An unknown row is settled by looking it up in QBO, never by retrying blind.
- **Posted rows are locked in the app.** Corrections happen in QBO.

## Where things are

| Path | Role |
|---|---|
| `importCCTxn/layout.tsx` | Tabs: Import, Review, Settings. Gated by `ccImportRows.read`. The only place `useImportCCTxnDeps` is called |
| `importCCTxn/page.tsx`, `_components/ImportPanel.tsx` | Import tab: pick a file, preview, commit |
| `importCCTxn/review/page.tsx`, `_components/ReviewPanel.tsx`, `ReviewRowLine`, `MapRowLine`, `MapSaveBar`, `ReviewRunButton`, `RowsConfirmDialog` | Review tab: map, flag, ignore, save, run |
| `importCCTxn/settings/page.tsx`, `_components/SettingsPanel.tsx` | Format accounts, card assignments, always-skip rules |
| `rows/` | Imported rows: slice, selectors, `getOpenRows`, `previewImport`, `commitImport` |
| `decisions/` | The Review draft (slice and selectors) and the one `saveDecisions` op |
| `post/` | `previewRows`, `postRows`, `reconcileRow` and the last-run state |
| `api/` | Merchant mapping, card assignment, format account and skip rule ops |
| `models/`, `types/` | Mongoose models and the types they implement |
| `_lib/` | Pure helpers (`*Utils.ts`) and server code (`*Server.ts`). Posting is `importPostServer.ts`, reconcile is `importReconcileServer.ts`, save is `importDecisionServer.ts` |
| `_lib/formats/` | One file per bank CSV format (`chaseFormat.ts`, `capitalOneFormat.ts`), registered in `importFormatRegistry.ts` |
| `ccTxnEntry/` | `page.tsx`, `layout.tsx`, `ccTxnEntrySlice/Select.ts`, `useCcTxnEntry.ts`, `api/`, `_components/Entry*`, `_lib/ccTxnEntry*` |
| `src/components/navBar/notifications/` | `CcTxnEntryLoader`, `CcTxnEntryNotice`, `ccTxnEntryWording`, and the section in `NotificationsPopover` |
| `src/permission/groups/accounting.ts`, `cardEntry.ts` | The capabilities (see Permissions) |
| `src/__tests__/qbo/importCCTxn/` | Tests for the pure helpers |

`TxnRowLayout` (in `importCCTxn/_components`) is a layout-only row with slots, shared by Review and the cardholder page.

## The flow

1. **Import.** The CSV is parsed in the browser (`_lib/importCsvParser.ts`), then the server re-derives everything. The import is all-or-nothing: every row of the file is stored with a status, so a transaction that appears in a CSV is always logged. It is blocked until every card (last 4 digits) in the file has an assigned cardholder.
2. **Review.** One list shows every open row, edited in a draft in Redux, saved with one Save (`saveDecisions`).
3. **Run.** The accountant previews what posting would send (`previewRows`), confirms, and `postRows` dismisses the ignored rows and posts the ready ones.
4. **Cardholder entry** runs in parallel: cardholders fill in vendors and accounts on their own rows, which become shared suggestions.

**There is no nav entry** for Review or `/qbo/ccTxnEntry` in `NavMenu.tsx` (only `/qbo/importCCTxn`). Cardholders reach their page from the notifications tray, which links to `/qbo/ccTxnEntry`. Adding a nav entry is a deliberate step for the user to take.

## Import rules

- **Formats are hardcoded**, each with a literal `formatId`. Detection is an exact match of the trimmed, case-sensitive header columns, order ignored. A near-miss header is rejected with the added and missing columns listed. An unknown header lists the columns it saw.
- **Chase:** `Sale` is a charge, `Payment` is a payment skip, `Return` is a refund skip, anything else stops the import. **Capital One:** Debit is a charge, Credit with category `Payment/Credit` is a payment, other Credit is a refund. Capital One dates are `YYYY-MM-DD` (strict `parseIsoDate`). Chase is assumed `MM/DD/YYYY` until a real Chase file is imported.
- **Payments and refunds are stored as `skipped` and never loaded again.** Refunds are handled by the user in QBO.
- **Duplicate detection.** Neither bank gives a transaction id, so a row's identity is a hash of its minimal columns, scoped by `formatId` (`_lib/importRowHash.ts`). `rowId = ${rowHash}:${occurrence}`. Identical rows within one file use multiplicity: if the file holds M and the database holds N, the M-N rows are new, and `occurrence` is the 1-based position within the file. A soft **possible duplicate** flag is set when a new row matches a stored row's card, amount and date but not its hash. It never blocks, and the user confirms it. It only compares against stored rows, never within one file.
- `dismissed` and `skipped` rows stay stored, so their hash still blocks a re-import.

## Row statuses

`ImportRowStatus`: `pending`, `skipped`, `dismissed`, `posting`, `posted`, `failed`, `unknown`.

- `getOpenRows` loads only `pending`, `failed`, `unknown` and `posting`. Review lists those four. Only `pending` and `failed` rows are editable and postable.
- Import creates `pending` rows, or `skipped` ones (payment, refund, confirmed duplicate, matching always-skip rule).
- `pending` or `failed` becomes `posting` through an atomic claim, then `posted`, `failed`, `unknown`, or back to `pending` when a whole-batch stop means the row was never sent.
- `pending` or `failed` becomes `dismissed` on a confirmed run, for ignored rows only, never for a row that is also being posted.
- `unknown` and `posting` rows only offer "Look in QuickBooks" (`StuckRowLine`). A row stuck in `posting` can only be looked up after 10 minutes (`STUCK_POSTING_MS`), because a younger one may still be in flight in another request.
- A failed row shows its last failure message (`postMessage`) and stays editable.

## Merchant mapping

A mapping remembers a vendor, a default expense account and "other" accounts for a merchant, shared by everyone (`ownerUserName: null`; the field is reserved for per-user mappings, which are not built).

- **The merchant key** (`_lib/importMerchantKey.ts`, `buildMerchantKey`) is the one normalization function: the description uppercased and whitespace-collapsed, with store numbers and reference codes dropped (`KWIK TRIP #109` and `KWIK TRIP #12` share a family). When unsure it **splits rather than merges**: a wrong merge puts a wrong vendor on a row, a wrong split costs one click. Open rows are re-keyed on load, and the pre-flight derives the key from the description, so a stale stored key cannot pick the wrong mapping. Known limit: about 1 in 19 random Amazon-style codes has no digit and becomes its own family. If the rules ever change, `confirmedMerchants` holds the descriptions needed to re-derive keys, and a change that merges families needs a read-only conflict report first.
- `vendorId` and `defaultAccountId` are both optional. **"Mapped" means both are present**, and posting needs both. A half mapping still pre-fills the part it has.
- `otherAccountIds` collects accounts used on this merchant. After a successful post the posted account joins it by atomic `$addToSet` (`rememberPostedAccount`, which never fails the post).
- `confirmedMerchants` holds full descriptions a person ticked as seen next to the vendor. Saving the same vendor adds to it, a new vendor starts it over (`confirmedUpdateMode`). **An unconfirmed row never blocks posting**: review is the safeguard. A mapping written by a cardholder starts with no confirmed descriptions, which reuses the shaded "confirm" look as the "suggested by a cardholder" signal.
- **Writes are always targeted** (`$set`, `$unset`, `$pull`, `$addToSet`, only-if-still-missing). Never write a whole mapping document or list, because that conflicts with posting's atomic updates. Creating the same new merchant concurrently can hit the unique index: a retry succeeds.
- **The picker X** (`clearMappingPart`, `ccMerchantMappings.delete`, with a confirm dialog) removes one half of a mapping: the vendor, the default account, or one other account. It acts on every look-alike merchant mapping that holds that vendor or account, otherwise the suggestion would not really disappear. `ClearSuggestionDialog` lists the affected merchants and the open rows that lose a value. A mapping left empty is deleted. Name matches from the vendor list get no X.
- `suggestVendorIds` is a loose substring match, used for highlighting only. It never fills a vendor.

## Review page rules

- A **family** (one merchant key) has one effective mapping. The vendor on a row is `chosen ?? stored ?? inferred ?? none`. A vendor picked in this session replaces the stored one for the whole family ("mapping one maps all"), so the siblings show as `inferred` (shaded, with a confirm tick, `InferredConfirmCheckbox`).
- The first account picked in a family with no mapping becomes its default. A later, different pick is that row's own override (`ImportRow.accountId`, absent when it equals the default).
- **Ignore is session-only.** An ignored row is left out of the run. When the user confirms a run, ignored rows are stored as `dismissed` and never loaded again. They are kept, not deleted, so the hash still blocks a re-import. This replaced the old per-row skip and Restore flow.
- **Always skip** (`SkipAlwaysCheckbox`) stores a skip rule for the merchant family (`ccSkipRules`). It skips that family's pending rows now (`skipPendingRowsForMerchant`) and rows imported later. Rules are edited in Settings (`SkippedMerchantsCard`). The only reason a person can give today is `inventoryPurchase` (QBO calls these items; they are not expenses and are handled in QBO).
- **Save** (`saveDecisions`, `ccMapDecisions.write`) applies, in order: mappings, row accounts, flag resolves, skip rules. A part the server refuses comes back in `failures` and stays in the draft. Saving a half-mapped row is allowed; the row is just not ready. The draft is lost on reload and there is no unsaved-changes guard.
- **Resolve** on a flagged row is enabled once a vendor and an expense account are filled in. It travels with Save (`resolveFlagRowIds`), and the server clears the flag only if stored data gives a pending or failed row both parts (`resolveImportRowFlag`). For `unexpectedVendor` the accountant picks whichever vendor they want and resolves.
- **Needs your input:** rows with a cardholder flag or note show it (`RowEntryInfo`). The accountant's New vendor button (`NewVendorDialog`) is shown stronger on `unknownVendor` rows. Creating a vendor is an explicit action, never done at submit time: `DisplayName` is unique, so a retry cannot duplicate, and a vendor exists before the purchases that use it.
- `planReviewRun` (`_lib/importReviewRunUtils.ts`) picks the run: a row is in it only if it is ready (vendor, account, no problem, no unresolved flag), not ignored, and a charge. A not-ready row is left alone, so a finished part of a month can post while another part is open.

## Posting

All posting code is in `_lib/importPostServer.ts` so every write path is in one small place. Pre-flight is `checkRowReadyToPost` in `_lib/importPostUtils.ts`, the one place every path ends.

1. `previewRows` (`ccExpensePlans.read`) reads QBO and reports what would be sent, what is blocked and why. It writes nothing. The confirmation (`RowsConfirmDialog`) shows exactly the ready row ids, and the count, total and number of batches.
2. `postRows({ rowIds, dismissRowIds })` (`qboExpensePostings.write`): dismiss ignored rows, load the context once (`loadPostContext`: mappings, assignments, format accounts, every vendor and account, preferences), plan, claim atomically, send in **batches of 30** (Intuit's limit), match results by `bId` (the row id), and record each row's own outcome. A request takes at most **300 rows** (10 batches, `maxDuration = 300`). Rows over the cap stay pending for the next run. A run may only dismiss.
3. **Stop rule:** the run stops after the first batch in which any sent row is not `posted`. The rest stay as they were (`notAttemptedRowIds`, with a `stopReason`). There is no sandbox, so a dead request leaves its rows `unknown`.
4. **Ref no. (DocNumber)** is `SG` + the first 12 hex characters of the row hash + `-` + the occurrence (for example `SGdec8e4a35041-1`, at most 21 characters). It is built from the stored row, so a retry resends the same value and QBO can reject a true duplicate. It is also how we find our own purchase again: a query by exact `DocNumber`.
5. **The purchase:** `PaymentType: "CreditCard"`, the card account in `AccountRef`, the vendor in `EntityRef`, one `AccountBasedExpenseLineDetail` line, `TxnDate` is the transaction date (not the posted date), `PrivateNote` holds the optional memo. The card account resolves from the card's override, then the format default.
6. **Timeouts and network errors** after sending leave the row `unknown`. Reconcile (`reconcileRow`, `qboExpensePostings.write`) queries the DocNumber before any retry.
7. **Per-row QBO faults** make the row `failed` (editable, retryable): 610 and 2500 (an inactive or deleted reference; the message does not say which, so reload and re-pick), 6240 (duplicate vendor name; offer the existing vendor), 6140 (duplicate DocNumber), 2020, 6000. **Batch-stopping faults** leave rows `pending`: 6210 (period closed), 6190 (subscription), 120 (auth). A 5010 (stale SyncToken) should never happen, because the app never updates QBO objects, so seeing it is a bug. A 500 "Unsupported Operation" means non-UTF-8 characters: fix the payload, do not retry.
8. **Book close date:** the pre-flight warns when `BookCloseDate` is on or after the purchase date. It is only a warning: whether QBO refuses such a purchase is not proven, and the API cannot tell you whether the books are closed.
9. **Tokens:** refresh is atomic (compare-and-swap `version`), with one retry. `invalid_grant` is final: clear the tokens, show "reconnect required", disable posting, leave rows `pending`. Dev and production share one MongoDB, one token document and one encryption key, so `QBO_TOKEN_ENCRYPTION_KEY` must be identical in `.env.local` and Vercel Production.
10. **Logging:** one record per QBO call in `apiLog/`, keeping the `intuit_tid` and never tokens or bodies. Retention is 90 days for successes and 365 days for failures.

## Cardholder entry (`ccTxnEntry`)

- **Purpose:** the person holding the card knows what a charge was. They pick a vendor and an expense account, add a note, or flag that they need help. Their picks fill the shared mapping, so the accountant sees suggestions instead of blanks.
- **Ownership is decided on the server** from the card assignments (`_lib/ccTxnEntryServer.ts`, `loadVerifiedCaller`). The request is never trusted. A row that is not the caller's reads as "not yours to change". A cardholder never names a merchant: it is derived from the row.
- **Ops** (`api/CcTxnEntryContract.ts`): `getMyOpenRows` (`ccTransactionEntries.read`, the caller's `pending` charges, mapped and unmapped, so they can edit what they entered), `saveMyEntries` (`.write`, `rowChanges: { rowId, vendorId?, accountId?, note?, flagReason? }[]`, rows are written only while still `pending`), `clearMyEntry` (`.delete`, clears the row's own account, flag and note, never a mapping and never an `unexpectedVendor` flag).
- **Save rules** (`_lib/ccTxnEntryPlanUtils.ts`, applied by `ccTxnEntrySaveServer.ts`): a pick fills a missing vendor or default account on the merchant's shared mapping, creating it if new. The fill uses atomic "only if still missing" updates, so it never replaces a vendor and two people cannot overwrite each other. A vendor that differs from the saved one is stored as an **`unexpectedVendor` flag** with `proposedVendorId` (visible to the accountant only; "unexpected" was chosen over "wrong"). An account equal to the mapping default needs no row account, any other is stored on the row. The note is trimmed, and empty clears it.
- **Flags** (`ImportRow.entryFlag`): reasons `unknownVendor`, `unknownCategory`, `inventoryPurchase`, `unexpectedVendor`, `other`. A cardholder may choose the first four plus `other` (`CARDHOLDER_FLAG_REASONS`); `unexpectedVendor` is automatic. An explicit cardholder choice wins over the automatic flag, and withdrawing a choice never removes the automatic one. `other` requires a note (`FLAG_REASON_NEEDING_NOTE`): the server refuses it without one, and the page mirrors that (`rowIdsMissingNote`, `canSave`). `ImportRow.cardholderNote` is one free-text note per row, seen by the accountant, never blocking.
- **An unresolved flag blocks that row from posting** (checked in `checkRowReadyToPost`). A cardholder cannot ignore or dismiss a row, only flag it. A cardholder cannot create a vendor: they flag "I don't know the vendor".
- The cardholder sees their own pick as chosen, with no flag shown. Rows leave their list when the accountant posts or dismisses them.
- The account picker uses the `qboAccounts.read` list as is, and the browser filters to active expense accounts. There is no cardholder-only op.
- **Notification tray:** the "Credit Card Transactions" section shows how many of the caller's rows still miss a vendor or an account in saved data. A row flagged for help is not counted. `CcTxnEntryLoader` mounts beside the popover trigger so the count is current while the tray is closed. It is read when the tray mounts and after a save, not refreshed in the background. People with no card assigned get zero, so the section is hidden. It needs `ccTransactionEntries.read` and `ccMerchantMappings.read` (`GatedPanel renderNull`).

## Permissions

Access is decided by capabilities only (see `src/permission/permission.readme.md` and the `permission` skill). There are no roles.

| Resource | Verbs | Used for |
|---|---|---|
| `ccImportRows` | read, write | The layout gate, import, `getOpenRows` |
| `ccFormatAccounts`, `ccCardAssignments` | read, write | Settings |
| `ccMerchantMappings` | read, write, delete | Reading mappings; delete is the picker X |
| `ccSkipRules` | read, write, delete | Always-skip rules |
| `ccMapDecisions` | write | The Review Save. Kept separate so holding `ccMerchantMappings.write` alone cannot change row accounts or skip rules |
| `ccExpensePlans` | read | `previewRows` |
| `qboExpensePostings` | write | `postRows` and `reconcileRow`. Never part of a read-only bundle. Assign it deliberately, never by copying what import or mapping capabilities hold |
| `qboVendors` | write | Creating a vendor |
| `ccTransactionEntries` (group `cardEntry`) | read, write, delete | The cardholder page. Kept apart so holding entry never brings the power to post |

- **Cardholder bundle:** `ccTransactionEntries` read, write and delete, plus read-only `qboVendors.read`, `qboAccounts.read` and `ccMerchantMappings.read`. Without `ccMerchantMappings.read` the page loads rows but shows no saved merchants.
- `ccTransactionEntries.write` can create a mapping that becomes a suggestion for everyone, so give it to people trusted to guess sensibly. `.delete` clears the holder's own entry only.
- A new resource is in no bundle, so only superusers hold it until an administrator adds it (`/permission/users`). Do not rename existing resource keys.
- Deleting a user deletes their card assignments (`deleteUserReferences`). Rows and mappings are kept.

## QBO conventions this feature relies on

- QBO types are Intuit's PascalCase shapes, with no Raw/Core/Doc layering and no remap functions. This intentionally deviates from `AGENTS.md`: do not "fix" it.
- Vendors and accounts load per session from the QBO API (15-minute stale time), with no Mongo mirror. The browser gets only `Id`, `SyncToken`, `DisplayName`, `Active`, `CompanyName` for vendors.
- There is no default expense account on vendors (Intuit does not document one). The merchant mapping covers it.
- A vendor `DisplayName` must be unique across customers, employees and vendors. The app cannot delete or rename a vendor, so test vendor creation with a throwaway name only. Vendor creation is not a cardholder action.
- Non-goals: classes, locations, bank feeds, refund or credit handling, editing or voiding posted transactions, multiple companies.
- The wider QBO plan and history live in `src/app/qbo/planning/qboPlan.md`.

## Not proven live, known gaps, future ideas

**Proven live:** one single-row write (2026-10-26, a $95.01 Anthropic charge, `SGdec8e4a35041-1`), and the DocNumber lookup by exact query.

**Not proven live:** a real multi-row `/batch` response, a partial failure, the rate limit, QBO refusing a purchase on or before the book close date, the token refresh and failure paths, vendor creation, and a real Chase file (the date format is assumed). 6140 duplicate rejection is deliberately untested and is only a backstop.

**Known gaps:**
- No history view of posted or dismissed rows: posted rows simply leave the list.
- No unsaved-changes guard on Review or the entry page.
- The tray count is not refreshed in the background.
- Which account classifications the dropdown should offer is undecided (`Expense` also includes Cost of Goods Sold and Other Expense).
- The refresh-token expiry warning, the revoked-grant experience, a `/qbo/log` viewer and a runbook are not built.
- Suggestion rules are a first guess and need tuning against the real vendor list.
- Inventory purchases are out of scope: they are flagged, ignored and handled in QBO.

**Ideas not built:** per-user mappings (`ownerUserName` is reserved), a history tab with a date window, a vendor mirror if load time hurts, `suggestedBySaId` plus a cardholder filter (only worth deciding once the pages have been used), a key version and re-normalizing migration, a "delete this merchant's mapping" button (the op was removed), and nav entries for Review and `/qbo/ccTxnEntry`.

## Changing it safely

- Use the `data-module`, `api-route` and `permission` skills. Read `src/lib/api/api.readme.md` before touching an op.
- Put logic in pure `*Utils.ts` helpers and keep slices, selectors and hooks thin. The helpers are tested in `src/__tests__/qbo/importCCTxn/`.
- Keep merchant mapping writes targeted and atomic. Keep every QBO write inside `importPostServer.ts`.
- `importBatchRunUtils.stop.test.ts` ("wraps looked-up rows as a run") currently fails: it expects no `dismissedCount` in `settledRun`'s result. It also fails on a clean checkout, so it predates the 2026-12 cleanup.
- Sample bank exports (redacted) are in `src/app/qbo/planning/sampleData/` and are read by `importCsvParser.samples.test.ts`. Do not move them without fixing that test.

## History

Built in phases between 2026-10 and 2026-12. On 2026-12-15 the old Map and Post tabs, the date-range batch post, per-row skip and Restore, the single-row post, and the unused whole-list and immediate-save mapping ops (`upsertMerchantMapping`, `deleteMerchantMapping`, `confirmMerchant`, `setRowAccount`, `setRowSkip`) were removed after the merged Review page replaced them. The planning folder for the cardholder entry work was deleted when this readme was written.
