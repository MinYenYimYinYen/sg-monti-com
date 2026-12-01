import type { DeletionRegistry, DeletionRule } from "@/lib/relationalDelete/relationalDeleteTypes";

// A registry made of plain objects, so the engine can be tested without Mongo. Each test builds
// the small graph it needs and states every link in the test, so its inputs are visible there.

export type FakeChildLinks<Name extends string> = {
  entity: Name;
  rule: DeletionRule;
  /** For each parent key, the keys of this child that point at it. */
  linksByParentKey: Record<string, string[]>;
};

type FakeEntitySpec<Name extends string> = {
  children?: FakeChildLinks<Name>[];
};

export type FakeDeletion<Name extends string> = { entity: Name; keys: string[] };

/**
 * Labels are the entity name and the name plus "s" ("card", "cards"). `deletions` records every
 * `deleteKeys` call in order, so a test can check what was removed and in what order.
 * `failingEntity` makes that entity's delete throw, to show what a failure part way leaves behind.
 */
export function makeFakeRegistry<Name extends string>({
  entities,
  failingEntity,
}: {
  entities: Record<Name, FakeEntitySpec<Name>>;
  failingEntity?: Name;
}) {
  const deletions: FakeDeletion<Name>[] = [];
  const registry = {} as DeletionRegistry<Name>;

  for (const entity of Object.keys(entities) as Name[]) {
    const spec = entities[entity];
    registry[entity] = {
      label: { singular: entity, plural: `${entity}s` },
      deleteKeys: async (keys) => {
        if (entity === failingEntity) throw new Error(`Could not delete ${entity}`);
        deletions.push({ entity, keys });
      },
      children: (spec.children ?? []).map((child) => ({
        entity: child.entity,
        rule: child.rule,
        findKeys: async (parentKeys) => parentKeys.flatMap((parentKey) => child.linksByParentKey[parentKey] ?? []),
      })),
    };
  }

  return { registry, deletions };
}
