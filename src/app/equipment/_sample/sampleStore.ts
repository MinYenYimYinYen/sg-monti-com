import { AppError } from "@/lib/errors/AppError";
import { buildSampleData, type SampleData } from "@/app/equipment/_sample/sampleData";

// TEMPORARY (see `returnSampleData.ts`). The routes read and write this set in server memory while the
// flag is on, so saves show up on the next fetch until the dev server restarts. Nothing reaches the db.

let store: SampleData | null = null;

/** The live sample set, built on first use. */
export function sampleStore(): SampleData {
  store ??= buildSampleData();
  return store;
}

/**
 * Replaces the record with this key in `list`, or adds it. `createdAt` is kept, `updatedAt` moves, and
 * `keep` carries over fields a save must not touch (an issue's closure). A property left out of
 * `params` is gone from the result, as with a real save.
 */
export function upsertSample<T extends { createdAt: string; updatedAt: string }>({
  list,
  keyField,
  params,
  keep,
}: {
  list: T[];
  keyField: keyof T;
  params: Omit<T, "createdAt" | "updatedAt">;
  keep?: (existing: T) => Partial<T>;
}): T {
  const key = (params as Record<keyof T, unknown>)[keyField];
  const index = list.findIndex((item) => item[keyField] === key);
  const now = new Date().toISOString();
  const existing = index >= 0 ? list[index] : undefined;
  const next = {
    ...params,
    ...(existing && keep ? keep(existing) : {}),
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  } as T;
  if (existing) list[index] = next;
  else list.push(next);
  return next;
}

/** The refusal every delete gets while sample data is on. */
export function sampleDeleteRefusal(): AppError {
  return new AppError({
    message: "Sample data is on (returnSampleData), so nothing can be deleted.",
    type: "VALIDATION_ERROR",
    statusCode: 400,
  });
}
