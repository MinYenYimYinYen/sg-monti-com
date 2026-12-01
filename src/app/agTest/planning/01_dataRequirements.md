# Data requirements

Settled in the step 1 conversations. Fields marked "decide when building" are intentionally open.

> **Agents:** read this before implementing or changing any module listed here.

## Layout and nesting rule

```
src/app/
  storedImage/
  storedPDF/
  studyDecks/
    studyCards/
      cardSchedules/
      reviewLogs/
    deckAssignments/
  agTest/
```

- A module nests under what it cannot exist without. Nesting expresses **ownership only**, not every dependency (an assignment also depends on a user).
- **Dependencies point one way:** agTest -> studyDecks -> storedImage. `storedImage` and `storedPDF` depend on nothing. The study deck system never imports agTest.
- A parent may import its children to hydrate. A child never imports its parent (a card holds a `deckKey` string, not deck types).
- Pure study logic (scheduler, queue, goal-date pacing) lives with the data it works on, probably in `cardSchedules`. It never lives in agTest.
- AI tools live in agTest and call the domain modules' server functions. Domain modules never import `src/app/anthropic`.

## Conventions

- Keys are UUIDs minted **at object creation, client-side**. The server validates them with `z.uuid()`. Create ops are insert-only and idempotent: a repeated create with the same key and content succeeds, and one with a different key's content never overwrites.
- Dates are ISO strings. No `_id` in app logic.
- Data modules export only their `Doc` type. A hydrated type is defined only when a screen needs it, in the parent module if any UI would want it, in agTest if it is screen-shaped.
- Not loaded = empty array or base object, never `undefined` or `null` checks.
- Image bytes are never hydrated or put in Redux. A small client cache outside the store holds them.
- Authored content stores `saId` and is kept when a user is deleted. Per-user records store `userName` and are deleted with the user.

## Modules

**storedPDF**
- `StoredPdfDoc`: `pdfKey`, `fileName`, `pageCount`, `byteLength`, `chunkCount`, `status` (`uploading` | `complete`), `uploadedBySaId`.
- `StoredPdfChunkDoc`: `pdfKey`, `chunkIndex`, `firstPage`, `lastPage`, `byteLength`, `data`. Unique `{ pdfKey, chunkIndex }`.
- Target 5 pages per chunk. Split smaller when a chunk would exceed the request or document size limits.
- Chunk ops are idempotent. An interrupted upload stays `uploading` and is visible.
- Reassembly: ops return one chunk, and the browser merges with `pdf-lib` (confirm when building).
- Cards do not reference PDFs.

**storedImage**
- `StoredImageDoc`: `imageKey`, `mimeType`, `widthPx`, `heightPx`, `byteLength`, `data`, `uploadedBySaId`.
- No dedupe. List ops exclude `data`. Bytes come from a separate op.

**studyDecks**
- `StudyDeckDoc`: `deckKey`, `title`, `description`, `status` (`draft` | `published`), `createdBySaId`.
- Publication is deck-level. A deck stays editable after publishing and assignment.

**studyCards** (under studyDecks)
- `StudyCardDoc`: `cardKey`, `deckKey`, `sortOrder`, `prompt`, `answer`, `note`, `tags`, `image`.
- `image` is `{ imageKey, crop } | null`. `crop` is a non-destructive rectangle `{ x, y, width, height }` in fractions (0 to 1) of the original image, or null. Add rotation only when needed.
- A card with an image is created with it. There is no "waiting for picture" state.
- Decide when building: the answer shape.

**cardSchedules** (under studyCards): where one user stands on one card. Unique `{ userName, cardKey }`, with `deckKey` denormalized. Fields: decide when building.

**reviewLogs** (under studyCards): append-only, one row per answer, with `userName`, `cardKey`, `deckKey`, `reviewedAt`, `outcome`.

**deckAssignments** (under studyDecks): `userName`, `deckKey`, `assignedBySaId`, `goalDate` (nullable). Unique `{ userName, deckKey }`.

**User progress is derived** from `cardSchedules` and `reviewLogs`. Daily pacing is a pure function of the unseen card count, `goalDate`, and recent throughput. Only `goalDate` is stored.

## Deletion

| Event | Result |
|---|---|
| User deleted | `deckAssignments`, `cardSchedules`, `reviewLogs` deleted (add all to `deleteUserReferences`). Decks, cards, images and PDFs kept |
| Deck deleted | Its cards and assignments deleted, which cascades to their schedules and logs |
| Card deleted | Its schedules and logs deleted. Its image is deleted only if no other card uses it |
| Deck unassigned | Only the assignment goes. The user's schedules and logs stay, so re-assigning resumes |
| Image deleted directly | Blocked while a card uses it |
| PDF deleted | Free, since nothing references it |

- A central, server-only relationship registry (like `deleteUserReferences`) will define these rules. Each relationship is fixed as `block` or `cascade`.
- It will offer `assessDeletion` (counts of what would be affected) and `executeDeletion` (re-assesses, deletes children first, and returns the removed keys so slices can sync).
- The UI warns in proportion to the assessment, and a card in use gets a strong warning.
- It gets its own doc, written with the first module that needs it. It could become a skill or a section of `data-module`.

## Access

- Image and PDF reads are granted to students through a permission bundle. Capability-only, no per-image checks.
- Student-facing deck and card ops filter on the server to decks that are published and assigned to the caller.
- Capability groups are decided during implementation, using the `permission` skill.

## Open for later

- Deletion registry design and location.
- `cardSchedules` fields and the scheduler.
- PDF reassembly confirmation.
- The `answer` shape.
