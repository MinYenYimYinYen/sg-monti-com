import { createSlice } from "@reduxjs/toolkit";
import { createStandardThunk } from "@/store/reduxUtil/thunkFactories";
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
  },
});

export const equipmentClassActions = {
  ...equipmentClassSlice.actions,
  getAllEquipmentClasses,
  saveEquipmentClass,
};

export default equipmentClassSlice.reducer;
