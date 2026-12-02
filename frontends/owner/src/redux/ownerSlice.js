import { createSlice } from "@reduxjs/toolkit";

const ownerSlice = createSlice({
  name: "owner",

  initialState: {
    myShopData: null,
    myShops: [],
    platformSettings: { isCodEnabled: true },
    loading: true,
  },

  reducers: {
    setMyShopData: (state, action) => {
      state.myShopData = action.payload;
      const incomingId = action.payload?._id?.toString();
      if (
        incomingId &&
        Array.isArray(state.myShops) &&
        state.myShops.length > 0
      ) {
        state.myShops = state.myShops.map((s) =>
          s._id?.toString() === incomingId ? { ...s, ...action.payload } : s,
        );
      }
    },

    setMyShops: (state, action) => {
      state.myShops = Array.isArray(action.payload) ? action.payload : [];
    },

    switchActiveShop: (state, action) => {
      const targetId = action.payload;
      const found = state.myShops.find(
        (s) => s._id?.toString() === targetId?.toString(),
      );
      if (found) {
        state.myShopData = found;
      }
    },

    setLoading: (state, action) => {
      state.loading = action.payload;
    },

    updateItemAvailability: (state, action) => {
      const { itemId, isAvailable, dailyQuantity, remainingQuantity } =
        action.payload;
      const applyUpdate = (item) => {
        if (typeof isAvailable === "boolean") item.isAvailable = isAvailable;
        if (dailyQuantity !== undefined) item.dailyQuantity = dailyQuantity;
        if (remainingQuantity !== undefined)
          item.remainingQuantity = remainingQuantity;
      };
      if (state.myShopData?.items) {
        const item = state.myShopData.items.find(
          (i) => (i._id || i.id)?.toString() === itemId?.toString(),
        );
        if (item) {
          applyUpdate(item);
        }
      }
      state.myShops = state.myShops.map((shop) => {
        if (shop.items) {
          return {
            ...shop,
            items: shop.items.map((i) =>
              (i._id || i.id)?.toString() === itemId?.toString()
                ? {
                    ...i,
                    ...(typeof isAvailable === "boolean"
                      ? { isAvailable }
                      : {}),
                    ...(dailyQuantity !== undefined ? { dailyQuantity } : {}),
                    ...(remainingQuantity !== undefined
                      ? { remainingQuantity }
                      : {}),
                  }
                : i,
            ),
          };
        }
        return shop;
      });
    },

    updateItemStock: (state, action) => {
      const { itemId, isAvailable, dailyQuantity, remainingQuantity } =
        action.payload || {};
      if (!itemId) return;
      const patch = {
        ...(typeof isAvailable === "boolean" ? { isAvailable } : {}),
        ...(dailyQuantity !== undefined ? { dailyQuantity } : {}),
        ...(remainingQuantity !== undefined ? { remainingQuantity } : {}),
      };
      if (state.myShopData?.items) {
        state.myShopData.items = state.myShopData.items.map((i) =>
          (i._id || i.id)?.toString() === itemId?.toString()
            ? { ...i, ...patch }
            : i,
        );
      }
      state.myShops = state.myShops.map((shop) =>
        shop.items
          ? {
              ...shop,
              items: shop.items.map((i) =>
                (i._id || i.id)?.toString() === itemId?.toString()
                  ? { ...i, ...patch }
                  : i,
              ),
            }
          : shop,
      );
    },

    setPlatformSettings: (state, action) => {
      if (action.payload && typeof action.payload === "object") {
        state.platformSettings = {
          ...state.platformSettings,
          ...action.payload,
        };
      }
    },

    updateShopStatus: (state, action) => {
      const {
        shopId,
        isOpen,
        rushMode,
        isCodEnabled,
        isGoldPartner,
        goldExtraDiscountPercent,
        goldExtraDiscountMaxCap,
        goldMinOrderValue,
        goldDineOutDiscountPercent,
      } = action.payload || {};
      const patch = {
        ...(typeof isOpen === "boolean" ? { isOpen } : {}),
        ...(typeof rushMode === "boolean" ? { rushMode } : {}),
        ...(typeof isCodEnabled === "boolean" ? { isCodEnabled } : {}),
        ...(typeof isGoldPartner === "boolean" ? { isGoldPartner } : {}),
        ...(goldExtraDiscountPercent !== undefined
          ? { goldExtraDiscountPercent }
          : {}),
        ...(goldExtraDiscountMaxCap !== undefined
          ? { goldExtraDiscountMaxCap }
          : {}),
        ...(goldMinOrderValue !== undefined ? { goldMinOrderValue } : {}),
        ...(goldDineOutDiscountPercent !== undefined
          ? { goldDineOutDiscountPercent }
          : {}),
      };
      if (Object.keys(patch).length === 0) return;

      if (
        state.myShopData &&
        (!shopId || state.myShopData._id?.toString() === shopId?.toString())
      ) {
        state.myShopData = { ...state.myShopData, ...patch };
      }
      state.myShops = state.myShops.map((s) =>
        !shopId || s._id?.toString() === shopId?.toString()
          ? { ...s, ...patch }
          : s,
      );
    },

    updateShopVerification: (state, action) => {
      const { shopId, onboardingStatus, verificationNote, isOpen } =
        action.payload || {};
      if (
        state.myShopData &&
        (!shopId || state.myShopData._id?.toString() === shopId?.toString())
      ) {
        if (onboardingStatus)
          state.myShopData.onboardingStatus = onboardingStatus;
        if (verificationNote !== undefined)
          state.myShopData.verificationNote = verificationNote;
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
          : s,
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
  updateItemStock,
  updateShopStatus,
  updateShopVerification,
  setPlatformSettings,
} = ownerSlice.actions;

export default ownerSlice.reducer;
