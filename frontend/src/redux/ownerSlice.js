import { createSlice } from "@reduxjs/toolkit";

const ownerSlice = createSlice({
  name: "owner",

  initialState: {
    myShopData: null,
    myShops: [],
    loading: true,
  },

  reducers: {
    setMyShopData: (state, action) => {
      state.myShopData = action.payload;
    },

    setMyShops: (state, action) => {
      state.myShops = Array.isArray(action.payload) ? action.payload : [];
    },

    switchActiveShop: (state, action) => {
      const targetId = action.payload;
      const found = state.myShops.find(
        (s) => s._id?.toString() === targetId?.toString()
      );
      if (found) {
        state.myShopData = found;
      }
    },

    setLoading: (state, action) => {
      state.loading = action.payload;
    },
  },
});

export const {
  setMyShopData,
  setMyShops,
  switchActiveShop,
  setLoading,
} = ownerSlice.actions;

export default ownerSlice.reducer;
