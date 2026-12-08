import type { SendMessageResult } from "@/app/anthropic/AnthropicTypes";

/**
 * What one call to the card-writing route cost in time and in documents. The tokens are in the usage
 * that comes back with the reply. `readMs` is the stored pages being read from the database and turned
 * into documents, `sendMs` is Claude, and `totalMs` is the whole request on the server. The route still
 * reports it, although the conversation screen does not show it: it is the first place to look if a
 * large attach is slow.
 */
export type SendMeasure = {
  documentCount: number;
  /** Raw bytes of every page document in the request together, not base64. */
  documentBytes: number;
  readMs: number;
  sendMs: number;
  totalMs: number;
};

export type ClaudeCardsSendResult = SendMessageResult & { measure: SendMeasure };
