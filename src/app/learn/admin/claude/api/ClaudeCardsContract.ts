import { ApiContract } from "@/lib/api/types/ApiContract";
import { DataResponse } from "@/lib/api/types/responses";
import type { SendMessageParams } from "@/app/anthropic/AnthropicTypes";
import type { ClaudeCardsSendResult } from "@/app/learn/admin/claude/ClaudeCardsTypes";

export interface ClaudeCardsContract extends ApiContract {
  /**
   * One model call about a stored PDF. The messages may hold page references, which this route expands
   * into one document per page on the server, so the page bytes never reach the browser.
   */
  sendMessage: {
    params: SendMessageParams;
    result: DataResponse<ClaudeCardsSendResult>;
  };
}
