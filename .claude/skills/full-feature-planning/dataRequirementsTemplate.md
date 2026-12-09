# Data requirements

Settled in the planning conversations. Fields marked "decide when building" are intentionally open.

> **Agents:** read this before implementing or changing any module listed here.

Reference: `src/app/studyDecks/` (file layout of a data module) and `src/app/agTest/planning/01_dataRequirements.md` (a finished example). A deviation can be valid; discuss it with the user first.

## Layout and nesting rule

```
src/app/
  <rootModule>/
    <childModule>/
  <leafModule>/
```

- **Nest what is inherently coupled.** A module sits under the module it cannot exist without, or the one it only has meaning as a view of. A module sits in the lowest module that contains everything it reads.
- **Imports never form a cycle.** Dependencies point one way: <list the direction>.
- **Data modules** (they own a model): a parent may import its children to hydrate. A child never imports its parent (it holds a key string, not parent types). A child may do an existence check on what it points at, like a foreign key: no types, no slices.
- **Derived modules** (no model: they join or fold data modules): may import the data modules in their own subtree or above. In return they are **leaves**: no data module imports them.
- Pure logic lives with the data it works on.

## Conventions

- Keys: <how and where minted, how validated>. Saves are upserts on the key; identical content is ignored.
- Dates are strings (`yyyy-MM-dd` for days, ISO for instants).
- Data modules export only their `Doc` type. Hydrated types are defined only when a screen needs them, in the lowest module containing everything they join.
- Not loaded = empty array or base object, never `undefined` or `null` checks.
- Authored content stores `saId` and is kept when a user is deleted. Per-user records store `userName` and are deleted with the user.

## Modules

**<moduleName>** (under <parent>)
- `<Name>Doc`: <fields>.
- Ops: <list>. Capabilities: `<resource>.read|write|delete`.
- <decisions, with the reason, and what is "decide when building">

## Deletion

| Event | Result |
|---|---|
| <X deleted> | <what is deleted (cascade), blocked, or swept> |

Each relationship is fixed as `block` or `cascade`. Read `src/lib/relationalDelete/relationalDelete.readme.md` before adding any `remove` op. A module is not finished until its delete rules are in the registry.

## Access

- Capability group and resource per module (use the `permission` skill; ask the user which group).
- What each kind of user's bundle needs.

## Open for later

- <item, and the step that settles it>
