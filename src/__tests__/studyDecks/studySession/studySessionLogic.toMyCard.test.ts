import { describe, expect, it } from "vitest";
import { toMyCard } from "@/app/studyDecks/studySession/studySessionLogic";
import type { StudyCardDoc } from "@/app/studyDecks/studySections/studyCards/StudyCardTypes";

// The input has more than a learner may receive: the section, the deck, the tags and the position.
function storedCard(overrides: Partial<StudyCardDoc> = {}): StudyCardDoc {
  return {
    cardKey: "card-1",
    deckKey: "deck-1",
    sectionKey: "section-1",
    sortOrder: 3,
    prompt: "What is a pest?",
    answer: { format: "text", text: "An organism that harms crops." },
    note: "Chapter 2",
    tags: ["ch2"],
    image: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.000Z",
    ...overrides,
  };
}

describe("toMyCard", () => {
  it("keeps only what the learner needs to study the card", () => {
    expect(toMyCard(storedCard())).toEqual({
      cardKey: "card-1",
      prompt: "What is a pest?",
      answer: { format: "text", text: "An organism that harms crops." },
      note: "Chapter 2",
      image: null,
    });
  });

  it("does not send the section, the deck, the tags, the position or the dates", () => {
    const sent = toMyCard(storedCard());
    for (const key of ["deckKey", "sectionKey", "sortOrder", "tags", "createdAt", "updatedAt"]) {
      expect(sent).not.toHaveProperty(key);
    }
  });

  it("does not send a field that is only on the stored document, even one added later", () => {
    const withExtra = { ...storedCard(), internalFlag: true } as StudyCardDoc;
    expect(toMyCard(withExtra)).not.toHaveProperty("internalFlag");
  });

  it("keeps a picture and its crop", () => {
    const crop = { x: 0.1, y: 0.2, width: 0.5, height: 0.4 };
    const sent = toMyCard(storedCard({ image: { imageKey: "image-1", crop } }));
    expect(sent.image).toEqual({ imageKey: "image-1", crop });
  });

  it("keeps a picture with no crop", () => {
    expect(toMyCard(storedCard({ image: { imageKey: "image-1", crop: null } })).image).toEqual({
      imageKey: "image-1",
      crop: null,
    });
  });

  it("does not share the crop with the stored document", () => {
    const crop = { x: 0.1, y: 0.2, width: 0.5, height: 0.4 };
    const stored = storedCard({ image: { imageKey: "image-1", crop } });
    const sent = toMyCard(stored);
    expect(sent.image?.crop).not.toBe(stored.image?.crop);
  });

  it("keeps points and steps answers as they are", () => {
    expect(toMyCard(storedCard({ answer: { format: "points", points: ["a", "b"] } })).answer).toEqual({
      format: "points",
      points: ["a", "b"],
    });
    expect(toMyCard(storedCard({ answer: { format: "steps", steps: ["one", "two"] } })).answer).toEqual({
      format: "steps",
      steps: ["one", "two"],
    });
  });
});
