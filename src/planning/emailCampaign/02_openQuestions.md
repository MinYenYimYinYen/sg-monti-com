# Email Campaign: open questions

Questions raised while planning, to answer at the piece that needs them. When one is answered, move it to "Answered" with the date and the source.

> **Agents:** read this before building a piece in the plan.

## Open

| # | Question | Known so far | Settle in |
|---|---|---|---|
| 1 | Does v1 exclude sub-accounts (billed with master) as well as master accounts? | Fields: `isMasterAcct`, `isBilledWithMasterAcct`, `masterAcctId` (-1 = none). The paper renewal flow's group-bill rule claims both. User said "exclude master accounts" | Step 6 (recipient list) |
| 2 | Honor `dontEmail` and customers with no email address? | `ContactPreferences` has `dontEmail` and related flags. Not yet checked where the email address lives on the hydrated customer | Step 6 |
| 3 | Is the recipient list re-queried each session or frozen on the campaign? | Re-query plus subtract `sentCustIds` is simplest. Season data can change between sessions | Step 4 |
| 4 | How does Nick undo "done" (copied by mistake, or paste failed)? | Marking happens on copy | Step 6 |
| 5 | Is the subject line generated and copied separately? | Prenotify (`scheduling/prenotify`) does subject and message separately | Step 3 |
| 6 | Block set for v1, and which tags and styles survive Outlook? | Simple tables work for the user, color never has. Keep to p, strong, em, br, table | Step 3 |
| 7 | How does the template editor preview with sample data? | Prepay sample data exists in `prepayLetters/template/sampleData/` | Step 3 |
| 8 | Name and campaign `kind` field: general for a later module | User wants it general. Unknown what the later module needs | Step 4 |
| 9 | Rich copy: extract `handleCopy` and `htmlToPlainText` from `quickSend/Containers/QuickSendPage.tsx` into a shared helper? | `CopyDiv` is plain text only; QuickSend writes text/html and text/plain | Step 6 |

## Answered

| # | Question | Answer | Date, source |
|---|---|---|---|
| A1 | Can `formTemplate` be converted to HTML? | No. It is slot, position and react-pdf based. Build a separate block-based `emailTemplate` module | 2026-12-29, code exploration, user agreed to a new module if not possible |
| A2 | Where does the plan live? | `src/planning/emailCampaign/` | 2026-12-29, user |
| A3 | Is the campaign prepay-only? | No, general | 2026-12-29, user |