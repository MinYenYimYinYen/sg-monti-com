import type { SendMessageResult, TokenUsage } from "@/app/anthropic/AnthropicTypes";

/**
 * What one call to the card-writing route cost in time and in documents. The tokens are in the usage
 * that comes back with the reply. `readMs` is the stored pages being read from the database and turned
 * into documents, `sendMs` is Claude, and `totalMs` is the whole request on the server.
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

/** One model call, with what it was measured to cost. A prompt that used tools has several. */
export type CallMeasurement = {
  promptNumber: number;
  callNumber: number;
  measure: SendMeasure;
  usage: TokenUsage;
  costUsd: number;
};
