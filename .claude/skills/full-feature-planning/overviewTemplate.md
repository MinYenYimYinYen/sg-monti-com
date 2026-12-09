# <Feature>: overview

<One or two lines: what this replaces or extends, and any hard rules (for example "never import from X").>

> **Agents:** read this file first in every conversation. Read other planning files only when the table at the bottom says to.
> Before ending a conversation, update "Status" and "Where we left off" (rewrite, do not append).

## Goal

<What the user gets, in plain terms. Who uses it and on what device.>

## Modules (planned)

> **Agents:** read `01_dataRequirements.md` before changing or implementing any module below.

| Module | Responsibility |
|---|---|
| `<module>` | <one responsibility, and what it knows nothing about> |

Not a data module: <derived things, and what they derive from>.

## Workflow and status

Mark `[x]` when done. Detail only the next step or two.

- [ ] 1. Define the data requirements (see `01_dataRequirements.md`)
- [ ] 2. Implement the data modules
- [ ] 3. <next step>

## Where we left off

**Do first:**
1. <for example: the user runs `npx tsc --noEmit` and pastes the output>

**Latest handoff (<date>):** <what was done, tried by hand or not, tests declined or not>

**Awaiting the user's confirmation:** <decisions made without asking>

## Rules

- Plan in phases. Do not plan later steps in detail early.
- Follow `AGENTS.md` and its skills.
- Keep this file short. Put detail in other planning files.

## Other planning docs (read only when stated)

| File | Read when |
|---|---|
| `01_dataRequirements.md` | Before changing or implementing any data module in the plan, and when planning anything touching its data, deletion or access |
| `90_cleanupPhase.md` | When leaving anything old behind (add a line), and when the user says it is time to remove the old code |
