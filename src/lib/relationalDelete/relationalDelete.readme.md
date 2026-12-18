# Relational delete

How a delete respects the records that point at the thing being deleted. Written with the first module that needed it (`storedImage`).
> **Agents:** read this before adding or changing a `remove` op, or before adding a module that points at another record.

## The idea

Every relationship is fixed as one of two rules:

- **`block`**: the delete is refused while any such record exists. A picture a card uses cannot be deleted.
- **`cascade`**: those records are deleted too, children first. Deleting a deck deletes its cards.

There is no third "ask" mode. The user is *warned* in proportion to what would be affected, but the rule itself never depends on a click.

## Orphan sweeps (the opposite direction)

`block` and `cascade` look at records that point **at** the one being deleted. Some records point the other way: a card points at a picture, and several cards can show the same picture. Deleting a card should delete its picture, but only if no other card still shows it. That is an **orphan sweep**, declared on the entity that does the pointing:

```ts
studyCard: {
  // ...
  orphanSweeps: [{
    entity: "storedImage",
    findReferencedKeys: (cardKeys) => /* the pictures these cards show */,
    findStillUsedKeys: ({ candidateKeys, deletingKeys }) => /* of those pictures, the ones a card NOT being deleted still shows */,
  }],
}
```

- The sweep runs **once, after everything is collected**, over every record the delete will remove. A deck delete therefore judges a shared picture against all of the deck's cards together: it goes if only they use it, and stays if a card in another deck also shows it.
- `findStillUsedKeys` must **exclude** the records being deleted (`deletingKeys`), because they are going.
- A swept record is added to `cascades`, so the warning counts it, and it is deleted last. It is never a blocker.
- It is skipped when something blocks the delete, because a blocked delete removes nothing and so frees nothing.
- A swept record is not swept further. It was unused, so nothing points at it.
- The reverse protection is a normal `block`: a picture a card shows cannot be deleted directly (`storedImage` has a `block` child entry for `studyCard`).

## Files

| File | Role |
|---|---|
| `src/lib/relationalDelete/relationalDeleteTypes.ts` | Client-safe vocabulary: `DeletionRule`, `DeletionAssessment`, `DeletionResult`, and the registry shape. The UI and the contracts import these |
| `src/lib/relationalDelete/relationalDelete.ts` | The engine: `assessDeletion`, `executeDeletion`, `describeBlockers`. Knows nothing about Mongo, so a test can give it a fake registry |
| `src/lib/relationalDelete/deletionResultMatcher.ts` | Client-safe. `isDeletionResultAction` and `removedKeysFor`, so a slice can drop records another entity's delete removed, without importing that entity's thunk |
| `src/app/studyDecks/deletion/studyDeletionRegistry.ts` | The study graph: one entity per module, each with `deleteKeys` and its `children`. Server only, because it holds the models |
| `src/app/equipment/deletion/equipmentDeletionRegistry.ts` | The equipment graph (classes, parts, equipment, requests, issues). It has self-nesting entities (part in part, equipment in equipment); a test covers that |

Each feature's registry lives in a `deletion/` folder inside that feature (`studyDecks/deletion/`, `equipment/deletion/`), because it must import all of the feature's models and a child module never imports its parent. The engine and types are in `src/lib` so any feature can build its own registry.

## How an op uses it

An entity gets two ops, both gated by that resource's `delete` capability:

- `assessRemove`: reads only. Returns a `DeletionAssessment` (`cascades` and `blockers`, each as `{ entity, label, count }`). The UI calls this when the user starts a delete.
- `remove`: calls `executeDeletion`, which **assesses again** (the world may have changed since the warning), refuses if anything blocks, otherwise deletes children first. It returns `{ removed: [{ entity, keys }] }`. A refusal is a `VALIDATION_ERROR` with `describeBlockers` as the message.

The handler asks the registry through `assessStudyDeletion` and `executeStudyDeletion`, never through a model directly.

## How the client uses it

- The slice keeps a `removalReview` (the key and its assessment, null while loading). The dialog reads it, so no component looks at a thunk result.
- `remove.fulfilled` clears the review. The records themselves leave state through `builder.addMatcher(isDeletionResultAction, ...)`, which reads `removedKeysFor({ result, entity })`. Every slice whose entity can be removed by a cascade or a sweep does this, so a deck delete clears its cards, and a card delete clears the picture it swept, without any slice importing another's thunk. `storedImageSlice` and `studyCardSlice` are the examples.
- `remove.rejected` clears the review. The thunk has already toasted why.
- The dialog (`StoredImageRemoveDialog`) is the pattern to copy: a blocker replaces the Delete button with an explanation, a cascade names what goes with it.

## Adding a module

1. Add its entity to its feature's registry (`studyDeletionRegistry.ts`, `equipmentDeletionRegistry.ts`): `label`, `deleteKeys`, and `children` for whatever points at it.
2. On every entity it **points at**, add a `children` entry saying how to find its records and which rule applies. This is the step that is easy to forget: the new module is not finished until the thing it references knows about it.
3. Add `assessRemove` and `remove` to its contract and route (`capability` from `can.<resource>.delete`), and the two thunks and slice cases.
4. If it stores a `userName` and is deleted with a user, it also goes in `deleteUserReferences`. That is a separate rule: deleting a user is not a relational delete.

## Limits

- **Not a transaction.** Children are deleted first, so a failure part way leaves the parent in place and the delete can be run again. A record is never left pointing at nothing.
- **Blockers are not followed.** Nothing below a blocking record is counted as affected, because nothing is deleted.
- **Counts, not names.** The assessment says "3 cards", not which ones. If a screen needs to list them, add it to the assessment then.
- **Keys only.** `findKeys` and `deleteKeys` take and return natural keys, never `_id`.