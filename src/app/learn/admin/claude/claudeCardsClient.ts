import { api } from "@/lib/api/api";
import { OpMap } from "@/lib/api/types/rpcUtils";
import { DataResponse } from "@/lib/api/types/responses";
import { AppError } from "@/lib/errors/AppError";
import type { SendMessageParams } from "@/app/anthropic/AnthropicTypes";
import type { ClaudeCardsContract } from "@/app/learn/admin/claude/api/ClaudeCardsContract";
import type { ClaudeCardsSendResult } from "@/app/learn/admin/claude/ClaudeCardsTypes";

/**
 * One request to the card-writing route. Operational failures come back from `api()` as data, so they
 * are turned into a thrown AppError here: the tool loop treats any thrown error as the end of the run.
 * The messages may hold page references, which the route expands, so no page bytes travel here.
 */
export async function sendViaClaudeCardsApi(params: SendMessageParams): Promise<ClaudeCardsSendResult> {
  const body: OpMap<ClaudeCardsContract> = { op: "sendMessage", ...params };
  const response = await api<DataResponse<ClaudeCardsSendResult>>("/learn/admin/claude/api", {
    method: "POST",
    body,
  });
  if (!response.success) {
    throw new AppError({ message: response.message, type: "API_ERROR", statusCode: response.code ?? 500 });
  }
  return response.payload;
}
