import { GatedPanel } from "@/app/permission/_components/GatedPanel";
import { ClaudeCardsWorkspace } from "@/app/learn/admin/claude/_components/ClaudeCardsWorkspace";
import { can } from "@/permission/can";

/**
 * Not a tab of `learn/admin` and in no nav menu, reached by its URL until it is decided how card
 * writing joins the deck screen (`agTest/planning/claudePlan/03_conversationSliceAndThunk.md`). It
 * sits inside the `learn/admin` layout, so `studyDecks.read` and the study header apply as well. On top
 * of that it needs the two capabilities its route checks: having a conversation with Claude, and
 * reading stored PDFs. The workspace fills the page and scrolls its own panes, because the root layout
 * clips overflow.
 */
export default function ClaudeCardsPage() {
  return (
    <GatedPanel requirement={can.claudeRequests.write}>
      <GatedPanel requirement={can.storedPdf.read}>
        <ClaudeCardsWorkspace />
      </GatedPanel>
    </GatedPanel>
  );
}
