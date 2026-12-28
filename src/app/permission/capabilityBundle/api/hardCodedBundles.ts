import type { CapabilityBundleDoc } from "@/app/permission/capabilityBundle/CapabilityBundleTypes";
import { STUDY_LEARNER_CAPABILITIES } from "@/app/studyDecks/deckAssignments/deckAssignmentConst";
import { can } from "@/permission/can";
import type { Capability } from "@/permission/PermissionTypes";

// Bundles defined in code, so they always exist and cannot drift. They are listed ahead of the
// stored ones, their keys are reserved (a stored bundle cannot use one), and access resolution
// reads them the same way as stored bundles. Keep this file free of server-only imports: the
// Bundles screen uses isHardCodedBundleKey on the client.

// The type requires timestamps and these bundles have no stored document.
const BUILT_IN_TIMESTAMP = "2026-01-01T00:00:00.000Z";

const accountantCapabilities: Capability[] = [
  can.ccImportRows.read,
  can.ccImportRows.write,
  can.ccFormatAccounts.read,
  can.ccFormatAccounts.write,
  can.ccCardAssignments.read,
  can.ccCardAssignments.write,
  can.ccMerchantMappings.read,
  can.ccMerchantMappings.write,
  can.ccMerchantMappings.delete,
  can.ccSkipRules.read,
  can.ccSkipRules.write,
  can.ccSkipRules.delete,
  can.ccMapDecisions.write,
  can.ccExpensePlans.read,
  // Creates real, irreversible records in the live books.
  can.qboExpensePostings.write,
  can.qboVendors.write,
  can.qboAccounts.read,
  can.qboVendors.read,
  can.qboEmployees.read,
  can.qboCustomers.read,
];

const cardholderCapabilities: Capability[] = [
  can.ccTransactionEntries.read,
  can.ccTransactionEntries.write,
  can.ccTransactionEntries.delete,
];

// A tech files a plain note and nothing else. Filing on a kiosk also asks for the author's own login.
const maintenanceRequestCapabilities: Capability[] = [can.maintenanceRequests.write];

// Kevin: the inbox reads the whole equipment graph, so it needs read on all five resources, and
// `users.read` to show who filed each request (it also lets him see user emails). He also holds
// `delete` on all five, which covers removing records and merging (merge is `delete` on the resource).
const maintenanceExecutionCapabilities: Capability[] = [
  can.users.read,
  can.maintenanceRequests.read,
  can.maintenanceRequests.write,
  can.maintenanceRequests.delete,
  can.maintenanceIssues.read,
  can.maintenanceIssues.write,
  can.maintenanceIssues.delete,
  can.equipment.read,
  can.equipment.write,
  can.equipment.delete,
  can.parts.read,
  can.parts.write,
  can.parts.delete,
  can.equipmentClasses.read,
  can.equipmentClasses.write,
  can.equipmentClasses.delete,
];

// A learner studies the decks assigned to them. This is the same set `deckAssignments.save` grants.
const flashCardLearnerCapabilities: Capability[] = [...STUDY_LEARNER_CAPABILITIES];

// The admin screens read users and employees (assignments, progress), and `users.read` also lets
// them see user emails. `studyProgress.read` exposes named people's study records. The deletes are
// administrator-level because they also remove learner progress. The learner set is included
// because a manager must hold what they grant when assigning a deck. `claudeRequests.write` is for
// writing cards with Claude.
const flashCardAdminCapabilities: Capability[] = [
  can.users.read,
  can.employees.read,
  can.studyDecks.read,
  can.studyDecks.write,
  can.studyDecks.delete,
  can.studyCards.read,
  can.studyCards.write,
  can.studyCards.delete,
  can.deckAssignments.read,
  can.deckAssignments.write,
  can.deckAssignments.delete,
  can.studyProgress.read,
  can.storedImage.read,
  can.storedImage.write,
  can.storedImage.delete,
  can.storedPdf.read,
  can.storedPdf.write,
  can.storedPdf.delete,
  can.claudeRequests.write,
  ...flashCardLearnerCapabilities,
];

export const HARD_CODED_BUNDLES: readonly CapabilityBundleDoc[] = [
  {
    bundleKey: "accountant",
    name: "Accountant",
    description: "Credit card import, review and posting to QuickBooks",
    capabilities: accountantCapabilities,
    createdAt: BUILT_IN_TIMESTAMP,
    updatedAt: BUILT_IN_TIMESTAMP,
  },
  {
    bundleKey: "cardholder",
    name: "Cardholder",
    description: "Categorize your own credit card transactions",
    capabilities: cardholderCapabilities,
    createdAt: BUILT_IN_TIMESTAMP,
    updatedAt: BUILT_IN_TIMESTAMP,
  },
  {
    bundleKey: "maintenanceRequest",
    name: "Maintenance Reporter",
    description: "File a note about equipment that needs attention",
    capabilities: maintenanceRequestCapabilities,
    createdAt: BUILT_IN_TIMESTAMP,
    updatedAt: BUILT_IN_TIMESTAMP,
  },
  {
    bundleKey: "maintenanceExecution",
    name: "Maintenance",
    description: "Triage notes, record the work done, and look after equipment, classes and parts",
    capabilities: maintenanceExecutionCapabilities,
    createdAt: BUILT_IN_TIMESTAMP,
    updatedAt: BUILT_IN_TIMESTAMP,
  },
  {
    bundleKey: "flashCardLearner",
    name: "Flash Card Learner",
    description: "Study the decks assigned to you",
    capabilities: flashCardLearnerCapabilities,
    createdAt: BUILT_IN_TIMESTAMP,
    updatedAt: BUILT_IN_TIMESTAMP,
  },
  {
    bundleKey: "flashCardAdmin",
    name: "Flash Card Admin",
    description: "Build decks and cards, assign decks and review progress",
    capabilities: flashCardAdminCapabilities,
    createdAt: BUILT_IN_TIMESTAMP,
    updatedAt: BUILT_IN_TIMESTAMP,
  },
];

export function isHardCodedBundleKey(bundleKey: string): boolean {
  return HARD_CODED_BUNDLES.some((bundle) => bundle.bundleKey === bundleKey);
}

/** The built-in bundles first, then the stored ones. */
export function withHardCodedBundles<Stored extends CapabilityBundleDoc>(
  stored: readonly Stored[],
): CapabilityBundleDoc[] {
  return [...HARD_CODED_BUNDLES, ...stored];
}

/** Of the built-in bundles, those among the given keys, for merging into a keyed stored lookup. */
export function hardCodedBundlesForKeys(bundleKeys: readonly string[]): CapabilityBundleDoc[] {
  return HARD_CODED_BUNDLES.filter((bundle) => bundleKeys.includes(bundle.bundleKey));
}
