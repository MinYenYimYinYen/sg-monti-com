import { assertCapability } from "@/app/auth/_lib/assertCapability";
import { createRpcHandler } from "@/lib/api/createRpcHandler";
import { HandlerMap } from "@/lib/api/types/rpcUtils";
import { AppError } from "@/lib/errors/AppError";
import { can } from "@/permission/can";
import { DEFAULT_MODEL } from "@/app/anthropic/anthropicConst";
import { expandPageReferences, hasPageReference, summarizeDocuments } from "@/app/anthropic/anthropicDocuments";
import { checkSendMessageParams, parseSendMessageWithReferencesParams } from "@/app/anthropic/anthropicRequest";
import { sendToAnthropic } from "@/app/anthropic/anthropicServer";
import { describeUsage } from "@/app/anthropic/anthropicUsage";
import { resolveStoredPdfPages } from "@/app/learn/admin/claude/_lib/resolveStoredPdfPages";
import { CLAUDE_CARDS_CALL_TIMEOUT_MS } from "@/app/learn/admin/claude/claudeCardsConst";
import type { ClaudeCardsContract } from "@/app/learn/admin/claude/api/ClaudeCardsContract";

// Next reads this at build time, so it must be a literal. It has to exceed CLAUDE_CARDS_CALL_TIMEOUT_MS
// with room to read up to 100 stored pages first. The platform plan may cap it lower, and then both
// must come down together.
export const maxDuration = 300;

const handlers: HandlerMap<ClaudeCardsContract> = {
  sendMessage: {
    // Every call is billed to the company's Anthropic account.
    capability: can.claudeRequests.write,
    handler: async (rawParams) => {
      const startedAt = performance.now();
      const parsed = parseSendMessageWithReferencesParams(rawParams);
      if (!parsed.ok) {
        throw new AppError({ message: parsed.message, type: "VALIDATION_ERROR", statusCode: 400 });
      }
      const params = parsed.params;

      // Reading a PDF's pages is its own capability. It is checked before any page is read, and only
      // when the request asks for pages, so a conversation about nothing stored needs no PDF access.
      if (hasPageReference(params.messages)) await assertCapability(can.storedPdf.read);

      const readStartedAt = performance.now();
      const messages = await expandPageReferences({ messages: params.messages, resolvePages: resolveStoredPdfPages });
      const readMs = performance.now() - readStartedAt;

      const expanded = { ...params, messages };
      const checked = checkSendMessageParams(expanded);
      if (!checked.ok) {
        throw new AppError({ message: checked.message, type: "VALIDATION_ERROR", statusCode: 400 });
      }

      const sendStartedAt = performance.now();
      const result = await sendToAnthropic({ ...expanded, timeoutMs: CLAUDE_CARDS_CALL_TIMEOUT_MS });
      const sendMs = performance.now() - sendStartedAt;

      const { documentCount, documentBytes } = summarizeDocuments(messages);
      const totalMs = performance.now() - startedAt;
      console.info(
        `[ClaudeCards] ${params.model ?? DEFAULT_MODEL}: ${documentCount} pages, ${describeUsage(result.usage)}, ` +
          `read ${Math.round(readMs)} ms, send ${Math.round(sendMs)} ms, stop ${result.stopReason}`,
      );

      return {
        success: true,
        payload: {
          ...result,
          measure: {
            documentCount,
            documentBytes,
            readMs: Math.round(readMs),
            sendMs: Math.round(sendMs),
            totalMs: Math.round(totalMs),
          },
        },
      };
    },
  },
};

export const POST = createRpcHandler(handlers);
