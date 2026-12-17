import { createSlice } from "@reduxjs/toolkit";
import { createStandardThunk } from "@/store/reduxUtil/thunkFactories";
import type { PartContract } from "@/app/equipment/part/api/PartContract";
import type { PartDoc } from "@/app/equipment/part/PartTypes";

type PartState = {
  docs: PartDoc[];
};

const initialState: PartState = {
  docs: [],
};

const API_PATH = "/equipment/part/api";

export const getAllParts = createStandardThunk<PartContract, "getAll">({
  typePrefix: "part/getAll",
  apiPath: API_PATH,
  opName: "getAll",
});

export const savePart = createStandardThunk<PartContract, "save">({
  typePrefix: "part/save",
  apiPath: API_PATH,
  opName: "save",
});

const partSlice = createSlice({
  name: "part",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder.addCase(getAllParts.fulfilled, (state, action) => {
      state.docs = action.payload;
    });
    builder.addCase(savePart.fulfilled, (state, action) => {
      const saved = action.payload;
      const index = state.docs.findIndex((doc) => doc.partKey === saved.partKey);
      if (index >= 0) {
        state.docs[index] = saved;
      } else {
        state.docs.push(saved);
      }
    });
  },
});

export const partActions = {
  ...partSlice.actions,
  getAllParts,
  savePart,
};

export default partSlice.reducer;
