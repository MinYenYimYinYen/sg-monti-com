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
- A parent may import its children to hydrate. A child never imports its parent (a card holds a `deckKey` string, not deck types). The one thing a child may do is an existence check on what it points at (`studyCards` `save` asks `StudyDeckModel` and `StoredImageModel` whether a key exists), the same check a foreign key makes. It imports no types and no slices. A slice learns about a parent's cascade from the delete result's shape (`deletionResultMatcher.ts`), never from the parent's thunk. This is about **data modules**. A client-side capture feature that owns no data, such as `storedImage/pastedImage`, may import the module it feeds, as long as that module never imports it back (only a page does).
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

**storedPDF** (redesigned from the first plan: general purpose, and one page per stored piece so an AI tool can ask for exactly the pages it needs)
- `StoredPdfDoc` (metadata, the only PDF type in Redux): `pdfKey`, `fileName`, `pageCount`, `byteLength` (sum of the stored pages), `status` (`uploading` | `complete`), `uploadedBySaId`. No `chunkCount`: it always equals `pageCount`.
- `StoredPdfPageDoc` (server only, holds the bytes): `pdfKey`, `pageNumber` (1-based), `byteLength`, `data`. Unique `{ pdfKey, pageNumber }`. A page is a one-page PDF cut with `pdf-lib`, so it carries its own copy of the fonts and images it uses.
- A page is the unit of storage. A request may carry several pages (about 3 MB raw, because the platform body limit is about 4.5 MB and base64 adds a third). Page limit `PDF_MAX_PAGE_BYTES` (3 MB), `PDF_MAX_PAGES` (1000). A page over the limit refuses the whole upload and names the page.
- Upload ops are idempotent and insert-only per page. An interrupted upload stays `uploading` and is visible. Resume = drop the same file again; the client asks which pages exist and sends only the rest. The browser cuts pages lazily and drops each after sending (a 454 page file never has 454 pieces in memory).
- **Reading, for the screen** (revised twice; this is the current design): the browser draws **one stored page at a time** with `react-pdf` (PDF.js). Each stored page is already a complete one-page PDF, so nothing is joined for viewing. `GET /storedPDF/api/<pdfKey>/<pageNumber>` returns the stored bytes as they are (capability and `complete` checked, immutable private caching, a `Server-Timing` header, no streaming needed since a page is under 3 MB). The bytes go into a **client page cache** (`storedPDF/pageCache/`), never Redux. See "Page cache" below. **Why not an iframe or a joined PDF:** the downstream workflow (below) needs our own page element to draw on and the page's size, which a sealed viewer cannot give, and a join cost 10 to 26 seconds on the dev machine for 20 pages, with the cause not isolated (see `90_cleanupPhase.md`).
- **Reading, for download and the AI** (kept, not used by any screen yet): `readPdfPageRange` and `joinPdfPages` (`_lib/`, server only, no HTTP, no capability check) join a page range into one PDF with `pdf-lib`. `GET /storedPDF/api/<pdfKey>?from=6&to=26` is its plain-HTTP twin (streamed, `maxDuration = 60`, no page cap). A join keeps page content and links but not bookmarks, form fields or page labels.
- **Page cache** (`storedPDF/pageCache/`, like `storedImage/pastedImage/` beside its module): Redux (`state.storedPdfPageCache.pageLoads`) holds `{ [pdfKey]: { [pageNumber]: { status: "loading" | "loaded" | "failed", failureMessage } } }`, and `pageCacheBytes.ts` holds a module-level `Map` of `Blob`s with LRU eviction. **Invariant: `loaded` means the cache holds the bytes.** `loadStoredPdfPagesThunk.ts` is the only code that writes both sides, so they stay in step: it skips pages already loading or loaded, claims the rest, fetches `PDF_PAGE_FETCH_CONCURRENCY` (10) at a time with plain `fetch` (retrying once after `refreshSession()` on a 401), stores the `Blob`, then marks it loaded, and tells the store about any page it evicted. Budget `PDF_PAGE_CACHE_MAX_BYTES` (64 MB). Pages on screen are protected from eviction. Blobs, not raw bytes, because PDF.js empties a buffer it is given while `react-pdf` reads a `Blob` into a fresh one each time. The viewer peeks the cache and reloads on a miss, because a hot reload wipes the module but not the store. Deleting a PDF drops its pages from both (`forgetStoredPdfPages`). `StoredPdf` (`pdfKey`, `firstPage`, `lastPage`) shows one page with Previous, Next and a page field, protects the page on show and fetches the next `PDF_PAGE_PREFETCH_COUNT` (2). The worker comes from a CDN at `pdfjs.version` (pnpm hides `pdfjs-dist` from our code), drawn at `PDF_PAGE_DISPLAY_WIDTH_PX` (900).
- **Downstream, out of scope for now, but this is what the viewer is built for:** the user draws a box around the learning objectives on the first page of a chapter or section, and sets the chapter's page range. The AI reads what is in the box, then uses the page range to find where each objective is answered, and makes a flash card for each objective. So the screen needs controls we can read results from and pass to the AI. Already in place for it: `StoredPdfPageCanvas` takes an `overlay` (the box-drawing layer goes there) and reports the page's size in PDF points (`PdfPageDimensions`, from `onPageSizeAction`), so a box is stored as **fractions (0 to 1) of the page**, like a card's image crop, and survives zooming. The pointer passed to the AI is `pdfKey` + `firstPage` + `lastPage` + the box, never bytes: the AI runs on the server and reads pages with `readPdfPageRange`. **Decided: the AI treats pages as pictures**, and the higher token cost is accepted. The documents are educational and their figures matter, and not every PDF has an OCR layer (the one tried does: text is selectable in the viewer). So the box is read as a picture cropped from the rendered page, not as text positions. That is the AI step's work, outside `storedPDF`, which only has to supply page bytes and the page's size. The step will need to render a page to an image and crop the box; PDF.js can render to a canvas (the viewer already does), and a server caller can instead send Claude the pages as a document, which reads both text and page images (`src/app/anthropic/anthropic.readme.md`, "PDFs"). Not yet checked for that step: Claude's per-page image token cost, and its limits per request (it documents 100 pages and a byte cap; a chapter of 5 to 20 pages should be well inside them).
- Cards do not reference PDFs.
- **Size risk, measured before any storage was built:** the page `/storedPDF` cuts a chosen PDF into one-page pieces in the browser and reports the total against the original. The user's largest file is 454 pages, 145 MB (Atlas M10). **Measured:** a 454 page scanned PDF with an OCR layer (148.8 MB, bookmarked) cut into 454 one-page PDFs came to 122.8 MB, 0.83 times the original. Average page 270 KB, largest 772 KB (page 25), against the 3 MB page limit. Cutting took 95 seconds in the browser. A scan is the favourable case, and a text-heavy PDF (Word, InDesign) has not been measured: it could inflate, because each page carries its own copy of the fonts it uses. Bookmarks do not survive the cut.
- **Built so far (storage):** ops `getAll`, `begin`, `getStoredPages`, `putPages`, `complete`, `assessRemove`, `remove` on `/storedPDF/api`, capabilities `storedPdf.read|write|delete`. `begin` and `putPages` are insert-only and a key belongs to one file. `putPages` takes up to `PDF_REQUEST_BYTE_BUDGET` (3 MB raw) and 100 pages, checks each page's `%PDF-` signature and size, and refuses a page number outside `pageCount`. `complete` requires every page 1 to `pageCount`. The upload is a plain thunk (`storedPdfUploadThunk.ts`) over `storedPdfClient.ts`, not `createStandardThunk`, so the pages never enter an action; progress is `state.storedPdf.uploadRun`. Resume = choose the same file (name and page count must match). The registry entry deletes the pages with the PDF: it marks the PDF `uploading` first, so a delete that fails part way leaves a visible unfinished PDF rather than a "complete" one with missing pages.
- **Built (reading), not yet tried by hand:** the per-page route, the page cache, `StoredPdf` and a "View pages" panel on `/storedPDF` (a chapter range, then Previous and Next within it). The joined range route and `readPdfPageRange` are kept. **There is no page cap on a joined range** (the PDF's own page count is the limit): add one if a large join proves slow or too big. There is no download option yet.
- **Still to verify:** how long ONE page takes on the dev server (the route's `Server-Timing` header splits it into auth, connect and read, which says whether the slowness seen on 20 joined pages was pdf-lib or the database); that the worker loads from the CDN under Turbopack; that the text layer shows the OCR text (select and copy it); that the page cache fills as expected (pages 1 to 3 fetched, then Next is instant); that the 401 retry works after the access token expires; and, only if the joined route is ever used for large ranges, that a range over 4.5 MB streams on a Vercel preview.

**storedImage**
- `StoredImageDoc`: `imageKey`, `mimeType`, `widthPx`, `heightPx`, `byteLength`, `uploadedBySaId`. **Built and tried by hand.**
- No dedupe. The client type has no `data`, and list ops exclude it. Bytes come from the GET route. The server-only `StoredImageStoredDoc` adds `data`.
- Limits: `IMG_BYTE_LIMIT` (500 KB decoded), `IMG_MAX_SIDE_PX`, and jpeg, png and webp only (`storedImageConst.ts`). The server checks the magic bytes against the declared type.
- Pasting (`storedImage/pastedImage/`): a client-only queue that stores nothing until told to. The slice holds each queued picture's metadata and a `status` (`queued`, `storing`, `stored`, `failed`). The bytes live in `pastedImageBytes.ts`, outside Redux. A picture's `imageKey` is minted at paste time and is the key it is stored under, so a retry is a safe repeat of the insert-only `create`. The browser re-encodes every paste as JPEG under `IMG_BYTE_LIMIT`, and caps the width so the height stays within `IMG_MAX_SIDE_PX`. `useStoredImages().storeImage` is the one action that stores. The queue is emptied when the page unmounts.
- Ops: `getAll`, `create`, `assessRemove` and `remove`. Removal goes through the deletion registry. Until `studyCards` exists nothing references a picture, so every delete is allowed; the `block` rule for a picture in use is added to the registry with `studyCards`.

**studyDecks**
- `StudyDeckDoc`: `deckKey`, `title`, `description`, `status` (`draft` | `published`), `createdBySaId`.
- Publication is deck-level. A deck stays editable after publishing and assignment.
- **Built, not tried by hand, no UI:** ops `getAll` (every deck in every status, the author's view), `save` (upsert on `deckKey`, identical content is ignored, `createdBySaId` on insert only), `assessRemove` and `remove`, on `/studyDecks/api`. Title is 1 to 120 characters and description up to 2000 (`studyDeckConst.ts`). Capabilities `studyDecks.read|write|delete`, in the `studyDecks` permission group. The registry entity `studyDeck` cascades to its cards; `deckAssignments` adds the cascade to assignments. The student-facing filter (published and assigned to the caller) arrives with `deckAssignments`.

**studyCards** (under studyDecks)
- `StudyCardDoc`: `cardKey`, `deckKey`, `sortOrder`, `prompt`, `answer`, `note`, `tags`, `image`.
- `image` is `{ imageKey, crop } | null`. `crop` is a non-destructive rectangle `{ x, y, width, height }` in fractions (0 to 1) of the original image, or null. Add rotation only when needed.
- A card with an image is created with it. There is no "waiting for picture" state.
- **A card stays in its deck.** `deckKey` is written on insert only, and a `save` that names a different deck for an existing card is refused. Moving a card means copying it into the other deck. Schedules and logs denormalize `deckKey`, which is why.
- **The answer** (decided with the user) is a union on `format` with three variants: `text` (`{ text }`), `points` (`{ points: string[] }`, an unordered list) and `steps` (`{ steps: string[] }`, order matters). **Groups and tables were dropped** (the old `study` module had them): too much for a learner to take in on one Anki-style card. Adding a variant later needs no migration, because stored answers keep their `format`.
  - It is stored as **Mixed**, so Mongoose checks nothing inside it. `parseCardAnswer` (`studyCardSchema.ts`, pure) is the one gate, and every writer, including a future AI tool's server function, must pass an answer through it. Equality for "identical content is ignored" is a field-by-field compare (`isSameCardContent`), not JSON text, because key order in Mixed is not guaranteed.
  - Limits are for storage safety, and the user says they leave plenty of headroom in practice (`studyCardConst.ts`): text 1500 characters, 30 list entries of 400, prompt 300, note 600, 6 tags of 40.
  - **Prompt and answer work in either direction.** The learner may be shown the answer and guess the prompt. For a list, the prompt is the list's name ("justifications for pest control") and the answer is the list. The AI tool's field descriptions should say so.
  - **A review is a plain "I knew it" or "I didn't".** It is the learner's own judgement, so nothing inside an answer is tracked: no per-point scores, no item numbers, and `points` needs no stable identity.
- **Built, not tried by hand, no UI:** ops `getByDeck` (every card of the given decks, the author's view), `save`, `assessRemove` and `remove`, on `/studyDecks/studyCards/api`. Capabilities `studyCards.read|write|delete`, in the `studyDecks` permission group. `save` checks that the deck exists (on insert) and that the picture exists. That makes `studyCards` read `StudyDeckModel` and `StoredImageModel`: an existence check only, like a foreign key, and no deck types are imported.
- **Future idea, deliberately not built: study in either direction, tracked separately.** Showing the answer and guessing the prompt is for now not a separate thing to track. If the user later wants each direction scheduled on its own, `cardSchedules` would add a `direction` to its unique key (`{ userName, cardKey, direction }`) and `reviewLogs` would record it. Nothing in the current build mentions direction, and it can be added in a refactor if it proves needed.

**cardSchedules** (under studyCards): where one user stands on one card. Unique `{ userName, cardKey }`, with `deckKey` denormalized. Fields: decide when building.

**reviewLogs** (under studyCards): append-only, one row per answer, with `userName`, `cardKey`, `deckKey`, `reviewedAt`, `outcome`.

**deckAssignments** (under studyDecks): `userName`, `deckKey`, `assignedBySaId`, `goalDate` (nullable). Unique `{ userName, deckKey }`.

**User progress is derived** from `cardSchedules` and `reviewLogs`. Daily pacing is a pure function of the unseen card count, `goalDate`, and recent throughput. Only `goalDate` is stored.

## Deletion

| Event | Result |
|---|---|
| User deleted | `deckAssignments`, `cardSchedules`, `reviewLogs` deleted (add all to `deleteUserReferences`). Decks, cards, images and PDFs kept |
| Deck deleted | Its cards and assignments deleted, which cascades to their schedules and logs |
| Card deleted | Its schedules and logs deleted. Its image is deleted only if no other card uses it (an **orphan sweep**, see below) |
| Deck deleted, and a picture is shared | A picture used only by cards in the deck goes with it. One that a card in another deck also shows stays |
| Deck unassigned | Only the assignment goes. The user's schedules and logs stay, so re-assigning resumes |
| Image deleted directly | Blocked while a card uses it |
| PDF deleted | Free, since nothing references it |

- A central, server-only relationship registry (like `deleteUserReferences`) defines these rules. Each relationship is fixed as `block` or `cascade`.
- It offers `assessDeletion` (counts of what would be affected) and `executeDeletion` (re-assesses, deletes children first, and returns the removed keys so slices can sync). Both are built and tested (24 tests in `src/__tests__/lib/relationalDelete/`, written before the orphan sweep). Registered so far: `storedImage`, `storedPdf`, `studyDeck` and `studyCard`.
- **Orphan sweep** (added with `studyCards`, decided with the user: preventing the mess now costs less than cleaning it up later). An entity may list `orphanSweeps`: records it points at that go with it **only when nothing else still uses them**. A card sweeps its picture. The sweep runs once over everything the delete will remove, so a deck delete judges a shared picture against all of its cards together, and a card outside the deck that shows the picture keeps it. A swept record is added to `cascades` (so the warning counts it) and deleted last. A sweep never blocks, and it is skipped when something blocks the delete. **Not yet covered by tests.**
- **Slices hear about cascades through a matcher**, not by importing another module's thunk: `isDeletionResultAction` and `removedKeysFor` (`src/lib/relationalDelete/deletionResultMatcher.ts`). `storedImage` and `studyCard` drop the keys a delete removed, whichever entity started it. That keeps a child from importing its parent's slice, which the nesting rule forbids.
- The UI warns in proportion to the assessment, and a picture a card shows is blocked outright (`storedImage` has a `block` child entry for `studyCard`). Deleting the card is how a picture is freed.
- It has its own doc, written with the first module that needed it (`storedImage`): `src/lib/relationalDelete/relationalDelete.readme.md`. The engine is `src/lib/relationalDelete/`, and the study registry is `src/app/studyDeletion/studyDeletionRegistry.ts`. **A module is not finished until its delete rules are in the registry**, including a `children` entry on whatever it points at. The doc could become a skill or a section of `data-module` once the pattern has proved itself.

## Access

- Image and PDF reads are granted to students through a permission bundle. Capability-only, no per-image checks.
- Student-facing deck and card ops filter on the server to decks that are published and assigned to the caller.
- Capabilities: `storedImage` (`read`, `write`, `delete`) and `storedPdf` live in the `storedDocuments` group (`src/permission/groups/storedDocuments.ts`), because pictures and PDFs are stored bytes that know nothing about decks. `storedPdf` has `read`, `write` and `delete`. The `studyDecks` group file was deleted, since a group may not be empty (`defineGroup` throws). Create it again when the first deck module needs a resource. The `studyDecks` group was recreated with `studyDecks`, and `studyCards` was added to it (the user agreed). Planned resources, each added with its module: `deckAssignments`, `cardSchedules`, `reviewLogs` (the default is the `studyDecks` group, but confirm with the user). Ask the user which group before adding any other, per the `permission` skill. Regrouping changes no stored grant, because a capability is only `resource.verb`.
- Students get what they need through a permission bundle that the user builds in Users and Bundles. The API and the client decide which cards a student sees. A new resource is in no bundle until the user adds it.

## Open for later

- Deletion cycles: the engine lists a record as its own cascade if a cycle leads back to it. No cycle exists in the study graph (see `90_cleanupPhase.md`).
- `cardSchedules` fields and the scheduler.
- PDF reading: built, not tried by hand. Open: the single-page timing, the CDN worker, the OCR text layer, a text-heavy PDF, and the box-drawing workflow described under "storedPDF" ("Downstream"), which is a later step with its own planning.
- Studying each direction (prompt to answer, answer to prompt) as separate schedules. A future idea, see "studyCards".
