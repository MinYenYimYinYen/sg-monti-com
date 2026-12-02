import {
  format,
  subDays as fnsSubDays,
  addDays as fnsAddDays,
  subWeeks,
  addWeeks,
  subMonths,
  addMonths,
  subYears,
  addYears,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  startOfYear,
  endOfYear,
  parseISO,
  isWithinInterval,
  isWeekend,
  differenceInCalendarDays,
} from "date-fns";
import { TRange } from "@/lib/primatives/tRange/TRange";

/**
 * Utility functions that return ISO date strings (yyyy-MM-dd).
 * Mimics date-fns function names but returns strings immediately
 * to avoid timezone confusion throughout the application.
 */

function today(): string {
  return format(new Date(), "yyyy-MM-dd");
}

function daysAgo(n: number): string {
  return format(fnsSubDays(new Date(), n), "yyyy-MM-dd");
}

function daysFromNow(n: number): string {
  return format(fnsAddDays(new Date(), n), "yyyy-MM-dd");
}

function weeksAgo(n: number): string {
  return format(subWeeks(new Date(), n), "yyyy-MM-dd");
}

function weeksFromNow(n: number): string {
  return format(addWeeks(new Date(), n), "yyyy-MM-dd");
}

function monthsAgo(n: number): string {
  return format(subMonths(new Date(), n), "yyyy-MM-dd");
}

function monthsFromNow(n: number): string {
  return format(addMonths(new Date(), n), "yyyy-MM-dd");
}

function yearsAgo(n: number): string {
  return format(subYears(new Date(), n), "yyyy-MM-dd");
}

function yearsFromNow(n: number): string {
  return format(addYears(new Date(), n), "yyyy-MM-dd");
}

function weekStart(): string {
  return format(startOfWeek(new Date()), "yyyy-MM-dd");
}

function weekEnd(): string {
  return format(endOfWeek(new Date()), "yyyy-MM-dd");
}

function monthStart(): string {
  return format(startOfMonth(new Date()), "yyyy-MM-dd");
}

function monthEnd(): string {
  return format(endOfMonth(new Date()), "yyyy-MM-dd");
}

function yearStart(): string {
  return format(startOfYear(new Date()), "yyyy-MM-dd");
}

function yearEnd(): string {
  return format(endOfYear(new Date()), "yyyy-MM-dd");
}

function padDateRange(dateRange: TRange<string>, days: number) {
  return {
    min: format(fnsAddDays(parseISO(dateRange.min), -days), "yyyy-MM-dd"),
    max: format(fnsAddDays(parseISO(dateRange.max), days), "yyyy-MM-dd"),
  };
}

function addDays(date: string, days: number) {
  return format(fnsAddDays(parseISO(date), days), "yyyy-MM-dd");
}

function subDays(date: string, days: number) {
  return format(fnsSubDays(parseISO(date), days), "yyyy-MM-dd");
}

/** The Sunday that starts the Sunday–Saturday week containing `date`. */
function weekStartOf(date: string): string {
  return format(startOfWeek(parseISO(date), { weekStartsOn: 0 }), "yyyy-MM-dd");
}

/** The Saturday that ends the Sunday–Saturday week containing `date`. */
function weekEndOf(date: string): string {
  return format(endOfWeek(parseISO(date), { weekStartsOn: 0 }), "yyyy-MM-dd");
}

/**
 * Widens a range so it starts on a Sunday and ends on a Saturday.
 * An invalid or incomplete range is returned unchanged.
 */
function expandToFullWeeks(dateRange: TRange<string>): TRange<string> {
  if (!isValidDateRange(dateRange)) return dateRange;
  return { min: weekStartOf(dateRange.min), max: weekEndOf(dateRange.max) };
}

function isInRange(date: string, dateRange: TRange<string>): boolean {
  const parsedDate = parseISO(date);
  const parsedMin = parseISO(dateRange.min);
  const parsedMax = parseISO(dateRange.max);

  return isWithinInterval(parsedDate, { start: parsedMin, end: parsedMax });
}

function isWeekDay(date: string): boolean {
  const parsedDate = parseISO(date);
  return !isWeekend(parsedDate);
}

function nextMonday(date: string): string {
  const parsed = parseISO(date);
  // getDay(): 0=Sun, 1=Mon, ..., 6=Sat
  const day = parsed.getDay();
  // Days until next Monday: Sun→1, Mon→7, Tue→6, Wed→5, Thu→4, Fri→3, Sat→2
  const daysUntilMonday = day === 0 ? 1 : 8 - day;
  return format(fnsAddDays(parsed, daysUntilMonday), "yyyy-MM-dd");
}

//If I call this on Saturday, it will return the next Monday
function todayToWeekday() {
  const date = today();
  if (isWeekDay(date)) return date;
  return nextMonday(date);
}

function isValidDateRange(dateRange: TRange<string> | null): boolean {
  if (!dateRange) return false;
  const start = parseISO(dateRange.min);
  const end = parseISO(dateRange.max);
  return !isNaN(start.getTime()) && !isNaN(end.getTime()) && start <= end;
}

function dateRangeFromDate(
  dateRange: TRange<string>,
  date: string,
): TRange<string> | null {
  if (!isValidDateRange(dateRange)) return null;

  if (dateRange.max < date) return null; // entirely past
  if (dateRange.min > date) return dateRange; // entirely future
  return { min: date, max: dateRange.max }; // today is within range
}

function dateRangeToDate(
  dateRange: TRange<string>,
  date: string,
): TRange<string> | null {
  if (!isValidDateRange(dateRange)) return null;
  if (dateRange.min > date) return null; // entirely future
  if (dateRange.max <= date) return dateRange; // entirely past (all elapsed)
  return { min: dateRange.min, max: date }; // date is within range
}

type WeekdayInclude = { start?: boolean; end?: boolean };

/**
 * Counts weekdays (Mon–Fri) in a date range.
 * By default both endpoints are included (`include.start` and `include.end` both default to `true`).
 * Pass `{ start: false }` or `{ end: false }` to exclude an endpoint.
 * Exclusion is handled by advancing/retreating the boundary by one calendar day before the
 * arithmetic runs, so weekend endpoints are handled correctly (excluding a Saturday start
 * does not accidentally subtract a weekday).
 * O(1) — uses arithmetic instead of allocating a day array.
 */
function countWeekdays(
  dateRange: TRange<string>,
  include: WeekdayInclude = {},
): number {
  if (!isValidDateRange(dateRange)) return 0;

  const { start: includeStart = true, end: includeEnd = true } = include;

  let start = parseISO(dateRange.min);
  let end = parseISO(dateRange.max);

  // Shift boundaries inward for excluded endpoints
  if (!includeStart) start = fnsAddDays(start, 1);
  if (!includeEnd) end = fnsSubDays(end, 1);

  // After shifting, the range may have collapsed
  if (end < start) return 0;

  const totalDays = differenceInCalendarDays(end, start) + 1;
  const fullWeeks = Math.floor(totalDays / 7);
  const remainder = totalDays % 7;

  // Count weekdays in the partial week starting from start's day-of-week
  const startDay = start.getDay(); // 0=Sun, 6=Sat
  let partialWeekdays = 0;
  for (let i = 0; i < remainder; i++) {
    const d = (startDay + i) % 7;
    if (d !== 0 && d !== 6) partialWeekdays++;
  }

  return fullWeeks * 5 + partialWeekdays;
}

/**
 * True for a real calendar day written exactly `yyyy-MM-dd`. Parsing and formatting back catches
 * a date that only looks right ("2026-02-31"), and the pattern stops `parseISO` from accepting a
 * timestamp or a short form.
 */
function isDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = parseISO(value);
  return !isNaN(parsed.getTime()) && format(parsed, "yyyy-MM-dd") === value;
}

/** Clamps a date string to [min, max] using lexicographic ISO comparison. */
function clampDate(date: string, min: string, max: string): string {
  if (date < min) return min;
  if (date > max) return max;
  return date;
}

/** Returns the next weekday strictly after the given date. */
function nextWeekdayAfter(date: string): string {
  const next = format(fnsAddDays(parseISO(date), 1), "yyyy-MM-dd");
  if (isWeekDay(next)) return next;
  return nextMonday(next);
}

/**
 * Adds n weekdays (Mon–Fri) to a date string.
 * Fractional n is rounded to the nearest whole day before adding.
 * A partial day does NOT automatically count as a full day — callers that want
 * ceiling behaviour should round up before calling.
 * Negative n is not supported.
 */
function addWeekdays(date: string, n: number): string {
  const days = Math.round(n);
  if (days <= 0) return date;
  let current = parseISO(date);
  let remaining = days;
  while (remaining > 0) {
    current = fnsAddDays(current, 1);
    if (!isWeekend(current)) {
      remaining--;
    }
  }
  return format(current, "yyyy-MM-dd");
}

/**
 * Counts the total calendar days from `from` to `to` (exclusive of `from`, inclusive of `to`).
 * Returns a positive number if `to` > `from`, negative if `to` < `from`, and 0 if equal.
 */
function calendarDaysBetween(from: string, to: string): number {
  return differenceInCalendarDays(parseISO(to), parseISO(from));
}


export const dateStrings = {
  today,
  daysAgo,
  daysFromNow,
  weeksAgo,
  weeksFromNow,
  monthsAgo,
  monthsFromNow,
  yearsAgo,
  yearsFromNow,
  weekStart,
  weekEnd,
  monthStart,
  monthEnd,
  yearStart,
  yearEnd,
  addDays,
  subDays,
  weekStartOf,
  weekEndOf,
  addWeekdays,
  isInRange,
  isWeekDay,
  nextMonday,
  nextWeekdayAfter,
  todayToWeekday,
  clampDate,
  isDateString,
};

export const dateRanges = {
  isValidDateRange,
  padDateRange,
  expandToFullWeeks,
  dateRangeFromDate,
  dateRangeToDate,
  countWeekdays,
  calendarDaysBetween,
};
