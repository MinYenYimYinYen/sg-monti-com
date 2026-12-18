"use client";

import { useState } from "react";
import { useSelector } from "react-redux";
import { useAppDispatch } from "@/lib/hooks/redux";
import { equipmentClassSelect } from "@/app/equipment/equipmentClass/equipmentClassSelect";
import { equipmentGraphSelect } from "@/app/equipment/graph/equipmentGraphSelect";
import type { MaintenanceIssue } from "@/app/equipment/graph/graphTypes";
import type { SaveMaintenanceIssueParams } from "@/app/equipment/maintenanceIssue/MaintenanceIssueTypes";
import { useCreateDialog } from "@/app/maintenance/inbox/_components/CreateDialog";
import { TargetPicker } from "@/app/maintenance/inbox/_components/TargetPicker";
import { filterPartPaths, partPathLabel, partsForClass } from "@/app/maintenance/inbox/_lib/inboxLogic";
import { inboxWorkspaceActions } from "@/app/maintenance/inbox/inboxWorkspaceSlice";
import { pickEquipmentForIssue, pickPartForIssue } from "@/app/maintenance/inbox/inboxWorkspaceThunks";
import { partPathNeedsCreate, type TargetValue } from "@/app/maintenance/inbox/_lib/targetPickerLogic";
import type { Creators } from "@/app/maintenance/inbox/useCreateOnTheFly";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { can } from "@/permission/can";
import { Button } from "@/style/components/button";
import { Combobox } from "@/style/components/combobox";
import { Label } from "@/style/components/label";
import { Textarea } from "@/style/components/textarea";

type IssueFormProps = {
  requestId: string;
  /** The issue being edited; omitted for a new one. */
  issue?: MaintenanceIssue;
  save: (params: SaveMaintenanceIssueParams) => Promise<boolean>;
  /** Makes a class, equipment or part that does not exist yet, from inside the pickers. */
  creators: Creators;
  /** Called after a successful save of a new issue, so the parent can close the form. */
  onSaved?: () => void;
  onCancel?: () => void;
};

/**
 * One issue: what it is about (a piece of equipment or a whole class, chosen in one two-column
 * picker), an optional part and Kevin's comment. Exactly one of equipment or class is ever sent,
 * which is what the server requires, and it is whichever column the choice came from. The fields
 * are in the same order on screen and in the page, so Tab walks them top to bottom. A closed issue
 * is shown read-only (closing is step 5b), and an edit keeps the issue's close date and work lines,
 * because a save that left them out would remove them.
 */
export function IssueForm({ requestId, issue, save, creators, onSaved, onCancel }: IssueFormProps) {
  const dispatch = useAppDispatch();
  const allows = useSelector(userCapabilitiesSelect.allows);
  const classes = useSelector(equipmentClassSelect.docs);
  const equipment = useSelector(equipmentGraphSelect.equipment);
  const parts = useSelector(equipmentGraphSelect.parts);
  const equipmentMap = useSelector(equipmentGraphSelect.equipmentMap);

  const { requestCreate, dialog } = useCreateDialog(creators);

  const [issueId] = useState(() => issue?.issueId ?? crypto.randomUUID());
  const [target, setTarget] = useState<TargetValue | null>(
    issue?.equipmentKey
      ? { kind: "equipment", key: issue.equipmentKey }
      : issue?.classKey
        ? { kind: "class", key: issue.classKey }
        : null,
  );
  const [partKey, setPartKey] = useState(issue?.partKey ?? "");
  const [shopComment, setShopComment] = useState(issue?.shopComment ?? "");
  const [isSaving, setIsSaving] = useState(false);

  const readOnly = !allows(can.maintenanceIssues.write) || (issue?.x.isClosed ?? false);

  // The class the issue is about, so the part list can narrow to it and new parts land in it.
  const resolvedClassKey =
    target?.kind === "equipment" ? (equipmentMap.get(target.key)?.classKey ?? "") : (target?.key ?? "");
  const partOptions = partsForClass(parts, resolvedClassKey)
    .filter((part) => !part.retired || part.partKey === partKey)
    .map((part) => ({ value: part.partKey, label: partPathLabel(part) }));
  const chosenPart = parts.find((part) => part.partKey === partKey);
  const partOutsideClass = !!chosenPart && !!resolvedClassKey && chosenPart.classKey !== resolvedClassKey;

  async function handleSave() {
    if (!target || isSaving) return;
    setIsSaving(true);
    const saved = await save({
      issueId,
      requestId,
      ...(target.kind === "equipment" ? { equipmentKey: target.key } : { classKey: target.key }),
      ...(partKey ? { partKey } : {}),
      shopComment,
      ...(issue?.closedOn ? { closedOn: issue.closedOn } : {}),
      partWork: issue?.partWork ?? [],
    });
    setIsSaving(false);
    if (saved && !issue) onSaved?.();
  }

  return (
    <div className="flex flex-col gap-3 rounded-md border border-border bg-card p-4">
      <div className="flex flex-col gap-1">
        <Label htmlFor={`target-pick-${issueId}`}>Equipment or class</Label>
        <TargetPicker
          id={`target-pick-${issueId}`}
          value={target}
          onChange={(next) => {
            setTarget(next);
            setPartKey("");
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
        <Combobox
          id={`part-pick-${issueId}`}
          options={partOptions}
          value={partKey}
          onChange={(next) => {
            setPartKey(next);
            if (next) dispatch(pickPartForIssue(next));
          }}
          placeholder={resolvedClassKey ? "Pick a part, or type Wheels > Back Left > Tire" : "Pick equipment or a class first"}
          allowClear
          onCreate={async (text) => (await requestCreate({ kind: "part", text, classKey: resolvedClassKey }))?.key ?? null}
          filter={filterPartPaths}
          shouldCreate={(text) => partPathNeedsCreate(text, resolvedClassKey, parts)}
          createOnEnter={(text) => text.includes(">")}
          disabled={readOnly || !resolvedClassKey}
        />
        {partOutsideClass && (
          <p className="text-xs text-muted-foreground">This part belongs to a different class than the issue.</p>
        )}
      </div>

      <div className="flex flex-col gap-1">
        <Label htmlFor={`comment-${issueId}`}>Shop comment</Label>
        <Textarea
          id={`comment-${issueId}`}
          value={shopComment}
          onChange={(event) => setShopComment(event.target.value)}
          disabled={readOnly}
        />
      </div>

      {!readOnly && (
        <div className="flex gap-2">
          <Button type="button" disabled={!target || isSaving} onClick={handleSave}>
            Save issue
          </Button>
          {onCancel && (
            <Button type="button" variant="outline" onClick={onCancel}>
              Cancel
            </Button>
          )}
        </div>
      )}
      {dialog}
    </div>
  );
}
