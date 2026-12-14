# Data requirements

Settled in the planning conversations of 2026-12-11. Fields marked "decide when building" are intentionally open.

> **Agents:** read this before implementing or changing any module listed here.

Reference for current behavior: `src/app/qbo/planning/qboPlan.md` and the code in `src/app/qbo/importCCTxn/`. This feature changes that module and adds `ccTxnEntry`. A deviation from these rules can be valid; discuss it with the user first.

## Layout and nesting rule

```
src/app/qbo/
  importCCTxn/        existing: rows, mappings, skip rules, review-and-post
  ccTxnEntry/         new: cardholder page + planning/
```

- `ccTxnEntry` imports `importCCTxn` (types, selectors, shared row component). `importCCTxn` never imports `ccTxnEntry`.
- The `importCCTxn` layout is gated by `ccImportRows.read`, which cardholders do not hold. The cardholder page therefore lives outside that layout, with its own layout and deps hook (no customers or employees load).
- Pure logic stays in `_lib` helpers behind thin selectors, hooks and components.

## Conventions

- Row key stays `rowId`. Mapping key stays `merchantKey` + `ownerUserName` (null for shared). Dates are strings.
- A row's cardholder is derived from the card assignment (`formatId` + `last4` to `userName`). No cardholder field is added to `ImportRow`.
- A person who authored shared content is stored by `saId`; a per-user assignment stores `userName`. The mapping's suggester (see below) is shared content, so it would store `saId`.
- Not loaded = empty array, never `undefined` checks.

## Modules

**importCCTxn: `ImportRow`** (changed)
- New optional `entryFlag?: { reason, note?, proposedVendorId? }`.
  - `reason`: `unknownVendor`, `unknownCategory`, `inventoryPurchase`, `unexpectedVendor`, `other`.
  - `proposedVendorId` is set only for `unexpectedVendor`: the vendor the cardholder picked that differs from the existing shared mapping.
  - Optional, so no migration.
- New status `dismissed`: set when a post run is confirmed for rows the accountant ignored. Never loaded by `getOpenRows`. Kept (not deleted) so the row hash still blocks a re-import. Payments and refunds stay stored and never load.
- `getOpenRows` stops loading `skipped` rows. Statuses loaded: `pending`, `failed`, `unknown`, `posting`.
- New optional `cardholderNote?: string` (answer A16): free text a cardholder writes on any of their own rows. Shown to the accountant. Never blocks posting. Distinct from `entryFlag.note`. Written by `saveMyEntries` (step 7), not yet by anything.
- `accountId` (existing) remains the per-row account override. A cardholder who picks an account that differs from the mapping default writes it here.
- Unresolved `entryFlag` makes the row not ready to post (pre-flight, both paths: `assembleCheckInput` and `buildCheckInput`). Confirmed, answer A10.

**importCCTxn: `MerchantMapping`** (changed)
- `vendorId` and `defaultAccountId` become optional in the type, the model and the validators. "Mapped" means both are present. Posting needs both.
- Optional `suggestedBySaId?: string`: set when a cardholder created the mapping or filled a missing part. Decide when building whether it is needed beyond the empty `confirmedMerchants` signal (the first signal tried is: a cardholder-written mapping starts with no confirmed descriptions, so it shows the existing shaded confirm look).
- Ripple to check when building: `suggestAccountIds`, `validateMerchantMapping`, `buildDecisionViews`, `storeMerchantMapping`, both pre-flight paths, and anything reading `vendorId` or `defaultAccountId` as required.

**Write rules by who is writing**

| Who | May do | May not do |
|---|---|---|
| Cardholder (`ccTransactionEntries.write`) | Create a mapping; fill a missing vendor or account on an existing one; set own row `accountId`; set `entryFlag` on own rows; clear own entry (`ccTransactionEntries.delete`) | Replace an existing vendor (a different pick becomes an `unexpectedVendor` flag instead, visible to the accountant only); create a vendor or account; ignore or dismiss a row; post; touch rows of cards not assigned to them |
| Accountant (`ccMapDecisions.write`, `ccMerchantMappings.*`) | Everything above for any row; replace a vendor (last write wins); accept or reject an `unexpectedVendor` flag; ignore (session) and dismiss on post; post | |

**importCCTxn: ops** (changes)
- `getOpenRows` (`ccImportRows.read`): no skipped rows.
- BUILT (step 5, answer A17): `previewRows` is a new op beside `previewBatch` (`previewBatch` stays for the old Post tab until cleanup). `postRows` takes `dismissRowIds`. The review page lists pending, failed, unknown and posting rows.
- Original plan: `previewBatch` takes `rowIds` instead of a date range. `postRows` already takes `rowIds`. Both keep `ccExpensePlans.read` and `qboExpensePostings.write`. Posting also marks the ignored rows `dismissed` in the same request (rows named in a new `dismissRowIds` param, only `pending`/`failed` rows, never a row being posted). Decide when building whether dismiss is its own op.
- `saveDecisions` (`ccMapDecisions.write`): the rule that every pending row must be ready goes. Partial save is allowed.
- `deleteMerchantMapping` (`ccMerchantMappings.delete`): now also reachable from the picker X, with a confirm dialog that states how many open rows lose their prefill. Name-match suggestions (from the vendor list) get no X.
- Always-skip rules (`ccSkipRules`) stay as they are.

**ccTxnEntry** (new, under `src/app/qbo`)
- Ops (own contract and route, `createQboRpcHandler`):
  - `getMyOpenRows` (`ccTransactionEntries.read`): the caller's open rows only, filtered on the server through card assignments. Mapped and unmapped, so they can edit what they entered.
  - `saveMyEntries` (`ccTransactionEntries.write`): mapping creation or gap-filling for merchants of the caller's own rows, own row `accountId`, own `entryFlag`. Verifies ownership of every row and merchant it touches on the server. Never replaces an existing vendor.
  - `clearMyEntry` (`ccTransactionEntries.delete`): clears the caller's own row `accountId` and `entryFlag`. Never removes a shared mapping.
- BUILT (step 7, answers A20, A21): see the fifth-pass handoff in `00_overview.md`. `getMyOpenRows` returns pending charges only (mapped and unmapped). `saveMyEntries` takes `rowChanges: { rowId, vendorId?, accountId?, note? }[]`: the merchant is derived on the server, and a cardholder cannot name one. `qboAccounts.read` is used as is.
- State: `myOpenRows` in a slice; `myUnmappedRows` is a selector over it, the merchant mappings and the card assignments. The notification count reads the same selector.
- The cardholder sees their own pick as chosen, with no flag. Confirmed, answer A11.

**Session-only state**
- Ignore toggle: a set of row ids in the review-and-post slice, lost on reload. It changes row styling and sets `disabled` on that row's other inputs. Nothing is written until a post run is confirmed, then the ignored rows are stored as `dismissed`.

## Deletion

| Event | Result |
|---|---|
| A user is deleted | `CardAssignment` already stores `userName` and is deleted by `deleteUserReferences`. Rows and mappings are not deleted. `suggestedBySaId` (if built) is kept: shared content stores `saId`. Check `src/app/auth/_lib/deleteUserReferences.ts` when building. |
| A mapping is removed with the picker X | Open rows lose their prefill. Posted rows are unaffected. |

Read `src/lib/relationalDelete/relationalDelete.readme.md` before adding any `remove` op.

## Access

Use the `permission` skill for step 2. Proposed, not yet built:

| Group | Resources | Who |
|---|---|---|
| New card-entry group | `ccTransactionEntries` (read, write, delete) | Cardholders and the accountant |
| Cardholder bundle (read only) | `qboVendors.read`, `qboAccounts.read`, `ccMerchantMappings.read` | Cardholders |
| Accounting (unchanged) | `ccImportRows`, `ccMapDecisions`, `ccExpensePlans.read`, `qboExpensePostings.write`, `qboVendors.write`, `ccMerchantMappings.*`, `ccSkipRules.*` | Accountant only |

- Adding resources moves no stored grant. Do not rename existing resource keys.
- How a handler tells "mine only" from "any" for the accountant: the caller holds a posting capability (confirmed, answer A13). Settle the exact check when step 7 is built.
- Whether `qboAccounts.read` shows more of the chart of accounts than wanted: open question 5.
- Remind the user to update bundles when step 2 is done.

## Open for later

- BUILT (step 9, A23 to A26): the cardholder-facing wording of the help reasons is in `importCCTxn/_lib/importEntryFlagLabels.ts`; the accountant resolves a flag with a Resolve button saved through `saveDecisions`. See the seventh-pass handoff in `00_overview.md`.
- Whether the accountant gets a history view of posted and dismissed rows: not planned. Listed in `qboPlan.md` as a known gap.
- Inventory purchases (QuickBooks calls them items) are out of scope: flagged `inventoryPurchase`, ignored, handled in QuickBooks.