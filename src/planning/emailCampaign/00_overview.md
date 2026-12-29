# Email Campaign: overview

Builds copyable HTML emails for customers (first use: prepay renewal offers), to paste into Outlook. The app never sends email. It tracks which customers in a campaign are done. Reuses the pricing and wording from `src/app/prepayLetters/`; never changes how paper letters work.

> **Agents:** read this file first in every conversation. Read other planning files only when the table at the bottom says to.
> Before ending a conversation, update "Workflow and status" and "Where we left off" (rewrite, do not append).

## Goal

Nick (customer service) opens the renewal screen, picks a prepay config and season, gets the customer list, and works through emails in several sessions. Per customer, the app generates HTML (service address, services, prices in simple tables) that Nick copies and pastes into Outlook. Copying marks that customer done in the campaign, so the next session shows only who is left. Desktop only. Target is Outlook; recipients use any email client, so the HTML stays simple (simple tables, basic tags, no color).

## Modules (planned)

> **Agents:** read `01_dataRequirements.md` before changing or implementing any module below.

| Module | Responsibility |
|---|---|
| `emailCampaign` | Data module. A campaign and the custIds already done. Knows nothing about what the email says |
| `emailTemplate` | Data module. A named email design: an ordered list of flowing blocks (paragraph, service table, signature). Knows nothing about customers |
| email HTML builder | Derived, no model. Joins a template with a data type's data (first: `PrepayLetterData`) and outputs email-safe HTML |

Not a data module: the email HTML builder (derives from template + data), the recipient list (derives from the renewal customers, minus master accounts and campaign `sentCustIds`).

Why not reuse `formTemplate`: it is slots at absolute positions on a page image rendered with react-pdf. Outlook ignores absolute positioning and service rows vary in count. See `02_openQuestions.md` for the block set.

## Workflow and status

Mark `[x]` when done. Detail only the next step or two.

- [x] 1. Settle scope and module split with the user (this conversation)
- [ ] 2. Define data requirements (`01_dataRequirements.md` is a first draft, confirm with user)
- [ ] 3. Design the emailTemplate block model and Outlook-safe HTML rules (own file, `03_...`, just before building)
- [ ] 4. Implement the data modules (use the `data-module` skill)
- [ ] 5. HTML builder, plus `resolveToHtml` next to `MentionEditorUtils.resolve`
- [ ] 6. Renewal screen: "Email Campaign" trigger beside the paper-letter trigger, per-customer copy-and-complete list
- [ ] 7. Nav "Email Templates" link and permissions (`permission` skill)

## Where we left off

**Do first:**
1. Read `02_openQuestions.md` and settle question 1 (sub-accounts) with the user.

**Latest handoff (2026-12-29):** Planning only. No code written, nothing verified. Folder created from exploration of `prepayLetters` and `formTemplate`.

**Awaiting the user's confirmation:** that v1 also excludes sub-accounts (billed with master), not only master accounts; module names `emailCampaign` and `emailTemplate`; plan folder under `src/planning/`.

## Rules

- Plan in phases. Do not plan later steps in detail early.
- Follow `AGENTS.md` and its skills.
- Keep this file short. Put detail in other planning files.
- `prepayLetters` never imports from the email modules (one direction only).

## Other planning docs (read only when stated)

| File | Read when |
|---|---|
| `01_dataRequirements.md` | Before changing or implementing any data module in the plan, and when planning anything touching its data, deletion or access |
| `02_openQuestions.md` | Before building any piece, and when the user answers or raises a question |
| `90_cleanupPhase.md` | When leaving anything old behind (add a line), and when the user says it is time to remove the old code |