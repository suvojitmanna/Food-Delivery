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

    updateItemAvailability: (state, action) => {
      const { itemId, isAvailable } = action.payload;
      if (state.myShopData?.items) {
        const item = state.myShopData.items.find(
          (i) => (i._id || i.id)?.toString() === itemId?.toString()
        );
        if (item) {
          item.isAvailable = isAvailable;
        }
      }
      state.myShops = state.myShops.map((shop) => {
        if (shop._id?.toString() === state.myShopData?._id?.toString() && shop.items) {
          return {
            ...shop,
            items: shop.items.map((i) =>
              (i._id || i.id)?.toString() === itemId?.toString()
                ? { ...i, isAvailable }
                : i
            ),
          };
        }
        return shop;
      });
    },

    updateShopStatus: (state, action) => {
      const { shopId, isOpen, rushMode } = action.payload || {};
      if (state.myShopData && (!shopId || state.myShopData._id?.toString() === shopId?.toString())) {
        if (typeof isOpen === "boolean") state.myShopData.isOpen = isOpen;
        if (typeof rushMode === "boolean") state.myShopData.rushMode = rushMode;
      }
      state.myShops = state.myShops.map((s) =>
        !shopId || s._id?.toString() === shopId?.toString()
          ? {
              ...s,
              ...(typeof isOpen === "boolean" ? { isOpen } : {}),
              ...(typeof rushMode === "boolean" ? { rushMode } : {}),
            }
          : s
      );
    },

    updateShopVerification: (state, action) => {
      const { shopId, onboardingStatus, verificationNote, isOpen } = action.payload || {};
      if (state.myShopData && (!shopId || state.myShopData._id?.toString() === shopId?.toString())) {
        if (onboardingStatus) state.myShopData.onboardingStatus = onboardingStatus;
        if (verificationNote !== undefined) state.myShopData.verificationNote = verificationNote;
        if (typeof isOpen === "boolean") state.myShopData.isOpen = isOpen;
      }
      state.myShops = state.myShops.map((s) =>
        !shopId || s._id?.toString() === shopId?.toString()
          ? {
              ...s,
              ...(onboardingStatus ? { onboardingStatus } : {}),
              ...(verificationNote !== undefined ? { verificationNote } : {}),
              ...(typeof isOpen === "boolean" ? { isOpen } : {}),
            }
          : s
      );
    },
  },
});

export const {
  setMyShopData,
  setMyShops,
  switchActiveShop,
  setLoading,
  updateItemAvailability,
  updateShopStatus,
  updateShopVerification,
} = ownerSlice.actions;

export default ownerSlice.reducer;
