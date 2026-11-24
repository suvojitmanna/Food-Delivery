import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { useDispatch, useSelector } from "react-redux";
import { addMyOrder, setTheme, updateRealtimeOrderStatus } from "./redux/userSlice";
import { updateShopStatus, updateItemAvailability } from "./redux/ownerSlice";
import { glassToast, playNotificationSound } from "./config";

import Signup from "./pages/signup";
import Signin from "./pages/signin";
import ForgotPassword from "./pages/forgotPassword";
import Home from "./pages/home";
import CreateEditShop from "./pages/createEditShop";
import AddItem from "./pages/addItem";
import EditItem from "./pages/editItem";
import ShopEarnings from "./pages/ShopEarnings";

import useGetCurrentUser from "./hooks/useGetCurrentUser";
import useGetMyShop from "./hooks/useGetMyShop";
import socket from "./socket";

const App = () => {
  const location = useLocation();
  const { userData, userLoading, shopLoading, theme } = useSelector((state) => state.user);

  useEffect(() => {
    window.scrollTo(0, 0);
    document.documentElement.scrollTo(0, 0);
    document.body.scrollTo(0, 0);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const getSystemTheme = () => {
      if (typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
        return "dark";
      }
      return "light";
    };

    const activeTheme = theme || localStorage.getItem("theme") || getSystemTheme();
    if (activeTheme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [theme]);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handleSystemThemeChange = (e) => {
      const savedTheme = localStorage.getItem("theme");
      if (!savedTheme) {
        const newTheme = e.matches ? "dark" : "light";
        dispatch(setTheme(newTheme));
      }
    };

    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener("change", handleSystemThemeChange);
      return () => mediaQuery.removeEventListener("change", handleSystemThemeChange);
    } else if (mediaQuery.addListener) {
      mediaQuery.addListener(handleSystemThemeChange);
      return () => mediaQuery.removeListener(handleSystemThemeChange);
    }
  }, [dispatch]);

  const dispatch = useDispatch();

  useEffect(() => {
    if (!userData?._id) return;

    const handleConnect = () => {
      socket.emit("identity", {
        userId: userData._id,
      });
    };

    const handleNewOrder = (data) => {
      if (data) {
        dispatch(addMyOrder(data));
        playNotificationSound();
        glassToast(`🔔 New Order received! Total: ₹${data.totalAmount || ""}`, "success");
      }
    };

    const handleOrderPaymentUpdated = (data) => {
      if (data) {
        dispatch(addMyOrder(data));
        playNotificationSound();
        glassToast(`🔔 Payment confirmed for Order #${(data._id || data.orderId)?.slice(-6) || ""}`, "success");
      }
    };

    const handleUpdateStatus = (data) => {
      dispatch(updateRealtimeOrderStatus(data));
      glassToast(`Order #${(data.orderId || data._id)?.slice(-6) || ""} status: ${data.status}`, "info");
    };

    const handleOrderCancelled = (data) => {
      dispatch(
        updateRealtimeOrderStatus({
          orderId: data.orderId || data._id,
          shopId: data.shopId,
          status: "cancelled",
          order: data.order,
        })
      );
      playNotificationSound();
      glassToast(`⚠️ Order #${(data.orderId || data._id)?.slice(-6) || ""} has been cancelled!`, "error");
    };

    const handleShopStatusUpdated = (data) => {
      const { shopId, isOpen, rushMode, name } = data || {};
      dispatch(updateShopStatus({ shopId, isOpen, rushMode }));
      if (typeof isOpen === "boolean") {
        glassToast(`Restaurant is now ${isOpen ? "ONLINE" : "OFFLINE"}`, isOpen ? "success" : "error");
      }
    };

    const handleItemAvailabilityUpdated = (data) => {
      const { itemId, isAvailable, name } = data || {};
      dispatch(updateItemAvailability({ itemId, isAvailable }));
      glassToast(`${name || "Item"} is now ${isAvailable ? "In Stock" : "Out of Stock"}`, isAvailable ? "success" : "error");
    };

    socket.on("connect", handleConnect);
    socket.on("newOrder", handleNewOrder);
    socket.on("orderPaymentUpdated", handleOrderPaymentUpdated);
    socket.on("update-status", handleUpdateStatus);
    socket.on("order-cancelled", handleOrderCancelled);
    socket.on("shop-status-updated", handleShopStatusUpdated);
    socket.on("item-availability-updated", handleItemAvailabilityUpdated);

    if (!socket.connected) {
      socket.connect();
    } else {
      handleConnect();
    }

    return () => {
      socket.off("connect", handleConnect);
      socket.off("newOrder", handleNewOrder);
      socket.off("orderPaymentUpdated", handleOrderPaymentUpdated);
      socket.off("update-status", handleUpdateStatus);
      socket.off("order-cancelled", handleOrderCancelled);
      socket.off("shop-status-updated", handleShopStatusUpdated);
      socket.off("item-availability-updated", handleItemAvailabilityUpdated);
    };
  }, [userData?._id, dispatch]);

  useGetCurrentUser();
  useGetMyShop();

  const loading = userLoading || shopLoading;

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-[black] transition-colors">
        <div className="flex space-x-2">
          <div className="h-3 w-3 animate-bounce rounded-full bg-[#E23744] [animation-delay:-0.3s]" />
          <div className="h-3 w-3 animate-bounce rounded-full bg-[#E23744]/70 [animation-delay:-0.15s]" />
          <div className="h-3 w-3 animate-bounce rounded-full bg-[#E23744]/40" />
        </div>
      </div>
    );
  }

  return (
    <>
      <Routes>
        <Route
          path="/signup"
          element={!userData ? <Signup /> : <Navigate to="/" />}
        />
        <Route
          path="/signin"
          element={!userData ? <Signin /> : <Navigate to="/" />}
        />
        <Route
          path="/forgot-password"
          element={!userData ? <ForgotPassword /> : <Navigate to="/" />}
        />
        <Route
          path="/"
          element={userData ? <Home /> : <Navigate to="/signin" />}
        />
        <Route
          path="/create-edit-shop"
          element={userData ? <CreateEditShop /> : <Navigate to="/signin" />}
        />
        <Route
          path="/add-item"
          element={userData ? <AddItem /> : <Navigate to="/signin" />}
        />
        <Route
          path="/edit-item/:itemId"
          element={userData ? <EditItem /> : <Navigate to="/signin" />}
        />
        <Route
          path="/shop-earnings"
          element={userData ? <ShopEarnings /> : <Navigate to="/signin" />}
        />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
      <Toaster />
    </>
  );
};

export default App;
