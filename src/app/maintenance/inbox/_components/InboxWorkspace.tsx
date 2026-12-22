"use client";

import { useState } from "react";
import { useSelector } from "react-redux";
import { authSelect } from "@/app/auth/authSelect";
import { useKioskSignInDialog } from "@/app/equipment/_components/KioskSignIn";
import { equipmentGraphSelect } from "@/app/equipment/graph/equipmentGraphSelect";
import { DeleteButton } from "@/app/maintenance/inbox/_components/DeleteButton";
import { DeleteEntityDialog } from "@/app/maintenance/inbox/_components/DeleteEntityDialog";
import { IssueForm } from "@/app/maintenance/inbox/_components/IssueForm";
import { ManageEntitiesPanel } from "@/app/maintenance/inbox/_components/ManageEntitiesPanel";
import type { RequestDisplayStatus } from "@/app/equipment/graph/classes/RequestUtils";
import { requestsByFilter, type InboxFilter } from "@/app/maintenance/inbox/_lib/inboxLogic";
import { inboxWorkspaceActions } from "@/app/maintenance/inbox/inboxWorkspaceSlice";
import { useAppDispatch } from "@/lib/hooks/redux";
import { useCreateOnTheFly } from "@/app/maintenance/inbox/useCreateOnTheFly";
import { useInboxDeps } from "@/app/maintenance/inbox/useInboxDeps";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { can } from "@/permission/can";
import { badgeVariants, type BadgeProps } from "@/style/components/badge";
import { Button } from "@/style/components/button";

const FILTERS: { filter: InboxFilter; label: string }[] = [
  { filter: "new", label: "New" },
  { filter: "acknowledged", label: "Acknowledged" },
  { filter: "inProcess", label: "In Process" },
  { filter: "allOpen", label: "All Open" },
  { filter: "closed", label: "Closed" },
];

const STATUS_BADGES: Record<RequestDisplayStatus, { label: string; variant: BadgeProps["variant"]; intensity: BadgeProps["intensity"] }> = {
  submitted: { label: "Submitted", variant: "accent", intensity: "solid" },
  acknowledged: { label: "Acknowledged", variant: "secondary", intensity: "soft" },
  "in process": { label: "In process", variant: "primary", intensity: "soft" },
  closed: { label: "Closed", variant: "secondary", intensity: "ghost" },
};

function StatusBadge({ status }: { status: RequestDisplayStatus }) {
  const { label, variant, intensity } = STATUS_BADGES[status];
  // A span, not `Badge` (a div): the badge sits inside a button and a paragraph, where a div is invalid.
  return <span className={badgeVariants({ variant, intensity })}>{label}</span>;
}

/**
 * Kevin's inbox: requests on the left (filtered by status, All Open by default; every row shows its status badge), the selected note and its
 * issues on the right. Each column scrolls on its own, because the root layout clips overflow. This
 * is the one place that loads the screen's data (`useInboxDeps`), inside the gates the page wraps
 * it in. The selection is only what Kevin is looking at, so it stays local.
 */
export function InboxWorkspace() {
  const { saveMaintenanceIssue, setIssueClosed, setRequestStatus, ...saves } = useInboxDeps();
  const allows = useSelector(userCapabilitiesSelect.allows);
  const creators = useCreateOnTheFly(saves);
  const requests = useSelector(equipmentGraphSelect.requests);
  const requestMap = useSelector(equipmentGraphSelect.requestMap);
  const users = useSelector(authSelect.users);
  const dispatch = useAppDispatch();
  const isKiosk = useSelector(authSelect.isKiosk);
  const { askSignIn, dialog: signInDialog } = useKioskSignInDialog();

  const [filter, setFilter] = useState<InboxFilter>("allOpen");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  /** The key minted for the issue being added, or null when no add form is open. */
  const [addingIssueId, setAddingIssueId] = useState<string | null>(null);

  const listed = requestsByFilter(requests, filter);
  const canTriage = allows(can.maintenanceIssues.write);
  const selected = selectedId ? (requestMap.get(selectedId) ?? null) : null;

  function reporter(saId: string) {
    const user = users.find((candidate) => candidate.saId === saId);
    return user ? `${user.firstName} ${user.lastName}` : `User ${saId}`;
  }

  /** Closing and re-opening are signed: on a kiosk the person types their own login for this one act. */
  async function closeRequest(requestId: string) {
    const signIn = isKiosk ? await askSignIn("Sign in to close this request") : null;
    if (isKiosk && !signIn) return;
    setRequestStatus({ requestId, status: "closed", ...(signIn ? { credentials: signIn } : {}) });
  }

  async function reopenRequest(requestId: string) {
    const signIn = isKiosk ? await askSignIn("Sign in to re-open this request") : null;
    if (isKiosk && !signIn) return;
    setRequestStatus({ requestId, status: "acknowledged", ...(signIn ? { credentials: signIn } : {}) });
  }

  function select(requestId: string) {
    // An issue that was being added and never saved is abandoned, along with its draft.
    if (addingIssueId) dispatch(inboxWorkspaceActions.discardIssueDraft(addingIssueId));
    setSelectedId(requestId);
    setAddingIssueId(null);
  }

  return (
    <div className="flex h-full min-h-0">
      <div className="flex h-full w-80 shrink-0 flex-col border-r border-border">
        <div className="flex flex-wrap gap-1 p-4 pb-2">
          {FILTERS.map((option) => (
            <Button
              key={option.filter}
              type="button"
              size="sm"
              variant="primary"
              intensity={filter === option.filter ? "solid" : "ghost"}
              onClick={() => setFilter(option.filter)}
            >
              {option.label}
            </Button>
          ))}
        </div>
        <ul className="flex-1 overflow-y-auto px-2 pb-4">
          {listed.length === 0 && <li className="p-2 text-sm text-muted-foreground">Nothing here.</li>}
          {listed.map((request) => (
            <li key={request.requestId}>
              <button
                type="button"
                onClick={() => select(request.requestId)}
                className={`w-full rounded-md p-2 text-left text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${
                  request.requestId === selectedId ? "bg-muted" : ""
                }`}
              >
                <span className="block truncate font-medium">{request.techComment}</span>
                <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                  <StatusBadge status={request.x.status} />
                  {reporter(request.reportedBySaId)} · {request.createdAt.slice(0, 10)} · {request.issues.length}{" "}
                  {request.issues.length === 1 ? "issue" : "issues"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="h-full min-w-0 flex-1 basis-0 overflow-y-auto">
        {selected === null ? (
          <p className="p-6 text-sm text-muted-foreground">Select a request to split it into issues.</p>
        ) : (
          <div key={selected.requestId} className="mx-auto flex max-w-2xl flex-col gap-4 p-6">
            <div className="rounded-md border border-border bg-muted/40 p-4">
              <p className="whitespace-pre-wrap text-sm">{selected.techComment}</p>
              <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                <StatusBadge status={selected.x.status} />
                {reporter(selected.reportedBySaId)} · {selected.createdAt.slice(0, 10)}
              </div>
              {canTriage && selected.x.status === "closed" && (
                <div className="mt-3">
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    intensity="ghost"
                    onClick={() => reopenRequest(selected.requestId)}
                  >
                    Re-open request
                  </Button>
                </div>
              )}
              {canTriage && selected.x.status !== "closed" && (
                <div className="mt-3 flex items-center gap-2">
                  {selected.x.status === "submitted" && (
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      onClick={() => setRequestStatus({ requestId: selected.requestId, status: "acknowledged" })}
                    >
                      Acknowledge
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    intensity={selected.x.allIssuesClosed ? "solid" : "ghost"}
                    disabled={selected.x.hasOpenIssues}
                    title={selected.x.hasOpenIssues ? "Close every issue first." : undefined}
                    onClick={() => closeRequest(selected.requestId)}
                  >
                    Close request
                  </Button>
                  {selected.x.allIssuesClosed && (
                    <span className="text-xs text-muted-foreground">Every issue is closed.</span>
                  )}
                </div>
              )}
            </div>

            <div className="-mt-2 flex justify-end">
              <DeleteButton
                entity="maintenanceRequest"
                itemKey={selected.requestId}
                label={selected.techComment.trim().slice(0, 40)}
              >
                Delete request...
              </DeleteButton>
            </div>

            {selected.issues.map((issue) => (
              <IssueForm
                key={issue.issueId}
                requestId={selected.requestId}
                issueId={issue.issueId}
                issue={issue}
                save={saveMaintenanceIssue}
                setClosed={setIssueClosed}
                creators={creators}
              />
            ))}

            {addingIssueId ? (
              <IssueForm
                key={addingIssueId}
                requestId={selected.requestId}
                issueId={addingIssueId}
                save={saveMaintenanceIssue}
                setClosed={setIssueClosed}
                creators={creators}
                onSaved={() => setAddingIssueId(null)}
                onCancel={() => setAddingIssueId(null)}
              />
            ) : (
              <Button type="button" variant="outline" onClick={() => setAddingIssueId(crypto.randomUUID())}>
                Add issue
              </Button>
            )}
          </div>
        )}
      </div>

      <div className="flex h-full min-h-0 min-w-0 flex-1 basis-0 flex-col overflow-hidden border-l border-border">
        <ManageEntitiesPanel {...saves} creators={creators} />
      </div>
      {signInDialog}
      <DeleteEntityDialog />
    </div>
  );
}
