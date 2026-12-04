import type { MyCard } from "@/app/studyDecks/studySession/StudySessionTypes";

let myCardCounter = 1;

/**
 * Defaults to a text card with no note and no picture. Each card gets its own `cardKey` unless one
 * is given, because the queue and the schedules are keyed by it and two cards sharing a key would
 * silently be one card.
 */
export function makeMyCard(overrides: Partial<MyCard> = {}): MyCard {
  const number = myCardCounter++;
  return {
    cardKey: `my-card-${number}`,
    prompt: `Prompt ${number}`,
    answer: { format: "text", text: `Answer ${number}` },
    note: "",
    image: null,
    ...overrides,
  };
}
