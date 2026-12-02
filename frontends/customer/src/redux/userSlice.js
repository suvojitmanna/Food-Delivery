import { createSlice } from "@reduxjs/toolkit";
import { DEFAULT_GOLD_CONFIG } from "../utils/goldMembership";

const getInitialTheme = () => {
    if (typeof window === "undefined") return "light";
    try {
        const savedTheme = localStorage.getItem("theme");
        if (savedTheme === "dark" || savedTheme === "light") {
            return savedTheme;
        }
        if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
            return "dark";
        }
    } catch (e) {}
    return "light";
};

const userSlice = createSlice({
    name: "user",

    initialState: {
        userData: null,

        userLoading: false,
        cityLoading: false,
        shopLoading: false,
        itemLoading: false,

        city: null,
        shopInMyCity: null,
        itemsInMyCity: null,
        myOrders: [],
        platformSettings: { isCodEnabled: true, goldConfig: DEFAULT_GOLD_CONFIG },
        socket: null,
        theme: getInitialTheme()
    },

    reducers: {
        toggleTheme: (state) => {
            state.theme = state.theme === "dark" ? "light" : "dark";
            if (typeof window !== "undefined") {
                localStorage.setItem("theme", state.theme);
                if (state.theme === "dark") {
                    document.documentElement.classList.add("dark");
                } else {
                    document.documentElement.classList.remove("dark");
                }
            }
        },

        setTheme: (state, action) => {
            state.theme = action.payload;
            if (typeof window !== "undefined") {
                if (state.theme === "dark") {
                    document.documentElement.classList.add("dark");
                } else {
                    document.documentElement.classList.remove("dark");
                }
            }
        },

        setUserData: (state, action) => {
            state.userData = action.payload;
        },

        setUserLocation: (state, action) => {
            if (state.userData) {
                state.userData.location = action.payload;
            }
        },
        setUserLoading: (state, action) => {
            state.userLoading = action.payload;
        },

        setCityLoading: (state, action) => {
            state.cityLoading = action.payload;
        },

        setShopLoading: (state, action) => {
            state.shopLoading = action.payload;
        },

        setItemLoading: (state, action) => {
            state.itemLoading = action.payload;
        },

        setCity: (state, action) => {
            state.city = action.payload;
        },

        setShopInMyCity: (state, action) => {
            state.shopInMyCity = action.payload;
        },

        setItemsInMyCity: (state, action) => {
            state.itemsInMyCity = action.payload;
        },
        setMyOrders: (state, action) => {
            state.myOrders = action.payload;
        },
        addMyOrder: (state, action) => {
            if (!action.payload) return;
            const newId = (action.payload._id?.toString() || action.payload._id);
            const index = state.myOrders.findIndex(
                (o) => (o._id?.toString() || o._id) === newId
            );
            if (index >= 0) {
                state.myOrders[index] = {
                    ...state.myOrders[index],
                    ...action.payload,
                    shopOrders: action.payload.shopOrders || state.myOrders[index].shopOrders,
                };
            } else {
                state.myOrders = [action.payload, ...state.myOrders];
            }
        },
        updateOrderStatus: (state, action) => {
            const { orderId, shopId, status } = action.payload;
            const order = state.myOrders.find(
                (o) => (o._id?.toString() || o._id) === (orderId?.toString() || orderId)
            );

            if (order && Array.isArray(order.shopOrders)) {
                const shopOrder = order.shopOrders.find((s) => {
                    const sShopId = (s.shop?._id || s.shop)?.toString();
                    return !shopId || sShopId === shopId?.toString();
                });
                if (shopOrder) {
                    shopOrder.status = status;
                }
            }
        },
        updateRealtimeOrderStatus: (state, action) => {
            const { orderId, shopId, status, orderStatus, assignDeliveryBoy, order: fullOrder } = action.payload || {};
            const targetOrderId = (orderId || fullOrder?._id)?.toString();
            if (!targetOrderId) return;

            const index = state.myOrders.findIndex((o) => (o._id?.toString() || o._id) === targetOrderId);
            if (index >= 0) {
                const existing = state.myOrders[index];
                const updatedShopOrders = Array.isArray(existing.shopOrders)
                    ? existing.shopOrders.map((so) => {
                        const currentShopId = (so.shop?._id || so.shop)?.toString();
                        if (!shopId || currentShopId === shopId?.toString()) {
                            return {
                                ...so,
                                status: status || so.status,
                                ...(assignDeliveryBoy ? { assignDeliveryBoy } : {}),
                            };
                        }
                        return so;
                    })
                    : existing.shopOrders;

                state.myOrders[index] = {
                    ...existing,
                    ...(fullOrder || {}),
                    orderStatus: orderStatus || (status === "cancelled" ? "cancelled" : status === "delivered" ? "delivered" : existing.orderStatus),
                    shopOrders: updatedShopOrders,
                };
            } else if (fullOrder) {
                state.myOrders = [fullOrder, ...state.myOrders];
            }
        },
        setSocket: (state, action) => {
            state.socket = action.payload;
        },
        setPlatformSettings: (state, action) => {
            if (action.payload && typeof action.payload === "object") {
                state.platformSettings = {
                    ...state.platformSettings,
                    ...action.payload,
                };
            }
        },
        updateUserGoldMembership: (state, action) => {
            if (state.userData && action.payload) {
                state.userData = {
                    ...state.userData,
                    goldMembership: {
                        ...(state.userData.goldMembership || {}),
                        ...action.payload,
                    },
                };
            }
        },
        updateShopInMyCityStatus: (state, action) => {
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
            if (Array.isArray(state.shopInMyCity)) {
                state.shopInMyCity = state.shopInMyCity.map((s) => {
                    if ((s._id || s.id)?.toString() === shopId?.toString()) {
                        return {
                            ...s,
                            ...(typeof isOpen === "boolean" ? { isOpen } : {}),
                            ...(typeof rushMode === "boolean" ? { rushMode } : {}),
                            ...(typeof isCodEnabled === "boolean" ? { isCodEnabled } : {}),
                            ...(typeof isGoldPartner === "boolean" ? { isGoldPartner } : {}),
                            ...(goldExtraDiscountPercent !== undefined ? { goldExtraDiscountPercent } : {}),
                            ...(goldExtraDiscountMaxCap !== undefined ? { goldExtraDiscountMaxCap } : {}),
                            ...(goldMinOrderValue !== undefined ? { goldMinOrderValue } : {}),
                            ...(goldDineOutDiscountPercent !== undefined ? { goldDineOutDiscountPercent } : {}),
                        };
                    }
                    return s;
                });
            }
        },
        updateItemInMyCityStock: (state, action) => {
            const updates = Array.isArray(action.payload)
                ? action.payload
                : action.payload
                    ? [action.payload]
                    : [];
            if (updates.length === 0) return;

            const updateMap = new Map();
            updates.forEach((u) => {
                const id = (u?.itemId || u?._id || u?.id)?.toString();
                if (!id) return;
                updateMap.set(id, {
                    ...(typeof u.isAvailable === "boolean" ? { isAvailable: u.isAvailable } : {}),
                    ...(u.dailyQuantity !== undefined ? { dailyQuantity: u.dailyQuantity } : {}),
                    ...(u.remainingQuantity !== undefined ? { remainingQuantity: u.remainingQuantity } : {}),
                });
            });
            if (updateMap.size === 0) return;

            if (Array.isArray(state.itemsInMyCity)) {
                state.itemsInMyCity = state.itemsInMyCity.map((item) => {
                    const id = (item._id || item.id)?.toString();
                    const patch = id ? updateMap.get(id) : null;
                    return patch ? { ...item, ...patch } : item;
                });
            }

            if (Array.isArray(state.shopInMyCity)) {
                state.shopInMyCity = state.shopInMyCity.map((shop) =>
                    Array.isArray(shop.items)
                        ? {
                            ...shop,
                            items: shop.items.map((item) => {
                                const id = (item._id || item.id)?.toString();
                                const patch = id ? updateMap.get(id) : null;
                                return patch ? { ...item, ...patch } : item;
                            }),
                        }
                        : shop
                );
            }
        },
    },
});

export const {
    setUserData,

    setUserLoading,
    setCityLoading,
    setShopLoading,
    setItemLoading,

    setCity,
    setShopInMyCity,
    setItemsInMyCity,
    setMyOrders,
    addMyOrder,
    updateOrderStatus,
    setSocket,
    setPlatformSettings,
    updateUserGoldMembership,
    updateRealtimeOrderStatus,
    setUserLocation,
    toggleTheme,
    setTheme,
    updateShopInMyCityStatus,
    updateItemInMyCityStock,
} = userSlice.actions;

export default userSlice.reducer;