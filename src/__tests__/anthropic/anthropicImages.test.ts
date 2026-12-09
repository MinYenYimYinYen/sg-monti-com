import { describe, expect, it, vi } from "vitest";
import { expandImageReferences, hasImageReference } from "@/app/anthropic/anthropicImages";
import type { ChatMessage, CommonsImageReferenceBlock, ImageBlock } from "@/app/anthropic/AnthropicTypes";

const ref = (title: string): CommonsImageReferenceBlock => ({ type: "commonsImageReference", fileTitle: title, widthPx: 640 });
const image: ImageBlock = { type: "image", source: { type: "base64", media_type: "image/jpeg", data: "AAAA" } };

describe("hasImageReference", () => {
  it("finds a reference in any message", () => {
    const messages: ChatMessage[] = [{ role: "user", content: [{ type: "text", text: "hi" }, ref("File:A.jpg")] }];
    expect(hasImageReference(messages)).toBe(true);
    expect(hasImageReference([{ role: "user", content: [{ type: "text", text: "hi" }] }])).toBe(false);
  });
});

describe("expandImageReferences", () => {
  it("replaces a reference with a caption and the picture", async () => {
    const resolveImage = vi.fn().mockResolvedValue(image);
    const result = await expandImageReferences({
      messages: [{ role: "user", content: [ref("File:A.jpg")] }],
      resolveImage,
    });
    expect(result[0].content).toEqual([{ type: "text", text: 'Wikimedia Commons photo "File:A.jpg":' }, image]);
  });

  it("sends a repeated file once and never leaves a message empty", async () => {
    const resolveImage = vi.fn().mockResolvedValue(image);
    const result = await expandImageReferences({
      messages: [
        { role: "user", content: [ref("File:A.jpg")] },
        { role: "user", content: [ref("File:A.jpg")] },
      ],
      resolveImage,
    });
    expect(resolveImage).toHaveBeenCalledTimes(1);
    expect(result[1].content).toHaveLength(1);
    expect(result[1].content[0].type).toBe("text");
  });

  it("replaces a picture that cannot be loaded with a note and still expands the others", async () => {
    const resolveImage = vi
      .fn()
      .mockRejectedValueOnce(new Error("Wikimedia is limiting requests."))
      .mockResolvedValueOnce(image);
    const result = await expandImageReferences({
      messages: [{ role: "user", content: [ref("File:A.jpg"), ref("File:B.jpg")] }],
      resolveImage,
    });
    const [failure, caption, picture] = result[0].content;
    expect(failure).toMatchObject({ type: "text" });
    expect((failure as { text: string }).text).toContain("could not be loaded");
    expect(caption).toMatchObject({ type: "text" });
    expect(picture).toEqual(image);
  });

  it("refuses too many distinct pictures before fetching any", async () => {
    const resolveImage = vi.fn().mockResolvedValue(image);
    const content = Array.from({ length: 13 }, (_, i) => ref(`File:${i}.jpg`));
    await expect(expandImageReferences({ messages: [{ role: "user", content }], resolveImage })).rejects.toThrow(/pictures/);
    expect(resolveImage).not.toHaveBeenCalled();
  });
});
