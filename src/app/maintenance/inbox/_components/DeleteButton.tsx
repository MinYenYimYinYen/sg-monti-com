"use client";

import { useSelector } from "react-redux";
import { Trash2 } from "lucide-react";
import type { EquipmentDeletionEntity } from "@/app/equipment/deletion/equipmentDeletionTypes";
import { useEquipmentDeletion } from "@/app/equipment/deletion/useEquipmentDeletion";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { can } from "@/permission/can";
import type { Capability } from "@/permission/PermissionTypes";
import { Button } from "@/style/components/button";

const DELETE_CAPABILITY: Record<EquipmentDeletionEntity, Capability> = {
  equipmentClass: can.equipmentClasses.delete,
  part: can.parts.delete,
  equipment: can.equipment.delete,
  maintenanceRequest: can.maintenanceRequests.delete,
  maintenanceIssue: can.maintenanceIssues.delete,
};

type DeleteButtonProps = {
  entity: EquipmentDeletionEntity;
  itemKey: string;
  /** What the dialog calls the record. */
  label: string;
  /** Text on the button. */
  children?: string;
  disabled?: boolean;
};

/**
 * Opens the delete dialog (`DeleteEntityDialog`) for one record. Shown only to someone who holds that
 * resource's `delete` capability. Deleting is rare, so it is a quiet button, away from Save.
 */
export function DeleteButton({ entity, itemKey, label, children = "Delete...", disabled }: DeleteButtonProps) {
  const allows = useSelector(userCapabilitiesSelect.allows);
  const { startRemoval } = useEquipmentDeletion();

  if (!allows(DELETE_CAPABILITY[entity])) return null;
  return (
    <Button
      type="button"
      size="sm"
      variant="destructive"
      intensity="ghost"
      disabled={disabled}
      onClick={() => startRemoval({ entity, key: itemKey, label })}
    >
      <Trash2 className="size-4" /> {children}
    </Button>
  );
}
