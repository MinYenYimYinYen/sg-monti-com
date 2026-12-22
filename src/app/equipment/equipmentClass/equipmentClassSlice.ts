import { createSlice } from "@reduxjs/toolkit";
import { createStandardThunk } from "@/store/reduxUtil/thunkFactories";
import { isDeletionResultAction, removedKeysFor } from "@/lib/relationalDelete/deletionResultMatcher";
import type { EquipmentClassContract } from "@/app/equipment/equipmentClass/api/EquipmentClassContract";
import type { EquipmentClassDoc } from "@/app/equipment/equipmentClass/EquipmentClassTypes";

type EquipmentClassState = {
  docs: EquipmentClassDoc[];
};

const initialState: EquipmentClassState = {
  docs: [],
};

const API_PATH = "/equipment/equipmentClass/api";

export const getAllEquipmentClasses = createStandardThunk<EquipmentClassContract, "getAll">({
  typePrefix: "equipmentClass/getAll",
  apiPath: API_PATH,
  opName: "getAll",
});

export const saveEquipmentClass = createStandardThunk<EquipmentClassContract, "save">({
  typePrefix: "equipmentClass/save",
  apiPath: API_PATH,
  opName: "save",
});

export const assessRemoveEquipmentClass = createStandardThunk<EquipmentClassContract, "assessRemove">({
  typePrefix: "equipmentClass/assessRemove",
  apiPath: API_PATH,
  opName: "assessRemove",
});

export const removeEquipmentClass = createStandardThunk<EquipmentClassContract, "remove">({
  typePrefix: "equipmentClass/remove",
  apiPath: API_PATH,
  opName: "remove",
});

export const mergeEquipmentClass = createStandardThunk<EquipmentClassContract, "merge">({
  typePrefix: "equipmentClass/merge",
  apiPath: API_PATH,
  opName: "merge",
});

const equipmentClassSlice = createSlice({
  name: "equipmentClass",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder.addCase(getAllEquipmentClasses.fulfilled, (state, action) => {
      state.docs = action.payload;
    });
    builder.addCase(saveEquipmentClass.fulfilled, (state, action) => {
      const saved = action.payload;
      const index = state.docs.findIndex((doc) => doc.classKey === saved.classKey);
      if (index >= 0) {
        state.docs[index] = saved;
      } else {
        state.docs.push(saved);
      }
    });
    // The class that went is gone. Its equipment, parts and issues now name the survivor; the caller
    // reloads those lists.
    builder.addCase(mergeEquipmentClass.fulfilled, (state, action) => {
      state.docs = state.docs.filter((doc) => doc.classKey !== action.payload.fromKey);
    });
    // Any delete that removes these records, including a cascade started from another module,
    // drops them here without this slice importing that module's thunks.
    builder.addMatcher(isDeletionResultAction, (state, action) => {
      const removedKeys = removedKeysFor({ result: action.payload, entity: "equipmentClass" });
      if (removedKeys.size === 0) return;
      state.docs = state.docs.filter((doc) => !removedKeys.has(doc.classKey));
    });
  },
});

export const equipmentClassActions = {
  ...equipmentClassSlice.actions,
  assessRemoveEquipmentClass,
  removeEquipmentClass,
  mergeEquipmentClass,
  getAllEquipmentClasses,
  saveEquipmentClass,
};

export default equipmentClassSlice.reducer;
