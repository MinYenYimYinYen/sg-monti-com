import { createSlice } from "@reduxjs/toolkit";
import { createStandardThunk } from "@/store/reduxUtil/thunkFactories";
import { isDeletionResultAction, removedKeysFor } from "@/lib/relationalDelete/deletionResultMatcher";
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

export const assessRemovePart = createStandardThunk<PartContract, "assessRemove">({
  typePrefix: "part/assessRemove",
  apiPath: API_PATH,
  opName: "assessRemove",
});

export const removePart = createStandardThunk<PartContract, "remove">({
  typePrefix: "part/remove",
  apiPath: API_PATH,
  opName: "remove",
});

export const assessMergePart = createStandardThunk<PartContract, "assessMerge">({
  typePrefix: "part/assessMerge",
  apiPath: API_PATH,
  opName: "assessMerge",
});

export const mergePart = createStandardThunk<PartContract, "merge">({
  typePrefix: "part/merge",
  apiPath: API_PATH,
  opName: "merge",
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
    // The part that went is gone and its sub-parts now sit under the survivor.
    builder.addCase(mergePart.fulfilled, (state, action) => {
      const { fromKey, intoKey, childPartKeys } = action.payload;
      state.docs = state.docs.filter((doc) => doc.partKey !== fromKey);
      const moved = new Set(childPartKeys);
      for (const doc of state.docs) {
        if (moved.has(doc.partKey)) doc.parentPartKey = intoKey;
      }
    });
    // Any delete that removes these records, including a cascade started from another module,
    // drops them here without this slice importing that module's thunks.
    builder.addMatcher(isDeletionResultAction, (state, action) => {
      const removedKeys = removedKeysFor({ result: action.payload, entity: "part" });
      if (removedKeys.size === 0) return;
      state.docs = state.docs.filter((doc) => !removedKeys.has(doc.partKey));
    });
  },
});

export const partActions = {
  ...partSlice.actions,
  assessRemovePart,
  removePart,
  assessMergePart,
  mergePart,
  getAllParts,
  savePart,
};

export default partSlice.reducer;
