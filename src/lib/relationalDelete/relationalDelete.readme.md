# Relational delete

How a delete respects the records that point at the thing being deleted. Written with the first module that needed it (`storedImage`). The planned outcomes for the study modules are in `src/app/agTest/planning/01_dataRequirements.md` ("Deletion").

> **Agents:** read this before adding or changing a `remove` op, or before adding a module that points at another record.

## The idea

Every relationship is fixed as one of two rules:

- **`block`**: the delete is refused while any such record exists. A picture a card uses cannot be deleted.
- **`cascade`**: those records are deleted too, children first. Deleting a deck deletes its cards.

There is no third "ask" mode. The user is *warned* in proportion to what would be affected, but the rule itself never depends on a click.

## Files

| File | Role |
|---|---|
| `src/lib/relationalDelete/relationalDeleteTypes.ts` | Client-safe vocabulary: `DeletionRule`, `DeletionAssessment`, `DeletionResult`, and the registry shape. The UI and the contracts import these |
| `src/lib/relationalDelete/relationalDelete.ts` | The engine: `assessDeletion`, `executeDeletion`, `describeBlockers`. Knows nothing about Mongo, so a test can give it a fake registry |
| `src/app/studyDeletion/studyDeletionRegistry.ts` | The study graph: one entity per module, each with `deleteKeys` and its `children`. Server only, because it holds the models |

The study registry lives in `src/app/studyDeletion/`, the lowest folder above every study module, because it must import all of their models and a child module never imports its parent. The engine and types are in `src/lib` so a second feature could build its own registry. If that happens, the registry location can be generalized then.

## How an op uses it

An entity gets two ops, both gated by that resource's `delete` capability:

- `assessRemove`: reads only. Returns a `DeletionAssessment` (`cascades` and `blockers`, each as `{ entity, label, count }`). The UI calls this when the user starts a delete.
- `remove`: calls `executeDeletion`, which **assesses again** (the world may have changed since the warning), refuses if anything blocks, otherwise deletes children first. It returns `{ removed: [{ entity, keys }] }`. A refusal is a `VALIDATION_ERROR` with `describeBlockers` as the message.

The handler asks the registry through `assessStudyDeletion` and `executeStudyDeletion`, never through a model directly.

## How the client uses it

- The slice keeps a `removalReview` (the key and its assessment, null while loading). The dialog reads it, so no component looks at a thunk result.
- `remove.fulfilled` drops every key in `removed` for its own entity. A slice for another entity listens to the same thunk with an `extraReducers` case, so a cascade also clears the children from their slices.
- `remove.rejected` clears the review. The thunk has already toasted why.
- The dialog (`StoredImageRemoveDialog`) is the pattern to copy: a blocker replaces the Delete button with an explanation, a cascade names what goes with it.

## Adding a module

1. Add its entity to `studyDeletionRegistry.ts`: `label`, `deleteKeys`, and `children` for whatever points at it.
2. On every entity it **points at**, add a `children` entry saying how to find its records and which rule applies. This is the step that is easy to forget: the new module is not finished until the thing it references knows about it.
3. Add `assessRemove` and `remove` to its contract and route (`capability` from `can.<resource>.delete`), and the two thunks and slice cases.
4. If it stores a `userName` and is deleted with a user, it also goes in `deleteUserReferences`. That is a separate rule: deleting a user is not a relational delete.

## Limits

- **Not a transaction.** Children are deleted first, so a failure part way leaves the parent in place and the delete can be run again. A record is never left pointing at nothing.
- **Blockers are not followed.** Nothing below a blocking record is counted as affected, because nothing is deleted.
- **Counts, not names.** The assessment says "3 cards", not which ones. If a screen needs to list them, add it to the assessment then.
- **Keys only.** `findKeys` and `deleteKeys` take and return natural keys, never `_id`.