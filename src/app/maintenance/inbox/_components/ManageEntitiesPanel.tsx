"use client";

import { useSelector } from "react-redux";
import { useAppDispatch } from "@/lib/hooks/redux";
import { ManageClasses } from "@/app/maintenance/inbox/_components/ManageClasses";
import { ManageEquipment } from "@/app/maintenance/inbox/_components/ManageEquipment";
import { ManageParts } from "@/app/maintenance/inbox/_components/ManageParts";
import { inboxWorkspaceActions, type ManageTab } from "@/app/maintenance/inbox/inboxWorkspaceSlice";
import { inboxWorkspaceSelect } from "@/app/maintenance/inbox/inboxWorkspaceSelect";
import { Tabs, TabsList, TabsTrigger } from "@/style/components/tabs";

/**
 * The right panel: tabs for equipment, classes and parts, where Kevin looks after the trees. The
 * tab and each tab's selection live in the store (`inboxWorkspaceSlice`) so choosing something for
 * an issue moves this panel to it.
 */
export function ManageEntitiesPanel() {
  const dispatch = useAppDispatch();
  const tab = useSelector(inboxWorkspaceSelect.manageTab);

  return (
    <div className="flex flex-col gap-3 p-4">
      <Tabs value={tab} onValueChange={(next) => dispatch(inboxWorkspaceActions.setManageTab(next as ManageTab))}>
        <TabsList>
          <TabsTrigger value="equipment">Equipment</TabsTrigger>
          <TabsTrigger value="classes">Equipment Classes</TabsTrigger>
          <TabsTrigger value="parts">Parts</TabsTrigger>
        </TabsList>
      </Tabs>
      {tab === "equipment" && <ManageEquipment />}
      {tab === "classes" && <ManageClasses />}
      {tab === "parts" && <ManageParts />}
    </div>
  );
}
