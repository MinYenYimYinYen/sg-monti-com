/** The tray's headline: how many of the person's own card transactions still need a vendor or an account. */
export function describeWaitingCardTransactions(unmappedCount: number): string {
  return unmappedCount === 1
    ? "1 of your credit card transactions needs a vendor or an account."
    : `${unmappedCount} of your credit card transactions need a vendor or an account.`;
}
