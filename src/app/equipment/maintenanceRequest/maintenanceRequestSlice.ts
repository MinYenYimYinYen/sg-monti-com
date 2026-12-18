import { createSlice } from "@reduxjs/toolkit";
import { createStandardThunk } from "@/store/reduxUtil/thunkFactories";
import { isDeletionResultAction, removedKeysFor } from "@/lib/relationalDelete/deletionResultMatcher";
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

export const setMaintenanceRequestStatus = createStandardThunk<MaintenanceRequestContract, "setStatus">({
  typePrefix: "maintenanceRequest/setStatus",
  apiPath: API_PATH,
  opName: "setStatus",
});

export const assessRemoveMaintenanceRequest = createStandardThunk<MaintenanceRequestContract, "assessRemove">({
  typePrefix: "maintenanceRequest/assessRemove",
  apiPath: API_PATH,
  opName: "assessRemove",
});

export const removeMaintenanceRequest = createStandardThunk<MaintenanceRequestContract, "remove">({
  typePrefix: "maintenanceRequest/remove",
  apiPath: API_PATH,
  opName: "remove",
});

const maintenanceRequestSlice = createSlice({
  name: "maintenanceRequest",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder.addCase(getAllMaintenanceRequests.fulfilled, (state, action) => {
      state.docs = action.payload;
    });
    for (const thunk of [saveMaintenanceRequest, setMaintenanceRequestStatus]) {
      builder.addCase(thunk.fulfilled, (state, action) => {
        const saved = action.payload;
        const index = state.docs.findIndex((doc) => doc.requestId === saved.requestId);
        if (index >= 0) {
          state.docs[index] = saved;
        } else {
          state.docs.push(saved);
        }
      });
    }
    // Any delete that removes these records, including a cascade started from another module,
    // drops them here without this slice importing that module's thunks.
    builder.addMatcher(isDeletionResultAction, (state, action) => {
      const removedKeys = removedKeysFor({ result: action.payload, entity: "maintenanceRequest" });
      if (removedKeys.size === 0) return;
      state.docs = state.docs.filter((doc) => !removedKeys.has(doc.requestId));
    });
  },
});

export const maintenanceRequestActions = {
  ...maintenanceRequestSlice.actions,
  assessRemoveMaintenanceRequest,
  removeMaintenanceRequest,
  getAllMaintenanceRequests,
  saveMaintenanceRequest,
  setMaintenanceRequestStatus,
};

export default maintenanceRequestSlice.reducer;
