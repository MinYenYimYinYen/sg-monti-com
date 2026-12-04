import {
  loadAssignmentContext,
  refusal,
  saveHoldings,
} from "@/app/permission/userCapabilities/api/assignmentHelpers";
import type { UserCapabilitiesDoc } from "@/app/permission/userCapabilities/UserCapabilitiesTypes";
import { capabilityRegistry } from "@/permission/capabilityRegistry";
import { canAssign } from "@/permission/logic/assignmentGuards";
import { addDirectMany } from "@/permission/logic/userCapabilityLogic";
import type { Capability } from "@/permission/PermissionTypes";

export type GrantDirectResult =
  | { ok: true; doc: UserCapabilitiesDoc; added: Capability[] }
  | { ok: false; missing: Capability[] };

/**
 * Gives a user direct capabilities, under the same rules as the Users screen: the target must be a
 * real user the caller may manage, a capability the user already holds (directly or through a
 * bundle) is skipped, and a caller who is not a superuser may only hand out what they hold
 * themselves. The one place those rules live, so a feature that grants access as part of its own
 * job (assigning a study deck) cannot drift from the permission screens.
 *
 * Returns `{ ok: false, missing }` when the caller lacks some of what would be newly granted, so
 * each caller can word the refusal for its own screen. Nothing is written in that case. An unknown
 * capability string, or a target that cannot be managed, throws.
 */
export async function grantDirectCapabilities({
  userName,
  capabilities,
}: {
  userName: unknown;
  capabilities: readonly string[];
}): Promise<GrantDirectResult> {
  const { actor, userName: targetUserName, holdings, bundles } = await loadAssignmentContext({ userName });

  const result = addDirectMany({ user: holdings, capabilities, bundles, registry: capabilityRegistry });
  if (!result.ok) throw refusal(`That capability does not exist: ${result.capability}.`);

  // Only what is newly granted counts: a capability the user already holds gives them nothing new.
  const allowed = canAssign({
    actorIsSuperUser: actor.isSuperUser,
    actorCapabilities: actor.capabilities,
    granting: result.added,
  });
  if (!allowed.allowed) return { ok: false, missing: allowed.missing };

  const doc = await saveHoldings({
    userName: targetUserName,
    bundleKeys: holdings.bundleKeys,
    capabilities: result.capabilities,
  });
  return { ok: true, doc, added: result.added };
}
