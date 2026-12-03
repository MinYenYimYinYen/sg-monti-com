"use client";

import { GraduationCap } from "lucide-react";
import { PageLayout } from "@/components/PageLayout/PageLayout";
import { TabNav, type TabNavItem } from "@/components/PageLayout/TabNav";
import { GatedPanel } from "@/app/permission/_components/GatedPanel";
import { useLearnAdminDeps } from "@/app/learn/admin/useLearnAdminDeps";
import { can } from "@/permission/can";

const TABS: readonly TabNavItem[] = [{ label: "Decks", href: "/learn/admin" }];

const ROOT_HREF = "/learn/admin";

/**
 * Gated on `studyDecks.read`, the data the whole area is built around. The card parts of a screen
 * add their own `studyCards.read` gate where they need it. Assignments and reports become more
 * tabs here (see agTest/planning/00_overview.md, step 5b).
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

  return (
    <PageLayout>
      <PageLayout.Header
        left={
          <>
            <GraduationCap className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm font-semibold">Study decks</span>
          </>
        }
        right={<TabNav items={TABS} rootHref={ROOT_HREF} />}
      />
      <PageLayout.Body>{children}</PageLayout.Body>
    </PageLayout>
  );
}
