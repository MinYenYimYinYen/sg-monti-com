"use client";

import { useState } from "react";
import { useSelector } from "react-redux";
import { authSelect } from "@/app/auth/authSelect";
import { equipmentGraphSelect } from "@/app/equipment/graph/equipmentGraphSelect";
import { IssueForm } from "@/app/maintenance/inbox/_components/IssueForm";
import { requestsByStatus, type RequestStatus } from "@/app/maintenance/inbox/_lib/inboxLogic";
import { useCreateOnTheFly } from "@/app/maintenance/inbox/useCreateOnTheFly";
import { useInboxDeps } from "@/app/maintenance/inbox/useInboxDeps";
import { Button } from "@/style/components/button";

const STATUSES: { status: RequestStatus; label: string }[] = [
  { status: "new", label: "New" },
  { status: "open", label: "Open" },
  { status: "closed", label: "Closed" },
];

/**
 * Kevin's inbox: requests on the left (filtered by status, New first), the selected note and its
 * issues on the right. Each column scrolls on its own, because the root layout clips overflow. This
 * is the one place that loads the screen's data (`useInboxDeps`), inside the gates the page wraps
 * it in. The selection is only what Kevin is looking at, so it stays local.
 */
export function InboxWorkspace() {
  const { saveMaintenanceIssue, ...saves } = useInboxDeps();
  const creators = useCreateOnTheFly(saves);
  const requests = useSelector(equipmentGraphSelect.requests);
  const requestMap = useSelector(equipmentGraphSelect.requestMap);
  const users = useSelector(authSelect.users);

  const [status, setStatus] = useState<RequestStatus>("new");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const listed = requestsByStatus(requests, status);
  const selected = selectedId ? (requestMap.get(selectedId) ?? null) : null;

  function reporter(saId: string) {
    const user = users.find((candidate) => candidate.saId === saId);
    return user ? `${user.firstName} ${user.lastName}` : `User ${saId}`;
  }

  function select(requestId: string) {
    setSelectedId(requestId);
    setAdding(false);
  }

  return (
    <div className="flex h-full min-h-0">
      <div className="flex h-full w-80 shrink-0 flex-col border-r border-border">
        <div className="flex gap-1 p-4 pb-2">
          {STATUSES.map((option) => (
            <Button
              key={option.status}
              type="button"
              size="sm"
              variant="primary"
              intensity={status === option.status ? "solid" : "ghost"}
              onClick={() => setStatus(option.status)}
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
                <span className="block text-xs text-muted-foreground">
                  {reporter(request.reportedBySaId)} · {request.createdAt.slice(0, 10)} · {request.issues.length}{" "}
                  {request.issues.length === 1 ? "issue" : "issues"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="h-full min-w-0 flex-1 overflow-y-auto">
        {selected === null ? (
          <p className="p-6 text-sm text-muted-foreground">Select a request to split it into issues.</p>
        ) : (
          <div key={selected.requestId} className="mx-auto flex max-w-2xl flex-col gap-4 p-6">
            <div className="rounded-md border border-border bg-muted/40 p-4">
              <p className="whitespace-pre-wrap text-sm">{selected.techComment}</p>
              <p className="mt-2 text-xs text-muted-foreground">
                {reporter(selected.reportedBySaId)} · {selected.createdAt.slice(0, 10)}
              </p>
            </div>

            {selected.issues.map((issue) => (
              <IssueForm
                key={issue.issueId}
                requestId={selected.requestId}
                issue={issue}
                save={saveMaintenanceIssue}
                creators={creators}
              />
            ))}

            {adding ? (
              <IssueForm
                requestId={selected.requestId}
                save={saveMaintenanceIssue}
                creators={creators}
                onSaved={() => setAdding(false)}
                onCancel={() => setAdding(false)}
              />
            ) : (
              <Button type="button" variant="outline" onClick={() => setAdding(true)}>
                Add issue
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
