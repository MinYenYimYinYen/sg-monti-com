import { Schema } from "mongoose";
import { createModel } from "@/lib/mongoose/createModel";
import type { PartDoc } from "@/app/equipment/part/PartTypes";

// Types live in PartTypes.ts.

const PartSchema = new Schema<PartDoc>(
  {
    partKey: { type: String, required: true, unique: true },
    classKey: { type: String, required: true, index: true },
    parentPartKey: { type: String },
    name: { type: String, required: true },
    retired: { type: Boolean },
    brands: {
      type: [{ _id: false, brand: { type: String, required: true }, comments: { type: String, default: "" } }],
      default: [],
    },
  },
  { timestamps: true },
);

export const PartModel = createModel<PartDoc>("Part", PartSchema);
