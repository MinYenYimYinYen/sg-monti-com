# Equipment maintenance: overview

A new feature, built from scratch (no data migration). Techs report problems with equipment; Kevin repairs it and records what was done.

> **Agents:** read this file first in every conversation. Read other planning files only when the table at the bottom says to.
> Before ending a conversation, update "Status" and "Where we left off" (rewrite, do not append).

## Goal

A tech filling out a request writes a plain note about what is wrong ("Truck 8 is leaking everywhere"). An experienced tech can add dot-notation mentions (`@Trucks.Truck8 @SprayRig.HoseReel.Swivel`), so the request is a note to Kevin with mention metadata. A new tech needs to know nothing about the data structure.

Kevin reads each request, does the work, and when he closes or edits the request he verifies or creates the equipment and part links the mentions would have created. He also records the work done: which parts were fixed or replaced. His record-keeping lets him answer "how often have I replaced this swivel in six months?" and "what have I done to Truck 8's hose reel this year?"

## Modules (planned)

> **Agents:** read `01_dataRequirements.md` before changing or implementing any module below.

| Module | Responsibility |
|---|---|
| `equipmentClass` | The kinds of equipment (`Truck`, `Toro`). Data, not a code union, so a class can be serialized later. Knows nothing about parts or requests |
| `part` | A library of components per class, nested (hose reel > swivel). Starts empty; Kevin adds nodes as he works |
| `equipment` | A serialized thing with identity (Truck 8, the Toro). Nests by an optional parent |
| `maintenanceRequest` | The tech's note, the links Kevin maps, and the work done (`partWork[]`) |

Not a data module: the hydrated graph (Equipment, Part and request joined, with back-references and `x` utility classes). It derives from the four modules above and is a leaf.

## Workflow and status

Mark `[x]` when done. Detail only the next step or two.

- [x] 1. Settle the data requirements with the user (`01_dataRequirements.md`)
- [ ] 2. Implement the data modules (class, part, equipment, request). Use the `data-module` skill; reference `src/app/studyDecks/`
- [ ] 3. Graph selector and `x` classes (model: `makeCustomersSelector` in `src/app/realGreen/customer/selectors/centralSelectors.ts`)
- [ ] 4. Tech request entry (mentions), then Kevin's table and close/map screen. Detail when reached

## Where we left off

**Do first:**
1. Nothing pending. Step 2 can start once the user is ready.

**Latest handoff (2026-12-16):** the planning conversation settled the structure and the folder was written. Nothing is built, tried by hand, tested or tsc clean. No code exists yet.

**Awaiting the user's confirmation:** none.

## Rules

- Plan in phases. Do not plan later steps in detail early.
- Follow `AGENTS.md` and its skills.
- Keep this file short. Put detail in other planning files.
- Stored types stay minimal. Add properties as they come up.

## Other planning docs (read only when stated)

| File | Read when |
|---|---|
| `01_dataRequirements.md` | Before changing or implementing any data module in the plan, and when planning anything touching its data, deletion or access |
| `02_openQuestions.md` | Before building a piece in the plan, and when a question there is answered |
| `90_cleanupPhase.md` | When leaving anything old behind (add a line), and when the user says it is time to clean up |
