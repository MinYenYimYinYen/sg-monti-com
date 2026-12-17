import { createSlice } from "@reduxjs/toolkit";
import { createStandardThunk } from "@/store/reduxUtil/thunkFactories";
import type { MaintenanceIssueContract } from "@/app/equipment/maintenanceIssue/api/MaintenanceIssueContract";
import type { MaintenanceIssueDoc } from "@/app/equipment/maintenanceIssue/MaintenanceIssueTypes";

type MaintenanceIssueState = {
  docs: MaintenanceIssueDoc[];
};

const initialState: MaintenanceIssueState = {
  docs: [],
};

const API_PATH = "/equipment/maintenanceIssue/api";

export const getAllMaintenanceIssues = createStandardThunk<MaintenanceIssueContract, "getAll">({
  typePrefix: "maintenanceIssue/getAll",
  apiPath: API_PATH,
  opName: "getAll",
});

export const saveMaintenanceIssue = createStandardThunk<MaintenanceIssueContract, "save">({
  typePrefix: "maintenanceIssue/save",
  apiPath: API_PATH,
  opName: "save",
});

const maintenanceIssueSlice = createSlice({
  name: "maintenanceIssue",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder.addCase(getAllMaintenanceIssues.fulfilled, (state, action) => {
      state.docs = action.payload;
    });
    builder.addCase(saveMaintenanceIssue.fulfilled, (state, action) => {
      const saved = action.payload;
      const index = state.docs.findIndex((doc) => doc.issueId === saved.issueId);
      if (index >= 0) {
        state.docs[index] = saved;
      } else {
        state.docs.push(saved);
      }
    });
  },
});

export const maintenanceIssueActions = {
  ...maintenanceIssueSlice.actions,
  getAllMaintenanceIssues,
  saveMaintenanceIssue,
};

export default maintenanceIssueSlice.reducer;
