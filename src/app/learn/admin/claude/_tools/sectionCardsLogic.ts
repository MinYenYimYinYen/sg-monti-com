import type { CardAnswer, StudyCardDoc } from "@/app/studyDecks/studySections/studyCards/StudyCardTypes";

// Pure, so what Claude reads about the saved cards can be tried without a store.

export type SavedCardForClaude = Pick<StudyCardDoc, "prompt" | "answer" | "note" | "image">;

function formatAnswer(answer: CardAnswer): string {
  switch (answer.format) {
    case "text":
      return answer.text;
    case "points":
      return answer.points.map((point) => `  - ${point}`).join("\n");
    case "steps":
      return answer.steps.map((step, index) => `  ${index + 1}. ${step}`).join("\n");
  }
}

function formatCard({ card, number }: { card: SavedCardForClaude; number: number }): string {
  const answer = formatAnswer(card.answer);
  const answerBlock = card.answer.format === "text" ? `Answer: ${answer}` : `Answer (${card.answer.format}):\n${answer}`;
  const source = card.note === "" ? "" : `\nSource: ${card.note}`;
  const picture = card.image === null ? "" : "\nHas a picture, shown with the prompt.";
  return `${number}. Prompt: ${card.prompt}\n${answerBlock}${source}${picture}`;
}

/**
 * What Claude is told about the cards already saved in the section. Cut at `maxChars` on a whole card,
 * with the number left out stated, because this result is part of the history and is sent on every call
 * after it. The numbering is the saved cards' own and has nothing to do with a proposal's numbers, so the
 * text says so.
 */
export function formatSectionCards({
  sectionTitle,
  cards,
  maxChars,
}: {
  sectionTitle: string;
  cards: SavedCardForClaude[];
  maxChars: number;
}): string {
  if (cards.length === 0) return `The section "${sectionTitle}" has no saved cards yet.`;

  const shownTexts: string[] = [];
  let usedChars = 0;
  for (const [index, card] of cards.entries()) {
    const cardText = formatCard({ card, number: index + 1 });
    // The first card is always shown, so a single oversized card cannot make the result empty.
    if (shownTexts.length > 0 && usedChars + cardText.length > maxChars) break;
    shownTexts.push(cardText);
    usedChars += cardText.length;
  }

  const leftOutCount = cards.length - shownTexts.length;
  const leftOut =
    leftOutCount === 0
      ? ""
      : `\n${leftOutCount} more ${leftOutCount === 1 ? "card is" : "cards are"} saved in this section and not shown here, ` +
        "so do not assume the topics missing from this list are uncovered. Tell the manager.";
  return [
    `The section "${sectionTitle}" has ${cards.length} saved ${cards.length === 1 ? "card" : "cards"}, in the order the learner meets them. ` +
      "These are in the deck now and are not your proposal; their numbers are not the proposal's numbers.",
    ...shownTexts,
  ]
    .join("\n\n")
    .concat(leftOut);
}
