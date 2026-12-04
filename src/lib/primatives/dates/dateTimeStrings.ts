import { format, parseISO } from "date-fns";

/**
 * Utility functions on ISO instants (`2026-03-01T15:04:05.000Z`), as strings in and strings out, so
 * no `Date` object leaks into the application. The calendar-day counterpart is `dateStrings`.
 *
 * There is deliberately no `now`: the study screen has one frozen clock (`queueAsOf`), and a helper
 * that read the real time would let a second one in.
 *
 * Adding days adds 24-hour blocks, so a card due "in 3 days" is due 72 hours on, across a daylight
 * saving change. `dayOf` and `startOfDay` use the device's local time, like `dateStrings.today`.
 */

const MS_PER_MINUTE = 60 * 1000;
const MS_PER_DAY = 24 * 60 * MS_PER_MINUTE;

function toMs(instant: string): number {
  return new Date(instant).getTime();
}

function addMinutes({ instant, minutes }: { instant: string; minutes: number }): string {
  return new Date(toMs(instant) + minutes * MS_PER_MINUTE).toISOString();
}

function addDays({ instant, days }: { instant: string; days: number }): string {
  return new Date(toMs(instant) + days * MS_PER_DAY).toISOString();
}

/** True when `instant` is the same moment as `limit`, or earlier. */
function isAtOrBefore({ instant, limit }: { instant: string; limit: string }): boolean {
  return toMs(instant) <= toMs(limit);
}

function earlierOf({ first, second }: { first: string; second: string }): string {
  return isAtOrBefore({ instant: first, limit: second }) ? first : second;
}

function laterOf({ first, second }: { first: string; second: string }): string {
  return isAtOrBefore({ instant: first, limit: second }) ? second : first;
}

/** Minutes from `from` to `to`, negative when `to` is earlier. May be fractional. */
function minutesBetween({ from, to }: { from: string; to: string }): number {
  return (toMs(to) - toMs(from)) / MS_PER_MINUTE;
}

/** The local calendar day (`yyyy-MM-dd`) an instant falls on. */
function dayOf(instant: string): string {
  return format(new Date(instant), "yyyy-MM-dd");
}

/** The instant a local calendar day (`yyyy-MM-dd`) begins. */
function startOfDay(date: string): string {
  return parseISO(date).toISOString();
}

export const dateTimeStrings = {
  addMinutes,
  addDays,
  isAtOrBefore,
  earlierOf,
  laterOf,
  minutesBetween,
  dayOf,
  startOfDay,
};
