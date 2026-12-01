import type {
  DeletionAffected,
  DeletionAssessment,
  DeletionRegistry,
  DeletionRemoved,
} from "@/lib/relationalDelete/relationalDeleteTypes";

// The engine. It knows nothing about Mongo: every read and delete is a function in the registry it
// is given, so it can be tested with a fake one. The caller has already connected to the database.

type KeysByEntity = Map<string, Set<string>>;

type DeletionPlan = {
  /** Children before parents, so a failure part way never leaves a record pointing at nothing. */
  steps: DeletionRemoved[];
  cascades: KeysByEntity;
  blockers: KeysByEntity;
};

function addKeys({ keysByEntity, entity, keys }: { keysByEntity: KeysByEntity; entity: string; keys: string[] }) {
  const existing = keysByEntity.get(entity) ?? new Set<string>();
  for (const key of keys) existing.add(key);
  keysByEntity.set(entity, existing);
}

async function planDeletion<Name extends string>({
  registry,
  entity,
  keys,
}: {
  registry: DeletionRegistry<Name>;
  entity: Name;
  keys: string[];
}): Promise<DeletionPlan> {
  const planned = new Map<string, Set<string>>();
  const steps: DeletionRemoved[] = [];
  const cascades: KeysByEntity = new Map();
  const blockers: KeysByEntity = new Map();

  async function collect({ entityName, entityKeys }: { entityName: Name; entityKeys: string[] }) {
    // A key reached by two paths, or by a cycle, is planned once.
    const alreadyPlanned = planned.get(entityName) ?? new Set<string>();
    const newKeys = [...new Set(entityKeys)].filter((key) => !alreadyPlanned.has(key));
    if (newKeys.length === 0) return;
    planned.set(entityName, new Set([...alreadyPlanned, ...newKeys]));

    for (const child of registry[entityName].children) {
      const childKeys = [...new Set(await child.findKeys(newKeys))];
      if (childKeys.length === 0) continue;

      if (child.rule === "block") {
        // Not followed further: nothing below a blocker is deleted, because nothing is.
        addKeys({ keysByEntity: blockers, entity: child.entity, keys: childKeys });
        continue;
      }
      addKeys({ keysByEntity: cascades, entity: child.entity, keys: childKeys });
      await collect({ entityName: child.entity, entityKeys: childKeys });
    }
    steps.push({ entity: entityName, keys: newKeys });
  }

  await collect({ entityName: entity, entityKeys: keys });
  return { steps, cascades, blockers };
}

function toAffected<Name extends string>({
  registry,
  keysByEntity,
}: {
  registry: DeletionRegistry<Name>;
  keysByEntity: KeysByEntity;
}): DeletionAffected[] {
  return [...keysByEntity].map(([entity, keys]) => {
    const { label } = registry[entity as Name];
    return { entity, label: keys.size === 1 ? label.singular : label.plural, count: keys.size };
  });
}

function toAssessment<Name extends string>({
  registry,
  plan,
}: {
  registry: DeletionRegistry<Name>;
  plan: DeletionPlan;
}): DeletionAssessment {
  return {
    cascades: toAffected({ registry, keysByEntity: plan.cascades }),
    blockers: toAffected({ registry, keysByEntity: plan.blockers }),
  };
}

/** What deleting these records would do. Reads only. */
export async function assessDeletion<Name extends string>({
  registry,
  entity,
  keys,
}: {
  registry: DeletionRegistry<Name>;
  entity: Name;
  keys: string[];
}): Promise<DeletionAssessment> {
  return toAssessment({ registry, plan: await planDeletion({ registry, entity, keys }) });
}

export type ExecuteDeletionResult =
  | { ok: true; removed: DeletionRemoved[] }
  | { ok: false; assessment: DeletionAssessment };

/**
 * Assesses again, because the world may have changed since the user was warned, then deletes
 * children first. A blocker stops everything before anything is deleted. It is not a transaction:
 * if a delete fails part way, what is already gone stays gone, and the parent is still there to try again.
 */
export async function executeDeletion<Name extends string>({
  registry,
  entity,
  keys,
}: {
  registry: DeletionRegistry<Name>;
  entity: Name;
  keys: string[];
}): Promise<ExecuteDeletionResult> {
  const plan = await planDeletion({ registry, entity, keys });
  if (plan.blockers.size > 0) return { ok: false, assessment: toAssessment({ registry, plan }) };

  for (const step of plan.steps) {
    await registry[step.entity as Name].deleteKeys(step.keys);
  }
  return { ok: true, removed: plan.steps };
}

/** The reason a delete is blocked, for an error message. */
export function describeBlockers(assessment: DeletionAssessment): string {
  const uses = assessment.blockers.map((blocker) => `${blocker.count} ${blocker.label}`).join(" and ");
  return `It is still used by ${uses}, so it cannot be deleted.`;
}
