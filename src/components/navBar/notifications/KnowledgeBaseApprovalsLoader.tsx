"use client";

import { GatedPanel } from "@/app/permission/_components/GatedPanel";
import { can } from "@/permission/can";
import { useKnowledgeBaseDeps } from "@/app/knowledgeBase/editor/useKnowledgeBaseDeps";

function LoadKnowledgeBaseDeps() {
  useKnowledgeBaseDeps();
  return null;
}

// Mounted outside the popover content, which unmounts when closed, so the count on the inbox button
// stays current. A hook cannot be called conditionally, so the component that calls it sits inside
// the gate. The approvals list is built from the topics and the settings (the same two reads as the
// knowledge base layout), so the load only fires for a user who holds both.
export function KnowledgeBaseApprovalsLoader() {
  return (
    <GatedPanel requirement={can.knowledgeTopics.read} renderNull>
      <GatedPanel requirement={can.knowledgeSettings.read} renderNull>
        <LoadKnowledgeBaseDeps />
      </GatedPanel>
    </GatedPanel>
  );
}
