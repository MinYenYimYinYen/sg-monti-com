import { GatedPanel } from "@/app/permission/_components/GatedPanel";
import { ClaudeCardsMeasureWorkspace } from "@/app/learn/admin/claude/_components/ClaudeCardsMeasureWorkspace";
import { can } from "@/permission/can";

/**
 * Not a tab of `learn/admin` and in no nav menu: a measurement page for piece 3 of the card-writing
 * plan, reached by its URL. It sits inside the `learn/admin` layout, so `studyDecks.read` and the
 * study header apply as well. On top of that it needs the two capabilities its route checks: having a
 * conversation with Claude, and reading stored PDFs.
 */
export default function ClaudeCardsMeasurePage() {
  return (
    <GatedPanel requirement={can.claudeRequests.write}>
      <GatedPanel requirement={can.storedPdf.read}>
        <ClaudeCardsMeasureWorkspace />
      </GatedPanel>
    </GatedPanel>
  );
}
