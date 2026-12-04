import type { TabNavItem } from "@/components/PageLayout/TabNav";
import type { CapabilityRequirement } from "@/permission/PermissionTypes";

/** A tab and what a user must hold to open it. */
export type GatedTab = TabNavItem & { requirement: CapabilityRequirement };

/**
 * The tabs this user may open. A tab they cannot open is left out, not greyed, because the whole
 * route is gated and a link to a refusal is clutter. `allows` is the same check the page gates use.
 */
export function visibleTabs({
  tabs,
  allows,
}: {
  tabs: readonly GatedTab[];
  allows: (requirement: CapabilityRequirement) => boolean;
}): TabNavItem[] {
  return tabs
    .filter((tab) => allows(tab.requirement))
    .map(({ label, href, icon }) => ({ label, href, icon }));
}
