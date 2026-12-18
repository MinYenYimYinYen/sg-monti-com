"use client";

import { useSelector } from "react-redux";
import { useAppDispatch } from "@/lib/hooks/redux";
import type { SaveEquipmentParams } from "@/app/equipment/equipment/EquipmentTypes";
import type { SaveEquipmentClassParams } from "@/app/equipment/equipmentClass/EquipmentClassTypes";
import type { SavePartParams } from "@/app/equipment/part/PartTypes";
import type { Creators } from "@/app/maintenance/inbox/useCreateOnTheFly";
import { ListToolbar } from "@/app/maintenance/inbox/_components/ListToolbar";
import { ManageClasses } from "@/app/maintenance/inbox/_components/ManageClasses";
import { ManageEquipment } from "@/app/maintenance/inbox/_components/ManageEquipment";
import { ManageModePane } from "@/app/maintenance/inbox/_components/ManageModePane";
import { ManageParts } from "@/app/maintenance/inbox/_components/ManageParts";
import { inboxWorkspaceActions, type ManageTab } from "@/app/maintenance/inbox/inboxWorkspaceSlice";
import { inboxWorkspaceSelect } from "@/app/maintenance/inbox/inboxWorkspaceSelect";
import { Tabs, TabsList, TabsTrigger } from "@/style/components/tabs";

type ManageEntitiesPanelProps = {
  saveEquipment: (params: SaveEquipmentParams) => Promise<boolean>;
  saveEquipmentClass: (params: SaveEquipmentClassParams) => Promise<boolean>;
  savePart: (params: SavePartParams) => Promise<boolean>;
  creators: Creators;
};

/**
 * The right panel, cut in half: tabs for equipment, classes and parts with their list on top, and
 * the selected item's modes (`ManageModePane`) below. Each half scrolls on its own, so a long list
 * never pushes the editor out of sight. The tab, the mode and each tab's selection live in the store
 * (`inboxWorkspaceSlice`) so choosing something for an issue moves this panel to it.
 */
export function ManageEntitiesPanel({ saveEquipment, saveEquipmentClass, savePart, creators }: ManageEntitiesPanelProps) {
  const dispatch = useAppDispatch();
  const tab = useSelector(inboxWorkspaceSelect.manageTab);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex min-h-0 flex-1 basis-0 flex-col">
        <div className="shrink-0 px-4 pt-4 pb-2">
          <Tabs value={tab} onValueChange={(next) => dispatch(inboxWorkspaceActions.setManageTab(next as ManageTab))}>
            <TabsList>
              <TabsTrigger value="equipment">Equipment</TabsTrigger>
              <TabsTrigger value="classes">Equipment Classes</TabsTrigger>
              <TabsTrigger value="parts">Parts</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        <div className="shrink-0 px-4 pb-2">
          <ListToolbar />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
          {tab === "equipment" && <ManageEquipment saveEquipment={saveEquipment} />}
          {tab === "classes" && <ManageClasses />}
          {tab === "parts" && <ManageParts savePart={savePart} />}
        </div>
      </div>
      <ManageModePane
        saveEquipment={saveEquipment}
        saveEquipmentClass={saveEquipmentClass}
        savePart={savePart}
        creators={creators}
      />
    </div>
  );
}
