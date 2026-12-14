# Credit card transaction entry and posting: open questions

Questions raised while planning, to answer at the piece that needs them. Each says what is known, what is not, and where it must be settled. When one is answered, move it to "Answered" with the date and the source.

> **Agents:** read this before building a piece in the plan. Items marked **assumed** were decided without asking the user: confirm them before building on them.

## Open

| # | Question | Known so far | Settle in |
|---|---|---|---|
| 8 | Is `suggestedBySaId` needed, or is an empty `confirmedMerchants` enough to show "suggested by a cardholder"? | The user chose to try the empty-`confirmedMerchants` signal first. A filter by cardholder would need the field. | After step 7 is tried |

## Answered

| # | Question | Answer | Date, source |
|---|---|---|---|
| A1 | Do ignored rows get dismissed on post? | Yes. Ignore is session-only. On a confirmed post run the ignored rows are stored as `dismissed` and never loaded again. | 2026-12-11, user |
| A2 | Do cardholder picks write row entries or the shared mapping? | The shared mapping. A cardholder's vendor becomes a suggestion for everyone, for consistency. | 2026-12-11, user |
| A3 | How is a suggestion removed? | An X on the item in the picker, gated to the accountant (`ccMerchantMappings.delete`), with a confirm dialog. | 2026-12-11, user |
| A4 | Do the always-skip rules stay? | Yes, for now. | 2026-12-11, user |
| A5 | Can a cardholder ignore a row? | No. A cardholder can only flag a row as needing help. | 2026-12-11, user |
| A6 | Route and planning folder | `/qbo/ccTxnEntry`, with the planning folder in `src/app/qbo/ccTxnEntry/planning/`. | 2026-12-11, user |
| A7 | Can a cardholder replace an existing mapping's vendor? | No. A different pick is flagged `unexpectedVendor`, visible to the accountant only. Last write wins for the accountant only. "Unexpected" rather than "wrong". | 2026-12-11, user |
| A8 | Are mapping vendor and account optional? | Optional in the code. In the UI both are required unless the cardholder uses the help flow. | 2026-12-11, user |
| A9 | How is a cardholder suggestion spotted? | Reuse the confirm tick: a cardholder-written mapping starts with no confirmed descriptions. Try it and see. | 2026-12-11, user |
| A10 | Does an unresolved `unexpectedVendor` flag block posting that row? | Yes. Needs one more check in both pre-flight paths (`assembleCheckInput` and `buildCheckInput`). | 2026-12-11, user confirmed the assumption |
| A11 | Does the cardholder see their own pick on their page, with no flag shown? | Yes. The flag is visible to the accountant only. | 2026-12-11, user confirmed the assumption |
| A12 | Can the accountant save a row with only a vendor or only an account? | Yes. It saves, and is simply not ready to post. The UI still asks for both unless the help flow is used. | 2026-12-11, user confirmed the assumption |
| A13 | How does a handler tell "my rows only" from "any rows" for the accountant? | The caller holds a posting capability (`qboExpensePostings.write` or `ccMapDecisions.write`). Settle the exact check when step 7 is built. | 2026-12-11, user confirmed the assumption |
| A26 | Where does Resolve live, and what does it do? | A Resolve button on a flagged row, enabled once a vendor and an expense account are filled in with no problem. It is part of the draft and goes out with Save (`saveDecisions.resolveFlagRowIds`), so the picks and the Resolve save together. The server clears the flag only if stored data gives the row a vendor and an account. For an `unexpectedVendor` flag there are no extra buttons: the accountant picks whichever vendor they want, then resolves. | 2026-12-11, user (Resolve, enabled when vendor and category are filled) and recommendation accepted |
| A25 | Can a cardholder create a vendor? | No. A cardholder who does not know the vendor says so (the help choice). The vendor may already exist or may not, so the accountant's row stresses the New vendor button on those rows; the dialog already offers the existing vendor when the name exists. | 2026-12-11, user and recommendation accepted |
| A24 | One note or two? | One note per row: `cardholderNote`. `entryFlag.note` was removed (nothing had written it). | 2026-12-11, recommendation accepted |
| A23 | Help reasons and notes | A note is required for `other`, optional for every other reason. QuickBooks calls them items; the people call them inventory purchases, so `itemPurchase` is now `inventoryPurchase` (labelled Inventory purchase). | 2026-12-11, user |
| A22 | May the nav bar notification (step 8) link to `/qbo/ccTxnEntry` before the pages are tested? | Yes, build it now. The no-link rule was meant for `src/components/navBar/NavMenu.tsx` only, not for the notification. | 2026-12-11, user |
| A21 | Does the cardholder page show rows the cardholder already mapped? | Yes. `getMyOpenRows` returns mapped and unmapped rows, so they can edit what they entered. Rows leave the list when the accountant posts or dismisses them. | 2026-12-11, user |
| A20 | Which accounts can a cardholder pick from? | The existing `qboAccounts.read` list, as is (option a): the picker filters to active expense accounts in the browser. No cardholder-only account op. | 2026-12-11, user |
| A19 | When a suggested vendor or account came from a look-alike merchant's mapping (same loose key), which mappings does the picker X act on? | Every look-alike mapping holding that vendor or account (option b), so the suggestion really disappears. The confirm dialog lists the merchants affected. | 2026-12-11, user |
| A18 | What does the picker X remove? | Only one half of a mapping (option b): the vendor from the vendor picker, the default account or one other account from the account picker. A mapping left with neither vendor nor default account is deleted. Name matches from the vendor list get no X (A3). Gated by `ccMerchantMappings.delete`. | 2026-12-11, user |
| A17 | What rows does the merged review-and-post page list, and where do failed and stuck rows go? | Option (a): one list of `pending`, `failed`, `unknown` and `posting` rows. Each row shows its state, with Look in QuickBooks on `unknown` and `posting` rows and the failure message on `failed` rows. | 2026-12-11, user |
| A16 | What is the "description field for transactions"? | A free-text note a cardholder can write on any of their rows: `ImportRow.cardholderNote`. Separate from `entryFlag.note`. The accountant sees it. The permission group description was also added, harmlessly. | 2026-12-11, user |
| A15 | Does a half-mapping written by a cardholder count as a suggestion for everyone? | Yes. It prefills the part it has. "Mapped" still means both are present, and posting needs both. | 2026-12-11, user |
| A14 | Where does the shared row component live? | `importCCTxn/_components` for now, since `ccTxnEntry` imports `importCCTxn` and not the reverse. | 2026-12-11, user confirmed the assumption |
