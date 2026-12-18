import { Schema } from "mongoose";
import { createModel } from "@/lib/mongoose/createModel";
import type { MaintenanceRequestDoc } from "@/app/equipment/maintenanceRequest/MaintenanceRequestTypes";

// Types live in MaintenanceRequestTypes.ts, which also records that `reportedBySaId` survives a user delete.

const MaintenanceRequestSchema = new Schema<MaintenanceRequestDoc>(
  {
    requestId: { type: String, required: true, unique: true },
    techComment: { type: String, required: true },
    reportedBySaId: { type: String, required: true },
    status: { type: String, enum: ["submitted", "acknowledged", "closed"], default: "submitted" },
    acknowledgedAt: { type: String },
    closedAt: { type: String },
    closedBySaId: { type: String },
  },
  { timestamps: true },
);

export const MaintenanceRequestModel = createModel<MaintenanceRequestDoc>(
  "MaintenanceRequest",
  MaintenanceRequestSchema,
);
