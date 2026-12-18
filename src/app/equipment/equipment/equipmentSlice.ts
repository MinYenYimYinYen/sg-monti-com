import { createSlice } from "@reduxjs/toolkit";
import { createStandardThunk } from "@/store/reduxUtil/thunkFactories";
import { isDeletionResultAction, removedKeysFor } from "@/lib/relationalDelete/deletionResultMatcher";
import type { EquipmentContract } from "@/app/equipment/equipment/api/EquipmentContract";
import type { EquipmentDoc } from "@/app/equipment/equipment/EquipmentTypes";

type EquipmentState = {
  docs: EquipmentDoc[];
};

const initialState: EquipmentState = {
  docs: [],
};

const API_PATH = "/equipment/equipment/api";

export const getAllEquipment = createStandardThunk<EquipmentContract, "getAll">({
  typePrefix: "equipment/getAll",
  apiPath: API_PATH,
  opName: "getAll",
});

export const saveEquipment = createStandardThunk<EquipmentContract, "save">({
  typePrefix: "equipment/save",
  apiPath: API_PATH,
  opName: "save",
});

export const assessRemoveEquipment = createStandardThunk<EquipmentContract, "assessRemove">({
  typePrefix: "equipment/assessRemove",
  apiPath: API_PATH,
  opName: "assessRemove",
});

export const removeEquipment = createStandardThunk<EquipmentContract, "remove">({
  typePrefix: "equipment/remove",
  apiPath: API_PATH,
  opName: "remove",
});

const equipmentSlice = createSlice({
  name: "equipment",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder.addCase(getAllEquipment.fulfilled, (state, action) => {
      state.docs = action.payload;
    });
    builder.addCase(saveEquipment.fulfilled, (state, action) => {
      const saved = action.payload;
      const index = state.docs.findIndex((doc) => doc.equipmentKey === saved.equipmentKey);
      if (index >= 0) {
        state.docs[index] = saved;
      } else {
        state.docs.push(saved);
      }
    });
    // Any delete that removes these records, including a cascade started from another module,
    // drops them here without this slice importing that module's thunks.
    builder.addMatcher(isDeletionResultAction, (state, action) => {
      const removedKeys = removedKeysFor({ result: action.payload, entity: "equipment" });
      if (removedKeys.size === 0) return;
      state.docs = state.docs.filter((doc) => !removedKeys.has(doc.equipmentKey));
    });
  },
});

export const equipmentActions = {
  ...equipmentSlice.actions,
  assessRemoveEquipment,
  removeEquipment,
  getAllEquipment,
  saveEquipment,
};

export default equipmentSlice.reducer;
