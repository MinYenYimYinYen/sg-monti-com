import { createSlice } from "@reduxjs/toolkit";
import { createStandardThunk } from "@/store/reduxUtil/thunkFactories";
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
  },
});

export const equipmentActions = {
  ...equipmentSlice.actions,
  getAllEquipment,
  saveEquipment,
};

export default equipmentSlice.reducer;
