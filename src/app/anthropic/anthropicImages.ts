import { MAX_IMAGES_PER_REQUEST } from "@/app/anthropic/anthropicConst";
import type { ChatMessage, CommonsImageReferenceBlock, ContentBlock, ImageBlock } from "@/app/anthropic/AnthropicTypes";
import { AppError } from "@/lib/errors/AppError";

// Pure apart from the injected resolver, so it runs without a network. The anthropic module never imports
// the code that talks to Wikimedia: the feature that owns the pictures passes in how to fetch one.

/** Fetches one picture's bytes. Throws if it cannot be had. Server code only. */
export type ImageResolver = (reference: CommonsImageReferenceBlock) => Promise<ImageBlock>;

/** Whether any message holds a picture reference, so a route can skip the work when none do. */
export function hasImageReference(messages: ChatMessage[]): boolean {
  return messages.some((message) => message.content.some((block) => block.type === "commonsImageReference"));
}

/**
 * Turns each picture reference in the history into a short caption and the picture, in the same place.
 * The caption carries the file title, so Claude can say which photo it means when it proposes a card. Run on
 * every model call, like `expandPageReferences`: the history keeps only the reference.
 *
 * A file already sent earlier is not sent again, and which one is decided from the history alone, so the
 * same history always gives the same request. The count is checked before anything is fetched. A picture the
 * resolver cannot fetch becomes a text note, so one bad file never fails the whole call.
 */
export async function expandImageReferences({
  messages,
  resolveImage,
}: {
  messages: ChatMessage[];
  resolveImage: ImageResolver;
}): Promise<ChatMessage[]> {
  const distinctTitles = new Set<string>();
  for (const message of messages) {
    for (const block of message.content) {
      if (block.type === "commonsImageReference") distinctTitles.add(block.fileTitle);
    }
  }
  if (distinctTitles.size > MAX_IMAGES_PER_REQUEST) {
    throw new AppError({
      message: `This conversation holds more than ${MAX_IMAGES_PER_REQUEST} pictures, the most one request can carry. Clear it and start again.`,
      type: "VALIDATION_ERROR",
      statusCode: 400,
    });
  }

  const sentTitles = new Set<string>();
  const expandedMessages: ChatMessage[] = [];
  for (const message of messages) {
    const content: ContentBlock[] = [];
    for (const block of message.content) {
      if (block.type !== "commonsImageReference") {
        content.push(block);
        continue;
      }
      if (sentTitles.has(block.fileTitle)) continue;
      sentTitles.add(block.fileTitle);
      try {
        content.push({ type: "text", text: `Wikimedia Commons photo "${block.fileTitle}":` }, await resolveImage(block));
      } catch (error) {
        // A photo that cannot be had must not fail the call: the reference stays in the history, so every
        // later prompt would fail the same way. Claude is told instead, and the next call tries again.
        const reason = error instanceof Error ? error.message : "It could not be loaded.";
        content.push({
          type: "text",
          text: `(The photo "${block.fileTitle}" could not be loaded: ${reason} Tell the manager, and carry on without it.)`,
        });
      }
    }
    // A message that held only repeats would be empty, which the API refuses.
    if (content.length === 0) {
      content.push({ type: "text", text: "(The photos requested were already shown earlier in this conversation.)" });
    }
    expandedMessages.push({ ...message, content });
  }
  return expandedMessages;
}
