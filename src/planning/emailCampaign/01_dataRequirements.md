# Data requirements

First draft from the planning conversation. Items marked "decide when building" are intentionally open.

> **Agents:** read this before implementing or changing any module listed here.

Reference: `src/app/studyDecks/` (file layout of a data module) and `src/app/prepayLetters/config/`. A deviation can be valid; discuss it with the user first.

## Layout and nesting rule

```
src/app/
  prepayLetters/            (existing; knows nothing of email)
  emailTemplate/            data module (name settled with user, location decide when building)
  emailCampaign/            data module
```

- **Imports never form a cycle.** Direction: `emailCampaign` and the email screens import `emailTemplate` and `prepayLetters`; `prepayLetters` imports neither email module.
- **Data modules** (own a model): a parent may import its children to hydrate. A child never imports its parent (it holds a key string, not parent types).
- **Derived modules** (no model): leaves. No data module imports them. The email HTML builder is one.
- Pure logic lives with the data it works on. Reuse `prepayLetters/pricing/*` as is.

## Conventions

- Keys: slug minted on first save (as `configId` in prepay config), validated on save. Saves are upserts on the key; identical content is ignored.
- Dates are strings (`yyyy-MM-dd` for days, ISO for instants).
- Data modules export only their `Doc` type. Hydrated types only when a screen needs them.
- Not loaded = empty array or base object, never `undefined` or `null` checks.
- Authored content stores `saId` and is kept when a user is deleted.
- Customers are referenced by `custId` (number).

## Modules

**emailCampaign**
- `EmailCampaignDoc`: `campaignId`, `name`, `sentCustIds: number[]`, plus a slot for what the campaign is about (a `kind` string, general because another module will use campaigns later), optional references (for example prepay `configId` and season). Exact fields decide when building.
- Ops (planned): load, save, mark customer done (add to `sentCustIds`, idempotent), unmark. Capabilities: `emailCampaigns.read|write|delete`.
- Marking done happens at the moment Nick copies an email.
- Whether `sentCustIds` is one array on the doc or a separate collection: decide when building (one array is fine at expected sizes; check size).

**emailTemplate**
- `EmailTemplateDoc`: `templateId`, `name`, `dataType` (which data object it renders, first `PrepayLetter`), ordered `blocks`. Block kinds and options decide in step 3.
- Ops (planned): load, save, remove. Capabilities: `emailTemplates.read|write|delete`. Uses `entity-file-menu`.

## Deletion

| Event | Result |
|---|---|
| emailTemplate deleted | Decide when building (campaigns may reference a template: likely block) |
| emailCampaign deleted | Deletes its own sent list; nothing else references it |
| prepay config deleted | Decide when building, if campaigns reference it |

Each relationship is fixed as `block` or `cascade`. Read `src/lib/relationalDelete/relationalDelete.readme.md` before adding any `remove` op.

## Access

- Resources `emailCampaigns` and `emailTemplates`, likely in the customerContact group in `src/permission/groups/customerContact.ts` beside `formTemplates` and `prepayConfigs` (ask the user to confirm the group).
- Nick's bundle needs read and write on both. Remind about bundles.

## Open for later

- Block set and HTML rules: step 3.
- Group billing handling: excluded in v1 (master accounts, and probably sub-accounts, see open question 1).