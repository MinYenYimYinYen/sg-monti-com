/**
 * True when a request of this thunk type is in flight. `activeRequests` (in `uiSlice`) holds
 * `<typePrefix>-<params hash>` for every one, including those that show no spinner, which is how a
 * screen knows a reorder is still waiting for the server (see store.readme.md, "Per-thunk loading").
 */
export function hasActiveRequest({
  activeRequests,
  typePrefix,
}: {
  activeRequests: string[];
  typePrefix: string;
}): boolean {
  return activeRequests.some((requestId) => requestId.startsWith(`${typePrefix}-`));
}
