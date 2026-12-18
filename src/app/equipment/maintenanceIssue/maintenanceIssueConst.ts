export const MAINTENANCE_ISSUE_LIST_STALE_MS = 5 * 60 * 1000;

/** The kinds of work a line can record. Stored by these names; the table below gives the screen's. */
export const PART_WORK_TYPE_KEYS = ["fixed", "replaced", "serviced", "vendorRepair"] as const;

/** Whether a work type takes a field: not at all, if there is one to give, or it must be given. */
export type WorkFieldUse = "none" | "optional" | "required";

/**
 * What each work type is and which fields of a work line it takes. One table drives the form (which
 * inputs show), the draft and server checks (what is refused or required) and the reports (cost is
 * the price on lines that have one). `serviced` is routine work: lubricating, cleaning, adjusting.
 * `vendorRepair` is a repair sent out, so it has a bill.
 */
export const PART_WORK_TYPES = {
  fixed: { label: "Fixed", vendor: "none", price: "none" },
  serviced: { label: "Serviced", vendor: "none", price: "none" },
  replaced: { label: "Replaced", vendor: "optional", price: "optional" },
  vendorRepair: { label: "Vendor Repair", vendor: "required", price: "required" },
} as const satisfies Record<(typeof PART_WORK_TYPE_KEYS)[number], { label: string; vendor: WorkFieldUse; price: WorkFieldUse }>;

/** The order the buttons show in. */
export const PART_WORK_TYPE_ORDER = ["fixed", "serviced", "replaced", "vendorRepair"] as const;
