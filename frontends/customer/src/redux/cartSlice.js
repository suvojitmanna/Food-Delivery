import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  carts: {},
};

const cartSlice = createSlice({
  name: "cart",
  initialState,
  reducers: {
    addToCart: (state, action) => {
      const payload = action.payload;

      const item = payload.item || payload;
      const shop = payload.shop || item.shop;

      if (!shop) {
        console.error("addToCart: shop is missing", payload);
        return;
      }

      const shopId = typeof shop === "object" ? shop._id : shop;

      if (!state.carts[shopId]) {
        state.carts[shopId] = {
          shop,
          items: {},
        };
      } else if (!state.carts[shopId].shop?.name && shop) {
        state.carts[shopId].shop = shop;
      }

      const shopCart = state.carts[shopId];

      if (shopCart.items[item._id]) {
        shopCart.items[item._id] = {
          ...shopCart.items[item._id],
          ...item,
          quantity: shopCart.items[item._id].quantity + 1,
        };
      } else {
        shopCart.items[item._id] = {
          ...item,
          quantity: item.quantity || 1,
        };
      }
    },

    removeFromCart: (state, action) => {
      const { shopId, itemId } = action.payload;

      if (!state.carts[shopId]) return;

      const shopCart = state.carts[shopId];

      if (!shopCart.items[itemId]) return;

      if (shopCart.items[itemId].quantity > 1) {
        shopCart.items[itemId].quantity -= 1;
      } else {
        delete shopCart.items[itemId];
      }

      if (Object.keys(shopCart.items).length === 0) {
        delete state.carts[shopId];
      }
    },

    setShopSchedule: (state, action) => {
      const { shopId, schedule } = action.payload || {};
      if (!shopId) return;

      if (!state.carts[shopId]) {
        state.carts[shopId] = {
          shop: { _id: shopId },
          items: {},
        };
      }
      state.carts[shopId].schedule = schedule;
      state.carts[shopId].deliveryMode = schedule ? "schedule" : "now";
    },

    clearShopSchedule: (state, action) => {
      const shopId = action.payload;
      if (state.carts[shopId]) {
        delete state.carts[shopId].schedule;
        state.carts[shopId].deliveryMode = "now";
      }
    },

    clearShopCart: (state, action) => {
      delete state.carts[action.payload];
    },

    clearAllCart: (state) => {
      state.carts = {};
    },

    updateCartShopStatus: (state, action) => {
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
      if (!shopId) return;
      const sid = shopId.toString();
      const existingCart = state.carts[sid];
      if (existingCart?.shop && typeof existingCart.shop === "object") {
        existingCart.shop = {
          ...existingCart.shop,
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
      }
    },
  },
});

export const {
  addToCart,
  removeFromCart,
  setShopSchedule,
  clearShopSchedule,
  clearShopCart,
  clearAllCart,
  updateCartShopStatus,
} = cartSlice.actions;

export default cartSlice.reducer;
