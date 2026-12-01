# Data requirements

Settled in the step 1 conversations. Fields marked "decide when building" are intentionally open.

> **Agents:** read this before implementing or changing any module listed here.

## Layout and nesting rule

```
src/app/
  storedImage/
    pastedImage/      (client-only capture feature, no data of its own)
  storedPDF/
  studyDecks/
    studyCards/
      cardSchedules/
      reviewLogs/
    deckAssignments/
  studyDeletion/      (the deletion registry, see "Deletion")
  agTest/
src/lib/relationalDelete/   (the deletion engine, not study specific)
```

- A module nests under what it cannot exist without. Nesting expresses **ownership only**, not every dependency (an assignment also depends on a user).
- **Dependencies point one way:** agTest -> studyDecks -> storedImage. `storedImage` and `storedPDF` depend on nothing. The study deck system never imports agTest.
- `studyDeletion` is the one place that may import every study module's model, because the registry has to know them all. No module imports it except the ops that call `assessStudyDeletion` and `executeStudyDeletion` for their own entity.
- A parent may import its children to hydrate. A child never imports its parent (a card holds a `deckKey` string, not deck types). This is about **data modules**. A client-side capture feature that owns no data, such as `storedImage/pastedImage`, may import the module it feeds, as long as that module never imports it back (only a page does).
- Pure study logic (scheduler, queue, goal-date pacing) lives with the data it works on, probably in `cardSchedules`. It never lives in agTest.
- AI tools live in agTest and call the domain modules' server functions. Domain modules never import `src/app/anthropic`.

## Conventions

- Keys are UUIDs minted **at object creation, client-side**. The server validates them with `z.uuid()`. Saving a deck or card is an upsert on its key, and a save whose content is identical to what is stored is ignored (no write, `updatedAt` untouched). Authorship fields (`createdBySaId`, `uploadedBySaId`) are set on insert only. **Images are the exception:** a picture's bytes never change, so image create is insert-only, and a changed picture gets a new key.
- Dates are ISO strings. No `_id` in app logic.
- Data modules export only their `Doc` type. A hydrated type is defined only when a screen needs it, in the parent module if any UI would want it, in agTest if it is screen-shaped.
- Not loaded = empty array or base object, never `undefined` or `null` checks.
- Image bytes are never hydrated or put in Redux, and the client never holds them in JS. The browser fetches them from a plain GET route, `/storedImage/api/<imageKey>`, and renders them with `StoredImage` (`next/image` with `unoptimized`, because the optimizer cannot send the user's cookies). Uploads still go through the RPC `create` op.
- Mongo model names: the new modules use clean names (`StudyDeck`, `StudyCard`, `CardSchedule`, `ReviewLog`, `StoredImage`). The old `study` module's models carry a `_DEP` suffix so they cannot collide (see `90_cleanupPhase.md`).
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
- `StoredImageDoc`: `imageKey`, `mimeType`, `widthPx`, `heightPx`, `byteLength`, `uploadedBySaId`. **Built and tried by hand.**
- No dedupe. The client type has no `data`, and list ops exclude it. Bytes come from the GET route. The server-only `StoredImageStoredDoc` adds `data`.
- Limits: `IMG_BYTE_LIMIT` (500 KB decoded), `IMG_MAX_SIDE_PX`, and jpeg, png and webp only (`storedImageConst.ts`). The server checks the magic bytes against the declared type.
- Pasting (`storedImage/pastedImage/`): a client-only queue that stores nothing until told to. The slice holds each queued picture's metadata and a `status` (`queued`, `storing`, `stored`, `failed`). The bytes live in `pastedImageBytes.ts`, outside Redux. A picture's `imageKey` is minted at paste time and is the key it is stored under, so a retry is a safe repeat of the insert-only `create`. The browser re-encodes every paste as JPEG under `IMG_BYTE_LIMIT`, and caps the width so the height stays within `IMG_MAX_SIDE_PX`. `useStoredImages().storeImage` is the one action that stores. The queue is emptied when the page unmounts.
- Ops: `getAll`, `create`, `assessRemove` and `remove`. Removal goes through the deletion registry. Until `studyCards` exists nothing references a picture, so every delete is allowed; the `block` rule for a picture in use is added to the registry with `studyCards`.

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

- A central, server-only relationship registry (like `deleteUserReferences`) defines these rules. Each relationship is fixed as `block` or `cascade`.
- It offers `assessDeletion` (counts of what would be affected) and `executeDeletion` (re-assesses, deletes children first, and returns the removed keys so slices can sync). Both are built and tested (24 tests in `src/__tests__/lib/relationalDelete/`). Only `storedImage` is registered so far.
- The UI warns in proportion to the assessment, and a card in use gets a strong warning.
- It has its own doc, written with the first module that needed it (`storedImage`): `src/lib/relationalDelete/relationalDelete.readme.md`. The engine is `src/lib/relationalDelete/`, and the study registry is `src/app/studyDeletion/studyDeletionRegistry.ts`. **A module is not finished until its delete rules are in the registry**, including a `children` entry on whatever it points at. The doc could become a skill or a section of `data-module` once the pattern has proved itself.

## Access

- Image and PDF reads are granted to students through a permission bundle. Capability-only, no per-image checks.
- Student-facing deck and card ops filter on the server to decks that are published and assigned to the caller.
- Capabilities live in the `studyDecks` group (`src/permission/groups/studyDecks.ts`), separate from the old `study` group. `storedImage` (`read`, `write`, `delete`) is there. Planned resources, each added with its module: `storedPdf`, `studyDecks`, `studyCards`, `deckAssignments`, `cardSchedules`, `reviewLogs`. Ask the user which group before adding any other, per the `permission` skill.
- Students get what they need through a permission bundle that the user builds in Users and Bundles. The API and the client decide which cards a student sees. A new resource is in no bundle until the user adds it.

## Open for later

- Deletion cycles: the engine lists a record as its own cascade if a cycle leads back to it. No cycle exists in the study graph (see `90_cleanupPhase.md`).
- `cardSchedules` fields and the scheduler.
- PDF reassembly confirmation.
- The `answer` shape.
