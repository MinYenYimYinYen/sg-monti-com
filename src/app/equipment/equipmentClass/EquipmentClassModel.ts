import { Schema } from "mongoose";
import { createModel } from "@/lib/mongoose/createModel";
import type { EquipmentClassDoc } from "@/app/equipment/equipmentClass/EquipmentClassTypes";

// Types live in EquipmentClassTypes.ts.

const EquipmentClassSchema = new Schema<EquipmentClassDoc>(
  {
    classKey: { type: String, required: true, unique: true },
    label: { type: String, required: true },
    retired: { type: Boolean },
  },
  { timestamps: true },
);

export const EquipmentClassModel = createModel<EquipmentClassDoc>("EquipmentClass", EquipmentClassSchema);
