import { z } from "zod";
import {
  ALLOWED_MODELS,
  MAX_DOCUMENTS_PER_REQUEST,
  MAX_MESSAGES,
  MAX_SYSTEM_CHARS,
  MAX_TOKENS_CAP,
  MAX_TOOL_DESCRIPTION_CHARS,
  MAX_TOOLS,
  TOOL_NAME_PATTERN,
} from "@/app/anthropic/anthropicConst";

// The route trusts nothing in the body: a caller holding the capability can still send any JSON.
// Unknown keys on a block are stripped, so only the fields this module knows about reach Anthropic.

const textBlockSchema = z.object({ type: z.literal("text"), text: z.string() });
const thinkingBlockSchema = z.object({
  type: z.literal("thinking"),
  thinking: z.string(),
  signature: z.string(),
});
const redactedThinkingBlockSchema = z.object({ type: z.literal("redacted_thinking"), data: z.string() });
const toolUseBlockSchema = z.object({
  type: z.literal("tool_use"),
  id: z.string().min(1),
  name: z.string().min(1),
  input: z.unknown(),
});
const toolResultBlockSchema = z.object({
  type: z.literal("tool_result"),
  tool_use_id: z.string().min(1),
  content: z.string(),
  is_error: z.boolean().optional(),
});

// Whether the range fits the PDF is checked where the PDF is loaded, since only that code knows its
// page count. The size is bounded here because it is saved input, and a huge range would otherwise be
// walked page by page before anything refused it.
const pageReferenceBlockSchema = z
  .object({
    type: z.literal("pageReference"),
    pdfKey: z.uuid(),
    firstPage: z.number().int().min(1),
    lastPage: z.number().int().min(1),
  })
  .refine(
    ({ firstPage, lastPage }) => lastPage >= firstPage && lastPage - firstPage + 1 <= MAX_DOCUMENTS_PER_REQUEST,
    `A page reference covers 1 to ${MAX_DOCUMENTS_PER_REQUEST} pages, first page before last.`,
  );

// A title is untrusted text, so it is bounded here. Which files it may name is decided by the code that
// fetches it, which only ever asks Wikimedia Commons.
const commonsImageReferenceBlockSchema = z.object({
  type: z.literal("commonsImageReference"),
  fileTitle: z.string().min(6).max(300).startsWith("File:"),
  widthPx: z.number().int().min(100).max(2000),
});

const contentBlockSchema = z.discriminatedUnion("type", [
  textBlockSchema,
  thinkingBlockSchema,
  redactedThinkingBlockSchema,
  toolUseBlockSchema,
  toolResultBlockSchema,
]);

const contentBlockWithReferencesSchema = z.discriminatedUnion("type", [
  textBlockSchema,
  thinkingBlockSchema,
  redactedThinkingBlockSchema,
  toolUseBlockSchema,
  toolResultBlockSchema,
  pageReferenceBlockSchema,
  commonsImageReferenceBlockSchema,
]);

// Exported so saved conversations are validated against the same shape the API accepts.
export const chatMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.array(contentBlockSchema).min(1),
});

/**
 * Also allows a page reference. For a feature's own server route and for saving a conversation, never
 * for `/anthropic/api`: that route keeps `chatMessageSchema`, so a browser cannot ask it to read pages.
 */
export const chatMessageWithReferencesSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.array(contentBlockWithReferencesSchema).min(1),
});

const toolSchemaSchema = z.object({
  name: z.string().regex(TOOL_NAME_PATTERN, "Tool names use letters, digits, _ and - (64 characters at most)"),
  description: z.string().min(1).max(MAX_TOOL_DESCRIPTION_CHARS),
  inputSchema: z.looseObject({ type: z.literal("object") }),
});

// Everything but the messages, which is where the browser route and a feature's own route differ.
const sendMessageParamsShape = {
  model: z.enum(ALLOWED_MODELS).optional(),
  system: z.string().max(MAX_SYSTEM_CHARS).optional(),
  tools: z.array(toolSchemaSchema).max(MAX_TOOLS).optional(),
  toolChoice: z.enum(["auto", "none"]).optional(),
  maxTokens: z.number().int().min(1).max(MAX_TOKENS_CAP).optional(),
  cacheTtl: z.enum(["5m", "1h"]).optional(),
};

export const sendMessageParamsSchema = z.object({
  ...sendMessageParamsShape,
  messages: z.array(chatMessageSchema).min(1).max(MAX_MESSAGES),
});

/**
 * The same request, but its messages may hold a page reference. For a feature's own server route that
 * expands references into pages. `/anthropic/api` keeps `sendMessageParamsSchema` and so rejects them.
 */
export const sendMessageWithReferencesParamsSchema = z.object({
  ...sendMessageParamsShape,
  messages: z.array(chatMessageWithReferencesSchema).min(1).max(MAX_MESSAGES),
});
