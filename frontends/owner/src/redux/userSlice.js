import { createSlice } from "@reduxjs/toolkit";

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
    } catch {
        return "light";
    }
    return "light";
};

const userSlice = createSlice({
    name: "user",

    initialState: {
        userData: null,
        userLoading: false,
        city: null,
        myOrders: [],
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

        setUserLoading: (state, action) => {
            state.userLoading = action.payload;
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
    },
});

export const {
    setUserData,
    setUserLoading,
    setMyOrders,
    addMyOrder,
    updateRealtimeOrderStatus,
    toggleTheme,
    setTheme,
} = userSlice.actions;

export default userSlice.reducer;