"use client";

import { useState } from "react";
import { useSelector } from "react-redux";
import { useAppDispatch } from "@/lib/hooks/redux";
import type { SaveEquipmentParams } from "@/app/equipment/equipment/EquipmentTypes";
import { equipmentClassSelect } from "@/app/equipment/equipmentClass/equipmentClassSelect";
import type { SaveEquipmentClassParams } from "@/app/equipment/equipmentClass/EquipmentClassTypes";
import type { SavePartParams } from "@/app/equipment/part/PartTypes";
import { ClassDetail } from "@/app/maintenance/inbox/_components/ClassDetail";
import { CreateForm, type Created } from "@/app/maintenance/inbox/_components/CreateDialog";
import { EquipmentDetail } from "@/app/maintenance/inbox/_components/EquipmentDetail";
import { PartDetail } from "@/app/maintenance/inbox/_components/PartDetail";
import { ReportsPane } from "@/app/maintenance/inbox/_components/ReportsPane";
import { inboxWorkspaceActions, type ManageMode, type ManageTab } from "@/app/maintenance/inbox/inboxWorkspaceSlice";
import { inboxWorkspaceSelect } from "@/app/maintenance/inbox/inboxWorkspaceSelect";
import { revealEquipment, revealPart } from "@/app/maintenance/inbox/inboxWorkspaceThunks";
import type { Creators } from "@/app/maintenance/inbox/useCreateOnTheFly";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { can } from "@/permission/can";
import { Combobox } from "@/style/components/combobox";
import { Label } from "@/style/components/label";
import { Tabs, TabsList, TabsTrigger } from "@/style/components/tabs";

type ManageModePaneProps = {
  saveEquipment: (params: SaveEquipmentParams) => Promise<boolean>;
  saveEquipmentClass: (params: SaveEquipmentClassParams) => Promise<boolean>;
  savePart: (params: SavePartParams) => Promise<boolean>;
  creators: Creators;
};

const ADD_LABELS: Record<ManageTab, string> = {
  equipment: "Add New Equipment",
  classes: "Add New Class",
  parts: "Add New Part",
};

/**
 * The bottom half of the manage panel: what to do with the current entity tab. A tab strip picks the
 * mode (Edit Details for the selected row, Reports for its history, Add New for a record of the tab's
 * kind), and the content scrolls on its own. Each editor is keyed by its record so choosing another row
 * starts a fresh draft.
 */
export function ManageModePane({ saveEquipment, saveEquipmentClass, savePart, creators }: ManageModePaneProps) {
  const dispatch = useAppDispatch();
  const allows = useSelector(userCapabilitiesSelect.allows);
  const tab = useSelector(inboxWorkspaceSelect.manageTab);
  const mode = useSelector(inboxWorkspaceSelect.manageMode);
  const equipment = useSelector(inboxWorkspaceSelect.selectedEquipment);
  const equipmentClass = useSelector(inboxWorkspaceSelect.selectedClass);
  const part = useSelector(inboxWorkspaceSelect.selectedPart);

  const canAdd = allows(
    tab === "equipment" ? can.equipment.write : tab === "classes" ? can.equipmentClasses.write : can.parts.write,
  );
  // Without the right to add, the Add New tab is off, so never sit on it.
  const shownMode: ManageMode = mode === "add" && !canAdd ? "details" : mode;

  return (
    <div className="flex min-h-0 flex-1 basis-0 flex-col border-t border-border">
      <div className="shrink-0 px-4 pt-3">
        <Tabs value={shownMode} onValueChange={(next) => dispatch(inboxWorkspaceActions.setManageMode(next as ManageMode))}>
          <TabsList>
            <TabsTrigger value="details">Edit Details</TabsTrigger>
            <TabsTrigger value="reports">Reports</TabsTrigger>
            <TabsTrigger value="add" disabled={!canAdd}>
              Add New
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {shownMode === "details" && tab === "equipment" && (
          equipment ? <EquipmentDetail key={equipment.equipmentKey} item={equipment} save={saveEquipment} /> : <NothingSelected />
        )}
        {shownMode === "details" && tab === "classes" && (
          equipmentClass ? <ClassDetail key={equipmentClass.classKey} item={equipmentClass} save={saveEquipmentClass} /> : <NothingSelected />
        )}
        {shownMode === "details" && tab === "parts" && (
          part ? <PartDetail key={part.partKey} item={part} save={savePart} /> : <NothingSelected />
        )}
        {shownMode === "reports" && <ReportsPane />}
        {shownMode === "add" && <AddNew key={tab} tab={tab} creators={creators} />}
      </div>
    </div>
  );
}

function NothingSelected() {
  return <p className="text-sm text-muted-foreground">Select a row above.</p>;
}

/**
 * The create form for the current tab, inline. It is the same form as the create dialog, so the
 * checks are the same. What it makes becomes the selection and the pane goes back to Edit Details;
 * Cancel just goes back. A part needs its class, so that is chosen first (starting from the class
 * the panel has selected).
 */
function AddNew({ tab, creators }: { tab: ManageTab; creators: Creators }) {
  const dispatch = useAppDispatch();
  const classes = useSelector(equipmentClassSelect.docs);
  const selectedClassKey = useSelector(inboxWorkspaceSelect.selectedClassKey);
  const [partClassKey, setPartClassKey] = useState(selectedClassKey);

  function done(created: Created | null) {
    if (created?.kind === "equipment") {
      dispatch(inboxWorkspaceActions.selectEquipment(created.key));
      dispatch(revealEquipment(created.key));
    } else if (created?.kind === "class") {
      dispatch(inboxWorkspaceActions.selectClass(created.key));
    } else if (created?.kind === "part") {
      dispatch(inboxWorkspaceActions.selectPart(created.key));
      dispatch(revealPart(created.key));
    }
    dispatch(inboxWorkspaceActions.setManageMode("details"));
  }

  if (tab === "parts") {
    const classOptions = classes
      .filter((item) => !item.retired || item.classKey === partClassKey)
      .map((item) => ({ value: item.classKey, label: item.label }))
      .sort((a, b) => a.label.localeCompare(b.label));
    return (
      <div className="flex flex-col gap-3">
        <p className="text-sm font-medium">{ADD_LABELS[tab]}</p>
        <div className="flex flex-col gap-1">
          <Label htmlFor="add-part-class">Class</Label>
          <Combobox
            id="add-part-class"
            options={classOptions}
            value={partClassKey}
            onChange={setPartClassKey}
            placeholder="Pick the class the part belongs to"
          />
        </div>
        {partClassKey ? (
          <CreateForm
            key={partClassKey}
            inline
            request={{ kind: "part", text: "", classKey: partClassKey }}
            creators={creators}
            onDone={done}
          />
        ) : (
          <p className="text-sm text-muted-foreground">A part belongs to a class, so pick one first.</p>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm font-medium">{ADD_LABELS[tab]}</p>
      <CreateForm
        inline
        fixedKind={tab === "equipment" ? "equipment" : "class"}
        request={{ kind: "target", text: "" }}
        creators={creators}
        onDone={done}
      />
    </div>
  );
}
