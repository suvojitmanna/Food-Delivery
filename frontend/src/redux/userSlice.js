import { createSlice } from "@reduxjs/toolkit";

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
        socket: null,
        theme: typeof window !== "undefined" ? localStorage.getItem("theme") || "light" : "light"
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
                localStorage.setItem("theme", state.theme);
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
            const exists = state.myOrders.some(
                (o) => (o._id?.toString() || o._id) === (action.payload?._id?.toString() || action.payload?._id)
            );
            if (!exists && action.payload) {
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
            const { orderId, shopId, status, orderStatus, assignDeliveryBoy } = action.payload;
            const order = state.myOrders.find((o) => o._id?.toString() === orderId?.toString());
            if (order) {
                if (orderStatus) {
                    order.orderStatus = orderStatus;
                } else if (status === "cancelled") {
                    order.orderStatus = "cancelled";
                } else if (status === "delivered") {
                    order.orderStatus = "delivered";
                }

                if (order.shopOrders && Array.isArray(order.shopOrders)) {
                    order.shopOrders.forEach((so) => {
                        const currentShopId = (so.shop?._id || so.shop)?.toString();
                        if (!shopId || currentShopId === shopId?.toString()) {
                            so.status = status;
                            if (assignDeliveryBoy) {
                                so.assignDeliveryBoy = assignDeliveryBoy;
                            }
                        }
                    });
                }
            }
        },
        setSocket: (state, action) => {
            state.socket = action.payload;
        },
        updateShopInMyCityStatus: (state, action) => {
            const { shopId, isOpen, rushMode } = action.payload || {};
            if (Array.isArray(state.shopInMyCity)) {
                state.shopInMyCity = state.shopInMyCity.map((s) => {
                    if ((s._id || s.id)?.toString() === shopId?.toString()) {
                        return {
                            ...s,
                            ...(typeof isOpen === "boolean" ? { isOpen } : {}),
                            ...(typeof rushMode === "boolean" ? { rushMode } : {}),
                        };
                    }
                    return s;
                });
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
    updateRealtimeOrderStatus,
    setUserLocation,
    toggleTheme,
    setTheme,
    updateShopInMyCityStatus,
} = userSlice.actions;

export default userSlice.reducer;