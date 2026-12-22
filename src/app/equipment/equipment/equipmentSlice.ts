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

export const mergeEquipment = createStandardThunk<EquipmentContract, "merge">({
  typePrefix: "equipment/merge",
  apiPath: API_PATH,
  opName: "merge",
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
    // The piece that went is gone and whatever it carried is now carried by the survivor.
    builder.addCase(mergeEquipment.fulfilled, (state, action) => {
      const { fromKey, intoKey, childEquipmentKeys } = action.payload;
      state.docs = state.docs.filter((doc) => doc.equipmentKey !== fromKey);
      const moved = new Set(childEquipmentKeys);
      for (const doc of state.docs) {
        if (moved.has(doc.equipmentKey)) doc.parentEquipmentKey = intoKey;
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
  mergeEquipment,
  getAllEquipment,
  saveEquipment,
};

export default equipmentSlice.reducer;
