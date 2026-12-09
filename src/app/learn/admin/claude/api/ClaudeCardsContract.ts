import { ApiContract } from "@/lib/api/types/ApiContract";
import { DataResponse } from "@/lib/api/types/responses";
import type { SendMessageParams } from "@/app/anthropic/AnthropicTypes";
import type { ClaudeCardsSendResult } from "@/app/learn/admin/claude/ClaudeCardsTypes";
import type { CommonsImageHit, StoredCommonsPhoto } from "@/app/learn/admin/claude/_tools/commonsLogic";

export interface ClaudeCardsContract extends ApiContract {
  /**
   * One model call about a stored PDF. The messages may hold page references, which this route expands
   * into one document per page on the server, so the page bytes never reach the browser.
   */
  sendMessage: {
    params: SendMessageParams;
    result: DataResponse<ClaudeCardsSendResult>;
  };
  /** Searches Wikimedia Commons for freely licensed photos. The route is the only thing that talks to Commons. */
  searchImages: {
    params: { query: string };
    result: DataResponse<{ hits: CommonsImageHit[] }>;
  };
  /**
   * Copies one Commons photo into `storedImage` under a key the caller chose, so a retry repeats the same
   * insert-only save. The server finds the file from its title, so no URL comes from the browser. Returns
   * what the card's credit needs.
   */
  storeCommonsImage: {
    params: { imageKey: string; fileTitle: string };
    result: DataResponse<StoredCommonsPhoto>;
  };
}
