import { describe, expect, it } from "vitest";
import {
  buildApprovalSaves,
  buildCardNote,
  findProposalProblems,
  type ProposedCard,
  type ProposedCardInput,
} from "@/app/learn/admin/claude/_tools/proposeCardsLogic";
import type { StoredCommonsPhoto } from "@/app/learn/admin/claude/_tools/commonsLogic";
import { CARD_NOTE_MAX_CHARS } from "@/app/studyDecks/studySections/studyCards/studyCardConst";

const photo: StoredCommonsPhoto = {
  doc: {
    imageKey: "11111111-1111-4111-8111-111111111111",
    mimeType: "image/jpeg",
    widthPx: 500,
    heightPx: 375,
    byteLength: 40_000,
    uploadedBySaId: "sa",
    createdAt: "2026-12-09T00:00:00.000Z",
    updatedAt: "2026-12-09T00:00:00.000Z",
  },
  imageKey: "11111111-1111-4111-8111-111111111111",
  fileUrl: "https://commons.wikimedia.org/wiki/File:A.jpg",
  license: "CC BY-SA 4.0",
  author: "Jane",
};

function input(overrides: Partial<ProposedCardInput>): ProposedCardInput {
  return { prompt: "Which?", answer: { format: "text", text: "Rice weevil" }, sourcePage: 5, ...overrides };
}

describe("findProposalProblems with a commonsPhoto", () => {
  const held = new Set([5]);

  it("accepts a photo Claude was shown", () => {
    const cards = [input({ commonsPhoto: { fileTitle: "File:A.jpg" } })];
    expect(findProposalProblems({ cards, heldPageNumbers: held, shownPhotoTitles: new Set(["File:A.jpg"]) })).toEqual([]);
  });

  it("refuses a photo it was never shown", () => {
    const cards = [input({ commonsPhoto: { fileTitle: "File:Made up.jpg" } })];
    const problems = findProposalProblems({ cards, heldPageNumbers: held, shownPhotoTitles: new Set(["File:A.jpg"]) });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("Card 1");
  });

  it("refuses a card with both a picture and a photo", () => {
    const cards = [
      input({ commonsPhoto: { fileTitle: "File:A.jpg" }, picture: { page: 5, x: 0, y: 0, width: 0.5, height: 0.5 } }),
    ];
    const problems = findProposalProblems({ cards, heldPageNumbers: held, shownPhotoTitles: new Set(["File:A.jpg"]) });
    expect(problems.some((problem) => problem.includes("not both"))).toBe(true);
  });
});

describe("buildCardNote", () => {
  it("is the source alone without a photo", () => {
    expect(buildCardNote({ fileName: "Manual.pdf", pageNumber: 5, photo: null })).toBe("Manual.pdf, PDF page 5");
  });

  it("adds the credit after the source", () => {
    expect(buildCardNote({ fileName: "Manual.pdf", pageNumber: 5, photo })).toBe(
      "Manual.pdf, PDF page 5. Photo: Jane, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:A.jpg",
    );
  });

  it("keeps the credit and drops the source when both cannot fit", () => {
    const note = buildCardNote({ fileName: "x".repeat(CARD_NOTE_MAX_CHARS), pageNumber: 5, photo });
    expect(note.length).toBeLessThanOrEqual(CARD_NOTE_MAX_CHARS);
    expect(note.startsWith("Photo: Jane")).toBe(true);
  });
});

describe("buildApprovalSaves", () => {
  const cards: ProposedCard[] = [
    { number: 1, prompt: "A", answer: { format: "text", text: "a" }, sourcePage: 5, picture: null, commonsPhoto: { fileTitle: "File:A.jpg" } },
    { number: 2, prompt: "B", answer: { format: "text", text: "b" }, sourcePage: 6, picture: null, commonsPhoto: null },
  ];

  it("attaches the stored image only to the card that has a photo", () => {
    const saves = buildApprovalSaves({
      cards,
      plan: { cardKeys: ["k1", "k2"], firstSortOrder: 10 },
      deckKey: "d",
      sectionKey: "s",
      fileName: "Manual.pdf",
      photos: new Map([[0, photo]]),
      pictureKeys: new Map(),
    });
    expect(saves[0].image).toEqual({ imageKey: photo.imageKey, crop: null });
    expect(saves[0].note).toContain("Photo: Jane");
    expect(saves[1].image).toBeNull();
    expect(saves[1].note).toBe("Manual.pdf, PDF page 6");
  });

  it("attaches the stored box to a card with a PDF picture, with the plain source note", () => {
    const saves = buildApprovalSaves({
      cards,
      plan: { cardKeys: ["k1", "k2"], firstSortOrder: 10 },
      deckKey: "d",
      sectionKey: "s",
      fileName: "Manual.pdf",
      photos: new Map(),
      pictureKeys: new Map([[1, "22222222-2222-4222-8222-222222222222"]]),
    });
    expect(saves[0].image).toBeNull();
    expect(saves[1].image).toEqual({ imageKey: "22222222-2222-4222-8222-222222222222", crop: null });
    expect(saves[1].note).toBe("Manual.pdf, PDF page 6");
  });
});
