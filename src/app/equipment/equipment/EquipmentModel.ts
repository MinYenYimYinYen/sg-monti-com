import { Schema } from "mongoose";
import { createModel } from "@/lib/mongoose/createModel";
import type { EquipmentDoc } from "@/app/equipment/equipment/EquipmentTypes";

// Types live in EquipmentTypes.ts.

const EquipmentSchema = new Schema<EquipmentDoc>(
  {
    equipmentKey: { type: String, required: true, unique: true },
    classKey: { type: String, required: true, index: true },
    equipmentId: { type: String, required: true },
    modelNumber: { type: String },
    serialNumber: { type: String },
    parentEquipmentKey: { type: String },
    retired: { type: Boolean },
  },
  { timestamps: true },
);

export const EquipmentModel = createModel<EquipmentDoc>("Equipment", EquipmentSchema);
