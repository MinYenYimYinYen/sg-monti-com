import {
  CardholderFlagReason,
  EntryFlagReason,
} from "@/app/qbo/importCCTxn/types/ImportRowTypes";

/** What the accountant reads next to a row a cardholder asked for help with. */
export const entryFlagReasonLabels: Record<EntryFlagReason, string> = {
  unknownVendor: "Does not know the vendor",
  unknownCategory: "Does not know the category",
  inventoryPurchase: "Inventory purchase, handled in QuickBooks",
  unexpectedVendor: "Picked a different vendor than the one saved",
  other: "Needs help",
};

/** What the cardholder picks from. Written for them, in the first person. */
export const cardholderFlagChoiceLabels: Record<CardholderFlagReason, string> = {
  unknownVendor: "I don't know the vendor",
  unknownCategory: "I don't know the category",
  inventoryPurchase: "Inventory purchase",
  other: "Other (tell us in the note)",
};
