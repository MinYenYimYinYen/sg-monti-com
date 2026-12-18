"use client";

import { useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { Check, Plus, X } from "lucide-react";
import { authSelect } from "@/app/auth/authSelect";
import { useKioskSignInDialog } from "@/app/equipment/_components/KioskSignIn";
import { equipmentClassSelect } from "@/app/equipment/equipmentClass/equipmentClassSelect";
import { equipmentGraphSelect } from "@/app/equipment/graph/equipmentGraphSelect";
import type { MaintenanceIssue, Part } from "@/app/equipment/graph/graphTypes";
import type {
  SaveMaintenanceIssueParams,
  SetIssueClosedParams,
} from "@/app/equipment/maintenanceIssue/MaintenanceIssueTypes";
import { useCreateDialog } from "@/app/maintenance/inbox/_components/CreateDialog";
import { DeleteButton } from "@/app/maintenance/inbox/_components/DeleteButton";
import { TargetPicker } from "@/app/maintenance/inbox/_components/TargetPicker";
import { filterPartPaths, partPathLabel, partsForClass } from "@/app/maintenance/inbox/_lib/inboxLogic";
import {
  draftFromIssue,
  draftToSaveParams,
  isDraftDirty,
  issueDraftProblem,
  newIssueDraft,
  newWorkLine,
  retargetDraft,
  type IssueDraft,
  type WorkLineDraft,
} from "@/app/maintenance/inbox/_lib/issueDraftLogic";
import { inboxWorkspaceActions } from "@/app/maintenance/inbox/inboxWorkspaceSlice";
import { inboxWorkspaceSelect } from "@/app/maintenance/inbox/inboxWorkspaceSelect";
import { pickEquipmentForIssue, pickPartForIssue } from "@/app/maintenance/inbox/inboxWorkspaceThunks";
import { partPathNeedsCreate } from "@/app/maintenance/inbox/_lib/targetPickerLogic";
import type { Created, CreateRequest } from "@/app/maintenance/inbox/_components/CreateDialog";
import type { Creators } from "@/app/maintenance/inbox/useCreateOnTheFly";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { useAppDispatch } from "@/lib/hooks/redux";
import { can } from "@/permission/can";
import { Button } from "@/style/components/button";
import { Combobox } from "@/style/components/combobox";
import { Input } from "@/style/components/input";
import { Label } from "@/style/components/label";
import { Textarea } from "@/style/components/textarea";

type IssueFormProps = {
  requestId: string;
  /** The key of the issue: the stored one, or the one minted for a new issue. */
  issueId: string;
  /** The issue being edited; omitted for a new one. */
  issue?: MaintenanceIssue;
  save: (params: SaveMaintenanceIssueParams) => Promise<boolean>;
  setClosed: (params: SetIssueClosedParams) => Promise<boolean>;
  /** Makes a class, equipment or part that does not exist yet, from inside the pickers. */
  creators: Creators;
  /** Called after a successful save of a new issue, so the parent can close the form. */
  onSaved?: () => void;
  onCancel?: () => void;
};

/**
 * One issue: what it is about (a piece of equipment or a whole class, chosen in one two-column
 * picker), an optional part, Kevin's comment, and the work done (any number of lines, added with
 * "Add part"). Exactly one of equipment or class is ever sent, whichever column the choice came from.
 * The fields are in the same order on screen and in the page, so Tab walks them top to bottom.
 *
 * Edits live in the Redux draft (`inboxWorkspace.issueDrafts`), not in this component. A form with no
 * draft shows the stored issue, so it always follows the store; Save is enabled only for a draft that
 * differs from it and has what a save needs (`issueDraftProblem`). A closed issue collapses to its
 * comment and a Re-open button. Closing and re-opening act on the stored issue, not the draft, so
 * they wait for a save; on a kiosk session they ask for the person's own login first.
 */
export function IssueForm({ requestId, issueId, issue, save, setClosed, creators, onSaved, onCancel }: IssueFormProps) {
  const dispatch = useAppDispatch();
  const allows = useSelector(userCapabilitiesSelect.allows);
  const isKiosk = useSelector(authSelect.isKiosk);
  const classes = useSelector(equipmentClassSelect.docs);
  const equipment = useSelector(equipmentGraphSelect.equipment);
  const parts = useSelector(equipmentGraphSelect.parts);
  const equipmentMap = useSelector(equipmentGraphSelect.equipmentMap);
  const storedDraft = useSelector(inboxWorkspaceSelect.issueDrafts)[issueId];

  const { requestCreate, dialog } = useCreateDialog(creators);
  const { askSignIn, dialog: signInDialog } = useKioskSignInDialog();
  const [isSaving, setIsSaving] = useState(false);

  const cleanDraft = useMemo(
    () => (issue ? draftFromIssue(issue) : newIssueDraft({ issueId, requestId })),
    [issue, issueId, requestId],
  );
  const draft = storedDraft ?? cleanDraft;
  const { target, partKey, shopComment } = draft;

  const canWrite = allows(can.maintenanceIssues.write);
  // What the delete dialog calls this issue: the start of the comment.
  const issueLabel = issue?.shopComment.trim().slice(0, 40) || "this issue";
  const readOnly = !canWrite || isSaving;
  const isDirty = isDraftDirty(draft, issue);
  const problem = issueDraftProblem(draft);

  function edit(next: IssueDraft) {
    dispatch(inboxWorkspaceActions.setIssueDraft(next));
  }

  // The class the issue is about, so the part lists can narrow to it and new parts land in it.
  const resolvedClassKey =
    target?.kind === "equipment" ? (equipmentMap.get(target.key)?.classKey ?? "") : (target?.key ?? "");

  async function handleSave() {
    if (problem || !isDirty || isSaving) return;
    setIsSaving(true);
    const saved = await save(draftToSaveParams(draft));
    setIsSaving(false);
    if (saved && !issue) onSaved?.();
  }

  function handleDiscard() {
    dispatch(inboxWorkspaceActions.discardIssueDraft(issueId));
    onCancel?.();
  }

  async function handleSetClosed(closed: boolean) {
    const signIn = isKiosk
      ? await askSignIn(closed ? "Sign in to close this issue" : "Sign in to re-open this issue")
      : null;
    if (isKiosk && !signIn) return;
    setIsSaving(true);
    await setClosed({ issueId, closed, ...(signIn ? { credentials: signIn } : {}) });
    setIsSaving(false);
  }

  if (issue?.x.isClosed) {
    return (
      <div className="flex items-start gap-2 rounded-md border border-border bg-card px-4 py-3">
        <Check className="mt-0.5 size-4 shrink-0 text-green-600 dark:text-green-500" aria-label="Closed" />
        <p className="min-w-0 flex-1 whitespace-pre-wrap text-sm">{issue.shopComment || "No comment."}</p>
        {canWrite && (
          <Button type="button" size="sm" variant="outline" disabled={isSaving} onClick={() => handleSetClosed(false)}>
            Re-open
          </Button>
        )}
        <DeleteButton entity="maintenanceIssue" itemKey={issueId} label={issueLabel} />
        {signInDialog}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-md border border-border bg-card p-4">
      <div className="flex flex-col gap-1">
        <Label htmlFor={`target-pick-${issueId}`}>Equipment or class</Label>
        <TargetPicker
          id={`target-pick-${issueId}`}
          value={target}
          onChange={(next) => {
            edit(retargetDraft(draft, next));
            // The manage panel follows what Kevin chooses, so tell it.
            if (next?.kind === "equipment") dispatch(pickEquipmentForIssue(next.key));
            else if (next?.kind === "class") dispatch(inboxWorkspaceActions.pickedClass(next.key));
          }}
          equipment={equipment}
          classes={classes}
          requestCreate={requestCreate}
          disabled={readOnly}
        />
      </div>

      <div className="flex flex-col gap-1">
        <Label htmlFor={`part-pick-${issueId}`}>Part (optional)</Label>
        <PartPicker
          id={`part-pick-${issueId}`}
          value={partKey}
          classKey={resolvedClassKey}
          parts={parts}
          requestCreate={requestCreate}
          disabled={readOnly || !resolvedClassKey}
          onChange={(next) => {
            edit({ ...draft, partKey: next });
            if (next) dispatch(pickPartForIssue(next));
          }}
        />
      </div>

      <div className="flex flex-col gap-2">
        {draft.partWork.length > 0 && <Label>Work done</Label>}
        {draft.partWork.map((line, index) => (
          <WorkLineRow
            key={line.lineId}
            issueId={issueId}
            line={line}
            number={index + 1}
            classKey={resolvedClassKey}
            parts={parts}
            requestCreate={requestCreate}
            disabled={readOnly}
            onChange={(next) =>
              edit({ ...draft, partWork: draft.partWork.map((other) => (other.lineId === line.lineId ? next : other)) })
            }
            onRemove={() => edit({ ...draft, partWork: draft.partWork.filter((other) => other.lineId !== line.lineId) })}
          />
        ))}
        {!readOnly && (
          <div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                edit({ ...draft, partWork: [...draft.partWork, newWorkLine({ draft, lineId: crypto.randomUUID() })] })
              }
            >
              <Plus className="size-4" /> Add Part
            </Button>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-1">
        <Label htmlFor={`comment-${issueId}`}>Shop comment</Label>
        <Textarea
          id={`comment-${issueId}`}
          value={shopComment}
          onChange={(event) => edit({ ...draft, shopComment: event.target.value })}
          disabled={readOnly}
        />
      </div>

      {canWrite && (
        <div className="flex flex-col gap-2">
          {problem && (isDirty || !issue) && <p className="text-xs text-muted-foreground">{problem}</p>}
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={!!problem || !isDirty || isSaving} onClick={handleSave}>
              Save issue
            </Button>
            {issue && isDirty && (
              <Button type="button" variant="outline" disabled={isSaving} onClick={handleDiscard}>
                Discard changes
              </Button>
            )}
            {!issue && onCancel && (
              <Button type="button" variant="outline" disabled={isSaving} onClick={handleDiscard}>
                Cancel
              </Button>
            )}
            {issue && (
              <Button
                type="button"
                variant="primary"
                intensity="ghost"
                className="ml-auto"
                disabled={isDirty || isSaving}
                title={isDirty ? "Save or discard your changes first." : undefined}
                onClick={() => handleSetClosed(true)}
              >
                Close issue
              </Button>
            )}
            {issue && <DeleteButton entity="maintenanceIssue" itemKey={issueId} label={issueLabel}>Delete issue...</DeleteButton>}
          </div>
        </div>
      )}
      {dialog}
      {signInDialog}
    </div>
  );
}

type PartPickerProps = {
  id: string;
  value: string;
  /** The class whose parts are offered. A chosen part outside it is still shown, with a note. */
  classKey: string;
  parts: Part[];
  requestCreate: (request: CreateRequest) => Promise<Created | null>;
  disabled: boolean;
  onChange: (partKey: string) => void;
};

/** A part picked by its path ("Hose reel > Swivel"), or made on the fly from typed text. */
function PartPicker({ id, value, classKey, parts, requestCreate, disabled, onChange }: PartPickerProps) {
  const options = partsForClass(parts, classKey)
    .filter((part) => !part.retired || part.partKey === value)
    .map((part) => ({ value: part.partKey, label: partPathLabel(part) }));
  const chosen = parts.find((part) => part.partKey === value);
  const outsideClass = !!chosen && !!classKey && chosen.classKey !== classKey;
  // A part kept from before the class changed has to stay in the list to be shown.
  if (chosen && outsideClass) options.push({ value: chosen.partKey, label: partPathLabel(chosen) });

  return (
    <>
      <Combobox
        id={id}
        options={options}
        value={value}
        onChange={onChange}
        placeholder={classKey ? "Pick a part, or type Wheels > Back Left > Tire" : "Pick equipment or a class first"}
        allowClear
        onCreate={async (text) => (await requestCreate({ kind: "part", text, classKey }))?.key ?? null}
        filter={filterPartPaths}
        shouldCreate={(text) => partPathNeedsCreate(text, classKey, parts)}
        createOnEnter={(text) => text.includes(">")}
        disabled={disabled}
      />
      {outsideClass && (
        <p className="text-xs text-muted-foreground">This part belongs to a different class than the issue.</p>
      )}
    </>
  );
}

type WorkLineRowProps = {
  issueId: string;
  line: WorkLineDraft;
  /** 1-based, for the remove button's label. */
  number: number;
  classKey: string;
  parts: Part[];
  requestCreate: (request: CreateRequest) => Promise<Created | null>;
  disabled: boolean;
  onChange: (line: WorkLineDraft) => void;
  onRemove: () => void;
};

/** One line of work: the part, fixed or replaced, the day, and an optional vendor and price. */
function WorkLineRow({ issueId, line, number, classKey, parts, requestCreate, disabled, onChange, onRemove }: WorkLineRowProps) {
  const dispatch = useAppDispatch();
  const rowId = `${issueId}-${line.lineId}`;

  return (
    <div className="flex flex-col gap-2 rounded-md border border-border bg-muted/30 p-3">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <PartPicker
            id={`line-part-${rowId}`}
            value={line.partKey}
            classKey={classKey}
            parts={parts}
            requestCreate={requestCreate}
            disabled={disabled || !classKey}
            onChange={(next) => {
              onChange({ ...line, partKey: next });
              if (next) dispatch(pickPartForIssue(next));
            }}
          />
        </div>
        {!disabled && (
          <Button type="button" size="icon" variant="primary" intensity="ghost" aria-label={`Remove work line ${number}`} onClick={onRemove}>
            <X className="size-4" />
          </Button>
        )}
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <div className="flex gap-1" role="group" aria-label={`Work line ${number} type`}>
          {(["fixed", "replaced"] as const).map((workType) => (
            <Button
              key={workType}
              type="button"
              size="sm"
              variant="primary"
              intensity={line.workType === workType ? "solid" : "ghost"}
              disabled={disabled}
              aria-pressed={line.workType === workType}
              onClick={() => onChange({ ...line, workType })}
            >
              {workType === "fixed" ? "Fixed" : "Replaced"}
            </Button>
          ))}
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor={`line-date-${rowId}`} className="text-xs">
            Date
          </Label>
          <Input
            id={`line-date-${rowId}`}
            type="date"
            className="w-40"
            value={line.performedOn}
            disabled={disabled}
            onChange={(event) => onChange({ ...line, performedOn: event.target.value })}
          />
        </div>
        <div className="flex min-w-32 flex-1 flex-col gap-1">
          <Label htmlFor={`line-vendor-${rowId}`} className="text-xs">
            Vendor
          </Label>
          <Input
            id={`line-vendor-${rowId}`}
            value={line.vendor}
            disabled={disabled}
            onChange={(event) => onChange({ ...line, vendor: event.target.value })}
          />
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor={`line-price-${rowId}`} className="text-xs">
            Price
          </Label>
          <Input
            id={`line-price-${rowId}`}
            className="w-28"
            inputMode="decimal"
            value={line.price}
            disabled={disabled}
            onChange={(event) => onChange({ ...line, price: event.target.value })}
          />
        </div>
      </div>
    </div>
  );
}
