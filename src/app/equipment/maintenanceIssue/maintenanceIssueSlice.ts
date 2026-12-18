import { createSlice } from "@reduxjs/toolkit";
import { createStandardThunk } from "@/store/reduxUtil/thunkFactories";
import { isDeletionResultAction, removedKeysFor } from "@/lib/relationalDelete/deletionResultMatcher";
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

export const setMaintenanceIssueClosed = createStandardThunk<MaintenanceIssueContract, "setClosed">({
  typePrefix: "maintenanceIssue/setClosed",
  apiPath: API_PATH,
  opName: "setClosed",
});

function upsertDoc(state: MaintenanceIssueState, saved: MaintenanceIssueDoc) {
  const index = state.docs.findIndex((doc) => doc.issueId === saved.issueId);
  if (index >= 0) {
    state.docs[index] = saved;
  } else {
    state.docs.push(saved);
  }
}

export const assessRemoveMaintenanceIssue = createStandardThunk<MaintenanceIssueContract, "assessRemove">({
  typePrefix: "maintenanceIssue/assessRemove",
  apiPath: API_PATH,
  opName: "assessRemove",
});

export const removeMaintenanceIssue = createStandardThunk<MaintenanceIssueContract, "remove">({
  typePrefix: "maintenanceIssue/remove",
  apiPath: API_PATH,
  opName: "remove",
});

const maintenanceIssueSlice = createSlice({
  name: "maintenanceIssue",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder.addCase(getAllMaintenanceIssues.fulfilled, (state, action) => {
      state.docs = action.payload;
    });
    builder.addCase(saveMaintenanceIssue.fulfilled, (state, action) => upsertDoc(state, action.payload));
    builder.addCase(setMaintenanceIssueClosed.fulfilled, (state, action) => upsertDoc(state, action.payload));
    // Any delete that removes these records, including a cascade started from another module,
    // drops them here without this slice importing that module's thunks.
    builder.addMatcher(isDeletionResultAction, (state, action) => {
      const removedKeys = removedKeysFor({ result: action.payload, entity: "maintenanceIssue" });
      if (removedKeys.size === 0) return;
      state.docs = state.docs.filter((doc) => !removedKeys.has(doc.issueId));
    });
  },
});

export const maintenanceIssueActions = {
  ...maintenanceIssueSlice.actions,
  assessRemoveMaintenanceIssue,
  removeMaintenanceIssue,
  getAllMaintenanceIssues,
  saveMaintenanceIssue,
  setMaintenanceIssueClosed,
};

export default maintenanceIssueSlice.reducer;
