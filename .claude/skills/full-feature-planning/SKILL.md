---
name: full-feature-planning
description: Plan a large, multi-module feature in phases with a folder of numbered planning docs (overview, data requirements, per-topic plans, open questions, cleanup), so the architecture stays ready for later steps without settling every detail first. Use when starting a plan for a feature that spans several data modules or screens, when resuming work on an existing plan, or before ending a conversation that changed a plan.
---

# Full feature planning

Distilled from the flash card system (`src/app/studyDecks/`; its planning docs are in git history), which planned in phases and implemented well: we did not settle every detail up front, but built knowing what was coming, so the architecture stayed receptive.

Templates (copy, then fill in): `overviewTemplate.md`, `dataRequirementsTemplate.md`, `openQuestionsTemplate.md` in this skill's folder.

## Principles

1. **Plan in phases, high elevation first.** The overview is a plan we are confident will work, not every detail. A piece's details are settled in its own file just before it is built. Never plan later steps in detail early.
2. **Build with the future in view.** Know what is upcoming and leave slots for it: an optional field needs no migration, a derived value (computed from stored facts) can change its algorithm with no migration. Write "not decided, not needed yet" instead of guessing.
3. **Decisions are recorded, not remembered.** Settled with the user, with the user's reason.
4. **Follow the reference structure, discuss deviations.** Data module layout follows `src/app/studyDecks/` and the rules in `dataRequirementsTemplate.md`. A deviation can be valid, but always discuss it with the user before taking it.
5. **Ask, do not assume.** Anything that changes scope, structure, naming or access goes to the user. Decisions you made without asking are flagged in the doc for the user to confirm.

## The folder

Location is chosen per feature (equipment uses `src/planning/equipment/`). Names are numbered and fixed:

| File | Job |
|---|---|
| `00_overview.md` | Entry point, always read first. Goal, module table, checkbox workflow, "Where we left off", rules, "read when" table |
| `01_dataRequirements.md` | Settled structure and data rules only. Read before implementing or changing any module it lists |
| `02_...` to `0N_...` | One per phase or screen group. Opens with an "Agents: read this when..." line and a status line, a numbered decisions table, and ends with a build log |
| `<subFeature>/` | A sub-feature too big for a file (for example a `claudePlan/` folder): `00` plan, `01_openQuestions`, `02_findings`, then one file per piece |
| `90_cleanupPhase.md` | Checklist of old things left behind. Add a line whenever something is left behind. Act on it only when the user says so |

Every file after `00` has an **"Agents:"** blockquote at the top saying when to read it. Every row of the overview's "read when" table matches one.

## Creating a plan

1. Create the folder and `00_overview.md` from the template. Fill Goal and the module table first, with one responsibility per module.
2. Draft `01_dataRequirements.md`: layout tree, nesting and dependency rules, per-module fields, deletion rules, access. Settle each open item with the user.
3. List the workflow steps in the overview as checkboxes. Detail only the next step or two.
4. When a step needs real design (screens, an algorithm, an integration), give it its own numbered file just before building it, with a decisions table.
5. Record unknowns in an open questions file (`openQuestionsTemplate.md`) with the piece that must settle each.

## Resuming a plan (start of a conversation)

1. Read `00_overview.md` first, then only the files its "read when" table names for today's work.
2. Do the "Do first" items in "Where we left off" (for example the user runs `npx tsc --noEmit`).
3. Check what a doc says is built against the code before relying on it. Docs go stale.
4. State back what you understand the next step to be and confirm with the user.

## Closing out (before ending a conversation that changed the plan)

1. Update the overview's workflow checkboxes and status line.
2. **Rewrite "Where we left off", do not append to it.** Keep: the latest handoff, a short "Do first" list, what is built but unverified, and decisions awaiting confirmation. Fold resolved notes into the topic file they belong to and delete them from the overview.
3. Move answered open questions to "Answered" with date and source. Do not leave duplicates.
4. If a name, route or location changed, update every doc that names it in the same conversation (no "read X as Y" notes).
5. Strike through a superseded decision with a dated pointer to its replacement. Never delete it silently.
6. Add cleanup lines to `90_cleanupPhase.md` for anything left behind.

## Recording status honestly

Use separate words and do not merge them: **built**, **tried by hand**, **tested**, **tsc clean**. Record what is unverified, and what the user declined (for example tests). Layout bugs are not caught by pure tests: each screen needs a look in the browser (at phone width if the feature is for phones) before it is called done.

## Keep the overview short

Agents read it every conversation. The flash card overview grew to 157 lines of stacked, overlapping dated paragraphs and broke its own "keep this file short" rule. Detail belongs in topic files. If "Where we left off" is longer than a screen, fold it.
