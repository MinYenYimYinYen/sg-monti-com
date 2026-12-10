"use client";

import { useSelector } from "react-redux";
import { GraduationCap } from "lucide-react";
import { PageLayout } from "@/components/PageLayout/PageLayout";
import { TabNav } from "@/components/PageLayout/TabNav";
import { GatedPanel } from "@/app/permission/_components/GatedPanel";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { ComplaintsLoader } from "@/app/learn/admin/_components/ComplaintsLoader";
import { useLearnAdminDeps } from "@/app/learn/admin/useLearnAdminDeps";
import { visibleTabs, type GatedTab } from "@/app/learn/admin/_lib/visibleTabs";
import { can } from "@/permission/can";

const TABS: readonly GatedTab[] = [
  { label: "Decks", href: "/learn/admin", requirement: can.studyDecks.read },
  { label: "Assignments", href: "/learn/admin/assignments", requirement: can.deckAssignments.read },
  { label: "Progress", href: "/learn/admin/progress", requirement: can.studyProgress.read },
  { label: "PDF Source", href: "/learn/admin/pdfSource", requirement: can.storedPdf.read },
];

const ROOT_HREF = "/learn/admin";

/**
 * Gated on `studyDecks.read`, the data the whole area is built around (deck titles are needed on
 * every tab). Each tab is shown only to a user who can open it, and its page adds its own gates:
 * the card parts of the Decks tab add `studyCards.read`, Assignments adds `deckAssignments.read`,
 * `users.read` and `employees.read`, Progress adds `studyProgress.read`, and PDF Source adds
 * `storedPdf.read`.
 */
export default function LearnAdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <GatedPanel requirement={can.studyDecks.read}>
      <LearnAdminShell>{children}</LearnAdminShell>
    </GatedPanel>
  );
}

// Separate from the gate so the deps hook is only ever called for a user who holds the read.
function LearnAdminShell({ children }: { children: React.ReactNode }) {
  useLearnAdminDeps();
  const allows = useSelector(userCapabilitiesSelect.allows);

  return (
    <PageLayout>
      {/* Beside the tabs, so every tab (and the deck list's flags) has the open reports. It checks its own gate. */}
      <ComplaintsLoader />
      <PageLayout.Header
        left={
          <>
            <GraduationCap className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm font-semibold">Study decks</span>
          </>
        }
        right={<TabNav items={visibleTabs({ tabs: TABS, allows })} rootHref={ROOT_HREF} />}
      />
      <PageLayout.Body>{children}</PageLayout.Body>
    </PageLayout>
  );
}
