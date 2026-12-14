import { defineGroup } from "@/permission/defineGroup";

// What a card holder does with their own credit card transactions. Kept apart from the accounting
// group so that holding entry never brings the power to post to QuickBooks.
export const cardEntryGroup = defineGroup({
  key: "cardEntry",
  name: "Card entry",
  description: "Card holders categorizing their own credit card transactions",
  resources: {
    // Ownership is enforced in the handler through the card assignments, not by a verb: a card
    // holder reaches only the rows of cards assigned to them. `write` can create a merchant
    // mapping, which becomes a suggestion for everyone, so assign it to people trusted to guess
    // sensibly. It never replaces an existing vendor and never creates a vendor or account in
    // QuickBooks. `delete` clears the holder's own entry on a row, never a shared mapping.
    ccTransactionEntries: {
      name: "Credit card transaction entries",
      verbs: ["read", "write", "delete"],
    },
  },
});
