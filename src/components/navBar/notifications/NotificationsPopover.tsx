"use client";

// Every signed-in user gets the tray. Each section sits in its own `GatedPanel renderNull`, so a user
// sees only the sections they may read, and `NotificationSection` hides one with nothing waiting.

import { useState } from "react";
import { useSelector } from "react-redux";
import { Inbox } from "lucide-react";
import { authSelect } from "@/app/auth/authSelect";
import { GatedPanel } from "@/app/permission/_components/GatedPanel";
import { can } from "@/permission/can";
import { Accordion } from "@/style/components/accordion";
import { Button } from "@/style/components/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/style/components/popover";
import { knowledgeBaseSelect } from "@/app/knowledgeBase/editor/knowledgeBaseSelect";
import { TopicDetailReviewDialog } from "@/app/knowledgeBase/editor/_components/TopicDetailReviewDialog";
import { studyCardSelect } from "@/app/studyDecks/studySections/studyCards/studyCardSelect";
import { ccTxnEntrySelect } from "@/app/qbo/ccTxnEntry/ccTxnEntrySelect";
import { CardComplaintsLoader } from "./CardComplaintsLoader";
import { CcTxnEntryLoader } from "./CcTxnEntryLoader";
import { CcTxnEntryNotice } from "./CcTxnEntryNotice";
import { KnowledgeBaseApprovalsLoader } from "./KnowledgeBaseApprovalsLoader";
import { NotificationSection } from "./NotificationSection";
import { PendingApprovalsList } from "./PendingApprovalsList";
import { CardComplaintsNotice } from "./CardComplaintsNotice";
import { PendingUsersList } from "./PendingUsersList";
import { PendingResetsList } from "./PendingResetsList";

export function NotificationsPopover() {
  const pendingUsers = useSelector(authSelect.adminPendingUsers);
  const pendingResets = useSelector(authSelect.adminPendingResets);
  const pendingApprovals = useSelector(
    knowledgeBaseSelect.detailsPendingMyApproval,
  );
  const openComplaintCount = useSelector(studyCardSelect.openComplaintCount);
  // Zero for anyone who is not a cardholder: nothing loads for them, so the list stays empty.
  const unmappedCardTransactionCount = useSelector(ccTxnEntrySelect.myUnmappedCount);
  const totalPending =
    pendingUsers.length +
    pendingResets.length +
    pendingApprovals.length +
    openComplaintCount +
    unmappedCardTransactionCount;
  const [open, setOpen] = useState(false);
  // Held here, not in the list: the popover content unmounts when it closes, and the dialog must outlive it.
  const [reviewDetailKey, setReviewDetailKey] = useState<string | null>(null);

  return (
    <>
      <TopicDetailReviewDialog
        detailKey={reviewDetailKey}
        onCloseAction={() => setReviewDetailKey(null)}
      />
      <Popover open={open} onOpenChange={setOpen}>
        <KnowledgeBaseApprovalsLoader />
        <CardComplaintsLoader />
        <CcTxnEntryLoader />
        <PopoverTrigger asChild>
          <Button
            variant="accent"
            intensity="ghost"
            size="icon"
            className="relative"
            aria-label="Notifications"
          >
            <Inbox className="h-5 w-5" />
            {totalPending > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground">
                {totalPending}
              </span>
            )}
          </Button>
        </PopoverTrigger>

        <PopoverContent
          align="end"
          sideOffset={6}
          className="w-[min(520px,calc(100vw-2rem))] overflow-hidden p-0"
        >
          <div className="flex items-center justify-between border-b border-border bg-card px-4 py-3">
            <span className="text-sm font-semibold text-foreground">
              Notifications
            </span>
          </div>

          <div className="max-h-[60vh] overflow-y-auto p-3">
            {totalPending === 0 && (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Nothing is waiting for you.
              </p>
            )}
            <Accordion type="single" collapsible>
              <GatedPanel requirement={can.accessRequests.read} renderNull>
                <NotificationSection value="users" title="Pending Users" count={pendingUsers.length}>
                  <PendingUsersList onCloseAction={() => setOpen(false)} />
                </NotificationSection>
              </GatedPanel>
              <GatedPanel requirement={can.accessRequests.read} renderNull>
                <NotificationSection value="resets" title="Password Resets" count={pendingResets.length}>
                  <PendingResetsList />
                </NotificationSection>
              </GatedPanel>
              <GatedPanel requirement={can.studyCards.delete} renderNull>
                <NotificationSection
                  value="cardComplaints"
                  title="Flash Card Reports"
                  count={openComplaintCount}
                >
                  <CardComplaintsNotice onCloseAction={() => setOpen(false)} />
                </NotificationSection>
              </GatedPanel>
              <GatedPanel requirement={can.ccTransactionEntries.read} renderNull>
                <GatedPanel requirement={can.ccMerchantMappings.read} renderNull>
                  <NotificationSection
                    value="ccTxnEntry"
                    title="Credit Card Transactions"
                    count={unmappedCardTransactionCount}
                  >
                    <CcTxnEntryNotice onCloseAction={() => setOpen(false)} />
                  </NotificationSection>
                </GatedPanel>
              </GatedPanel>
              <GatedPanel requirement={can.knowledgeTopics.read} renderNull>
                <GatedPanel requirement={can.knowledgeSettings.read} renderNull>
                  <NotificationSection
                    value="approvals"
                    title="Knowledge Base Approvals"
                    count={pendingApprovals.length}
                  >
                    <PendingApprovalsList
                      onReviewAction={(detailKey) => {
                        setOpen(false);
                        setReviewDetailKey(detailKey);
                      }}
                    />
                  </NotificationSection>
                </GatedPanel>
              </GatedPanel>
            </Accordion>
          </div>
        </PopoverContent>
      </Popover>
    </>
  );
}
