import { Schema } from "mongoose";
import { createModel } from "@/lib/mongoose/createModel";
import { PART_WORK_TYPE_KEYS } from "@/app/equipment/maintenanceIssue/maintenanceIssueConst";
import type { MaintenanceIssueDoc } from "@/app/equipment/maintenanceIssue/MaintenanceIssueTypes";

// Types live in MaintenanceIssueTypes.ts.

const MaintenanceIssueSchema = new Schema<MaintenanceIssueDoc>(
  {
    issueId: { type: String, required: true, unique: true },
    requestId: { type: String, required: true, index: true },
    equipmentKey: { type: String, index: true },
    classKey: { type: String, index: true },
    issueComment: { type: String, default: "" },
    closedOn: { type: String },
    closedBySaId: { type: String },
    partWork: {
      type: [
        {
          _id: false,
          partKey: { type: String, required: true },
          equipmentKey: { type: String },
          workType: { type: String, enum: [...PART_WORK_TYPE_KEYS] },
          vendor: { type: String },
          price: { type: Number },
          performedOn: { type: String, required: true },
          partWorkComment: { type: String },
        },
      ],
      default: [],
    },
  },
  { timestamps: true },
);

// "What has been done to this part or equipment" reads the work lines.
MaintenanceIssueSchema.index({ "partWork.partKey": 1 });
MaintenanceIssueSchema.index({ "partWork.equipmentKey": 1 });

export const MaintenanceIssueModel = createModel<MaintenanceIssueDoc>("MaintenanceIssue", MaintenanceIssueSchema);
