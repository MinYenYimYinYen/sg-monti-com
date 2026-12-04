import { describe, expect, it } from "vitest";
import { deriveSchedules, sortAnswersByTime } from "@/app/studyDecks/studySections/studyCards/cardSchedules/deriveSchedules";
import type { ScheduledAnswer } from "@/app/studyDecks/studySections/studyCards/cardSchedules/CardScheduleTypes";
import { dateTimeStrings } from "@/lib/primatives/dates/dateTimeStrings";
import {
  localInstant,
  makeSchedulingConfig,
} from "@/__tests__/studyDecks/studySections/studyCards/cardSchedules/cardScheduleTestHelpers";

describe("sortAnswersByTime", () => {
  it("orders answers by time without changing the input", () => {
    const late: ScheduledAnswer = { cardKey: "a", outcome: "knew", reviewedAt: localInstant({ day: 3 }) };
    const early: ScheduledAnswer = { cardKey: "a", outcome: "missed", reviewedAt: localInstant({ day: 1 }) };
    const input = [late, early];
    expect(sortAnswersByTime(input)).toEqual([early, late]);
    expect(input).toEqual([late, early]);
  });

  it("keeps the arrival order of answers with the same instant", () => {
    const instant = localInstant({ day: 1 });
    const first: ScheduledAnswer = { cardKey: "a", outcome: "knew", reviewedAt: instant };
    const second: ScheduledAnswer = { cardKey: "b", outcome: "missed", reviewedAt: instant };
    expect(sortAnswersByTime([first, second])).toEqual([first, second]);
    expect(sortAnswersByTime([second, first])).toEqual([second, first]);
  });
});

describe("deriveSchedules", () => {
  const config = makeSchedulingConfig();
  const start = localInstant({ day: 1, hour: 9 });
  const tenMinutesOn = dateTimeStrings.addMinutes({ instant: start, minutes: 10 });

  it("gives an empty result for no answers, so every card is new", () => {
    expect(deriveSchedules({ answers: [], goalDate: null, config })).toEqual({});
  });

  it("folds each card's answers separately", () => {
    const schedules = deriveSchedules({
      answers: [
        { cardKey: "a", outcome: "knew", reviewedAt: start },
        { cardKey: "b", outcome: "missed", reviewedAt: dateTimeStrings.addMinutes({ instant: start, minutes: 5 }) },
        { cardKey: "a", outcome: "knew", reviewedAt: tenMinutesOn },
      ],
      goalDate: null,
      config,
    });
    expect(Object.keys(schedules).sort()).toEqual(["a", "b"]);
    expect(schedules["a"]?.phase).toBe("review");
    expect(schedules["b"]?.phase).toBe("learning");
    expect(schedules["b"]?.stepIndex).toBe(0);
  });

  it("gives the same result however the answers arrive, because it sorts them", () => {
    const answers: ScheduledAnswer[] = [
      { cardKey: "a", outcome: "knew", reviewedAt: start },
      { cardKey: "a", outcome: "knew", reviewedAt: tenMinutesOn },
      { cardKey: "a", outcome: "missed", reviewedAt: localInstant({ day: 3 }) },
    ];
    const inOrder = deriveSchedules({ answers, goalDate: null, config });
    const shuffled = deriveSchedules({ answers: [answers[2]!, answers[0]!, answers[1]!], goalDate: null, config });
    expect(shuffled).toEqual(inOrder);
    expect(inOrder["a"]?.phase).toBe("relearning");
    expect(inOrder["a"]?.lapses).toBe(1);
  });

  it("records the first and the last answer times", () => {
    const last = localInstant({ day: 4 });
    const schedules = deriveSchedules({
      answers: [
        { cardKey: "a", outcome: "knew", reviewedAt: start },
        { cardKey: "a", outcome: "knew", reviewedAt: tenMinutesOn },
        { cardKey: "a", outcome: "knew", reviewedAt: last },
      ],
      goalDate: null,
      config,
    });
    expect(schedules["a"]?.firstReviewedAt).toBe(start);
    expect(schedules["a"]?.lastReviewedAt).toBe(last);
  });

  it("does not change the answers it was given", () => {
    const answers: ScheduledAnswer[] = [
      { cardKey: "a", outcome: "knew", reviewedAt: tenMinutesOn },
      { cardKey: "a", outcome: "knew", reviewedAt: start },
    ];
    const copy = answers.map((a) => ({ ...a }));
    deriveSchedules({ answers, goalDate: null, config });
    expect(answers).toEqual(copy);
  });
});
