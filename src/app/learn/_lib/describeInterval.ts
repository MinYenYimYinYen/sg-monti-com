const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 24 * 60;
const DAYS_PER_MONTH = 30;
const DAYS_PER_YEAR = 365;

/**
 * A length of time as the short label on an answer button: `10m`, `3h`, `5d`, `2mo`, `1y`. It never
 * reads `0m` (the least is `1m`), and it rounds to the nearest whole unit. The cut-offs are a first
 * guess (see 04_LearnerUXPlan.md, "Interval hints"); the scheduler's longest interval is 365 days,
 * so `1y` is the longest label.
 *
 * Under an hour is minutes, under a day is hours, under 30 days is days, under a year is months.
 * A value is moved up a unit when it rounds to the next one (59.6 minutes is `1h`, not `60m`).
 */
export function describeInterval(minutes: number): string {
  const safeMinutes = Math.max(1, minutes);

  const roundedMinutes = Math.round(safeMinutes);
  if (roundedMinutes < MINUTES_PER_HOUR) return `${roundedMinutes}m`;

  const hours = Math.round(safeMinutes / MINUTES_PER_HOUR);
  if (hours < 24) return `${hours}h`;

  const days = Math.round(safeMinutes / MINUTES_PER_DAY);
  if (days < DAYS_PER_MONTH) return `${days}d`;

  const months = Math.round(days / DAYS_PER_MONTH);
  if (days < DAYS_PER_YEAR) return `${Math.max(1, months)}mo`;

  return `${Math.max(1, Math.round(days / DAYS_PER_YEAR))}y`;
}
