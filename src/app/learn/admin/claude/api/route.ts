import { assertCapability } from "@/app/auth/_lib/assertCapability";
import { createRpcHandler } from "@/lib/api/createRpcHandler";
import { HandlerMap } from "@/lib/api/types/rpcUtils";
import { AppError } from "@/lib/errors/AppError";
import { can } from "@/permission/can";
import { DEFAULT_MODEL } from "@/app/anthropic/anthropicConst";
import { expandPageReferences, hasPageReference, summarizeDocuments } from "@/app/anthropic/anthropicDocuments";
import { expandImageReferences } from "@/app/anthropic/anthropicImages";
import { checkSendMessageParams, parseSendMessageWithReferencesParams } from "@/app/anthropic/anthropicRequest";
import { sendToAnthropic } from "@/app/anthropic/anthropicServer";
import { describeUsage } from "@/app/anthropic/anthropicUsage";
import { resolveStoredPdfPages } from "@/app/learn/admin/claude/_lib/resolveStoredPdfPages";
import { z } from "zod";
import { checkImageUpload } from "@/app/storedImage/_lib/checkImageUpload";
import { storeImageBytes } from "@/app/storedImage/_lib/storeImageBytes";
import { fetchCommonsImage } from "@/app/learn/admin/claude/_lib/fetchCommonsImage";
import { resolveCommonsImage } from "@/app/learn/admin/claude/_lib/resolveCommonsImage";
import { searchCommons } from "@/app/learn/admin/claude/_lib/searchCommons";
import {
  CLAUDE_CARDS_CALL_TIMEOUT_MS,
  CLAUDE_CARDS_EFFORT,
  COMMONS_THUMBNAIL_WIDTHS_PX,
} from "@/app/learn/admin/claude/claudeCardsConst";
import type { ClaudeCardsContract } from "@/app/learn/admin/claude/api/ClaudeCardsContract";

// Next reads this at build time, so it must be a literal. It has to exceed CLAUDE_CARDS_CALL_TIMEOUT_MS
// with room to read up to 100 stored pages first. The platform plan may cap it lower, and then both
// must come down together.
export const maxDuration = 300;

const storeCommonsImageParamsSchema = z.object({
  imageKey: z.uuid(),
  fileTitle: z.string().min(6).max(300).startsWith("File:"),
});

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
      const pageMessages = await expandPageReferences({ messages: params.messages, resolvePages: resolveStoredPdfPages });
      // Photos Claude found on Commons. Fetched from Wikimedia by the server, never from a URL in the request.
      const messages = await expandImageReferences({ messages: pageMessages, resolveImage: resolveCommonsImage });
      const readMs = performance.now() - readStartedAt;

      const expanded = { ...params, messages };
      const checked = checkSendMessageParams(expanded);
      if (!checked.ok) {
        throw new AppError({ message: checked.message, type: "VALIDATION_ERROR", statusCode: 400 });
      }

      const sendStartedAt = performance.now();
      const result = await sendToAnthropic({
        ...expanded,
        timeoutMs: CLAUDE_CARDS_CALL_TIMEOUT_MS,
        effort: CLAUDE_CARDS_EFFORT,
      });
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
  searchImages: {
    // The same gate as sendMessage: it is part of the same Claude-assisted workflow.
    capability: can.claudeRequests.write,
    handler: async ({ query }) => {
      const trimmed = typeof query === "string" ? query.trim() : "";
      if (trimmed === "" || trimmed.length > 200) {
        throw new AppError({ message: "The search words must be 1 to 200 characters.", type: "VALIDATION_ERROR", statusCode: 400 });
      }
      return { success: true, payload: { hits: await searchCommons(trimmed) } };
    },
  },
  storeCommonsImage: {
    // Saving a picture is its own capability, and the photo is chosen in a Claude-assisted workflow, so both.
    capability: can.claudeRequests.write,
    handler: async (rawParams) => {
      await assertCapability(can.storedImage.write);
      const parsed = storeCommonsImageParamsSchema.safeParse(rawParams);
      if (!parsed.success) {
        throw new AppError({ message: "Invalid request. A picture key and a Commons file title are needed.", type: "VALIDATION_ERROR", statusCode: 400 });
      }
      const { imageKey, fileTitle } = parsed.data;

      // The same size and license rules as the photo Claude was shown: the first width that fits the store.
      const { hit, bytes, mimeType } = await fetchCommonsImage({ fileTitle, widthPx: COMMONS_THUMBNAIL_WIDTHS_PX[0] });
      const checked = checkImageUpload({ dataBase64: bytes.toString("base64"), mimeType });
      if (!checked.ok) throw new AppError({ message: checked.message, type: "VALIDATION_ERROR", statusCode: 400 });

      const doc = await storeImageBytes({ imageKey, mimeType, widthPx: hit.widthPx, heightPx: hit.heightPx, bytes: checked.bytes });
      return { success: true, payload: { doc, imageKey, fileUrl: hit.fileUrl, license: hit.license, author: hit.author } };
    },
  },
};

export const POST = createRpcHandler(handlers);
