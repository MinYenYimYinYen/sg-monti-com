import { createSlice } from "@reduxjs/toolkit";
import { createStandardThunk } from "@/store/reduxUtil/thunkFactories";
import type { MaintenanceRequestContract } from "@/app/equipment/maintenanceRequest/api/MaintenanceRequestContract";
import type { MaintenanceRequestDoc } from "@/app/equipment/maintenanceRequest/MaintenanceRequestTypes";

type MaintenanceRequestState = {
  docs: MaintenanceRequestDoc[];
};

const initialState: MaintenanceRequestState = {
  docs: [],
};

const API_PATH = "/equipment/maintenanceRequest/api";

export const getAllMaintenanceRequests = createStandardThunk<MaintenanceRequestContract, "getAll">({
  typePrefix: "maintenanceRequest/getAll",
  apiPath: API_PATH,
  opName: "getAll",
});

export const saveMaintenanceRequest = createStandardThunk<MaintenanceRequestContract, "save">({
  typePrefix: "maintenanceRequest/save",
  apiPath: API_PATH,
  opName: "save",
});

const maintenanceRequestSlice = createSlice({
  name: "maintenanceRequest",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder.addCase(getAllMaintenanceRequests.fulfilled, (state, action) => {
      state.docs = action.payload;
    });
    builder.addCase(saveMaintenanceRequest.fulfilled, (state, action) => {
      const saved = action.payload;
      const index = state.docs.findIndex((doc) => doc.requestId === saved.requestId);
      if (index >= 0) {
        state.docs[index] = saved;
      } else {
        state.docs.push(saved);
      }
    });
  },
});

export const maintenanceRequestActions = {
  ...maintenanceRequestSlice.actions,
  getAllMaintenanceRequests,
  saveMaintenanceRequest,
};

export default maintenanceRequestSlice.reducer;
