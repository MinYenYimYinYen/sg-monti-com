import type { StudyConfig } from "@/app/studyDecks/studyConfigConst";
import { dateStrings } from "@/lib/primatives/dates/dateStrings";
import { dateTimeStrings } from "@/lib/primatives/dates/dateTimeStrings";

/**
 * With a goal date, no review card is due later than a few days before it, so every card comes up
 * once more before the test. The cap only moves a due time earlier: the interval and ease are not
 * touched. It is applied as each answer is folded, so the early-answer rule judges an answer against
 * the due time the learner was actually given.
 *
 * A card is never pulled in closer than the minimum interval from the answer, or one answered after
 * the cutoff would be due again at once. Once the goal date has arrived there is no cap: the test is
 * over, and nothing should stay on a daily repeat after it.
 */
export function capDueAtForGoal({
  dueAt,
  answeredAt,
  goalDate,
  config,
}: {
  dueAt: string;
  answeredAt: string;
  goalDate: string | null;
  config: StudyConfig["scheduling"];
}): string {
  if (goalDate === null) return dueAt;
  const goalStart = dateTimeStrings.startOfDay(goalDate);
  if (dateTimeStrings.isAtOrBefore({ instant: goalStart, limit: answeredAt })) return dueAt;

  const latest = dateTimeStrings.startOfDay(dateStrings.addDays(goalDate, -config.goalBufferDays));
  const earliest = dateTimeStrings.addDays({ instant: answeredAt, days: config.minimumIntervalDays });
  const cutoff = dateTimeStrings.laterOf({ first: latest, second: earliest });
  return dateTimeStrings.earlierOf({ first: dueAt, second: cutoff });
}
