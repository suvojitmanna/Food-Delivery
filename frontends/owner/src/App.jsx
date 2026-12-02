import { useEffect, useRef } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { useDispatch, useSelector } from "react-redux";
import { addMyOrder, setTheme, updateRealtimeOrderStatus } from "./redux/userSlice";
import { updateShopStatus, updateItemAvailability, updateItemStock, updateShopVerification, setPlatformSettings } from "./redux/ownerSlice";
import { glassToast, playNotificationSound } from "./config";

import Signup from "./pages/signup";
import Signin from "./pages/signin";
import ForgotPassword from "./pages/forgotPassword";
import AuthError from "./pages/AuthError";
import SelectedRole from "./pages/selectedRole";
import Home from "./pages/home";
import CreateEditShop from "./pages/createEditShop";
import AddItem from "./pages/addItem";
import EditItem from "./pages/editItem";
import ShopEarnings from "./pages/ShopEarnings";
import MyOrdersPage from "./pages/myOrders";
import OrderDetails from "./components/OrderDetails";
import OwnerLayout from "./components/OwnerLayout";

import useGetCurrentUser from "./hooks/useGetCurrentUser";
import useGetMyShop from "./hooks/useGetMyShop";
import useGetMyOrders from "./hooks/useGetMyOrders";
import socket from "./socket";

const App = () => {
  const location = useLocation();
  const { userData, userLoading, theme } = useSelector((state) => state.user);
  const { myShopData, myShops, platformSettings } = useSelector((state) => state.owner);
  const ownerStateRef = useRef({ myShopData, myShops, platformSettings });

  useEffect(() => {
    ownerStateRef.current = { myShopData, myShops, platformSettings };
  }, [myShopData, myShops, platformSettings]);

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

  const dispatch = useDispatch();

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

  useEffect(() => {
    if (!userData?._id) {
      if (socket.connected) socket.disconnect();
      return;
    }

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
        name,
      } = data || {};
      const stateSnap = ownerStateRef.current;
      const allOwnerShops = [
        ...(Array.isArray(stateSnap.myShops) ? stateSnap.myShops : []),
        ...(stateSnap.myShopData ? [stateSnap.myShopData] : []),
      ];
      const existingShop = allOwnerShops.find(
        (s) => s?._id?.toString() === shopId?.toString()
      );
      if (!existingShop) return;

      const patch = {
        shopId,
        ...(typeof isOpen === "boolean" ? { isOpen } : {}),
        ...(typeof rushMode === "boolean" ? { rushMode } : {}),
        ...(typeof isCodEnabled === "boolean" ? { isCodEnabled } : {}),
        ...(typeof isGoldPartner === "boolean" ? { isGoldPartner } : {}),
        ...(goldExtraDiscountPercent !== undefined ? { goldExtraDiscountPercent } : {}),
        ...(goldExtraDiscountMaxCap !== undefined ? { goldExtraDiscountMaxCap } : {}),
        ...(goldMinOrderValue !== undefined ? { goldMinOrderValue } : {}),
        ...(goldDineOutDiscountPercent !== undefined ? { goldDineOutDiscountPercent } : {}),
      };
      dispatch(updateShopStatus(patch));

      const openChanged = typeof isOpen === "boolean" && existingShop.isOpen !== isOpen;
      const codChanged =
        typeof isCodEnabled === "boolean" &&
        (existingShop.isCodEnabled !== false) !== isCodEnabled;
      const goldChanged =
        (typeof isGoldPartner === "boolean" &&
          (existingShop.isGoldPartner !== false) !== isGoldPartner) ||
        (goldExtraDiscountPercent !== undefined &&
          Number(existingShop.goldExtraDiscountPercent ?? 10) !== Number(goldExtraDiscountPercent)) ||
        (goldExtraDiscountMaxCap !== undefined &&
          Number(existingShop.goldExtraDiscountMaxCap ?? 100) !== Number(goldExtraDiscountMaxCap)) ||
        (goldMinOrderValue !== undefined &&
          Number(existingShop.goldMinOrderValue ?? 199) !== Number(goldMinOrderValue)) ||
        (goldDineOutDiscountPercent !== undefined &&
          Number(existingShop.goldDineOutDiscountPercent ?? 25) !== Number(goldDineOutDiscountPercent));

      if (openChanged) {
        glassToast(
          `${name || existingShop.name || "Shop"} is now ${isOpen ? "OPEN" : "CLOSED"}`,
          isOpen ? "success" : "error"
        );
      } else if (codChanged) {
        glassToast(
          `Cash on Delivery for ${name || existingShop.name || "outlet"} is now ${isCodEnabled ? "ON" : "OFF"}`,
          isCodEnabled ? "success" : "error"
        );
      } else if (goldChanged) {
        glassToast(
          typeof isGoldPartner === "boolean" && !isGoldPartner
            ? `👑 Vingo Gold Partner paused for ${name || existingShop.name || "outlet"}`
            : `👑 Vingo Gold Partner settings updated for ${name || existingShop.name || "outlet"}`,
          typeof isGoldPartner === "boolean" && !isGoldPartner ? "info" : "success"
        );
      }
    };

    const handlePlatformSettingsUpdated = (data) => {
      if (data) {
        const prevCod = ownerStateRef.current.platformSettings?.isCodEnabled !== false;
        dispatch(setPlatformSettings(data));

        const codExplicitlyUpdated =
          data.codUpdated === true ||
          data.updatedSection === "isCodEnabled" ||
          data.updatedSection === "all" ||
          (!data.goldConfigUpdated &&
            data.updatedSection !== "goldConfig" &&
            typeof data.isCodEnabled === "boolean" &&
            data.isCodEnabled !== prevCod);

        if (codExplicitlyUpdated && typeof data.isCodEnabled === "boolean" && data.isCodEnabled !== prevCod) {
          glassToast(
            data.isCodEnabled
              ? "💵 Vingo Admin enabled Cash on Delivery platform-wide"
              : "💳 Vingo Admin paused Cash on Delivery platform-wide (Online Payment Only)",
            data.isCodEnabled ? "success" : "error"
          );
        }

        if (data.goldConfigUpdated || data.updatedSection === "goldConfig" || data.updatedSection === "all") {
          glassToast("👑 Vingo Admin updated Vingo Gold program settings", "info");
        }
      }
    };

    const handleShopVerificationUpdated = (data) => {
      const { shopId, onboardingStatus, verificationNote, isOpen, name } = data || {};
      dispatch(updateShopVerification({ shopId, onboardingStatus, verificationNote, isOpen }));
      if (onboardingStatus === "verified") {
        glassToast(`${name || "Your restaurant"} has been VERIFIED by Vingo Admin and is now LIVE!`, "success");
      } else if (onboardingStatus === "rejected") {
        glassToast(`${name || "Your restaurant"} verification was rejected. Check notes on dashboard.`, "error");
      } else if (onboardingStatus === "under_review") {
        glassToast(`${name || "Your restaurant"} is under Admin verification review.`, "error");
      }
    };

    const handleItemAvailabilityUpdated = (data) => {
      const { itemId, isAvailable, dailyQuantity, remainingQuantity, name } = data || {};
      dispatch(
        updateItemAvailability({
          itemId,
          isAvailable,
          dailyQuantity,
          remainingQuantity,
        })
      );
      glassToast(
        `${name || "Item"} is now ${isAvailable ? "In Stock" : "Out of Stock"}`,
        isAvailable ? "success" : "error"
      );
    };

    const handleItemStockUpdated = (data) => {
      const { itemId, isAvailable, dailyQuantity, remainingQuantity } = data || {};
      dispatch(
        updateItemStock({
          itemId,
          isAvailable,
          dailyQuantity,
          remainingQuantity,
        })
      );
    };

    socket.on("connect", handleConnect);
    socket.on("newOrder", handleNewOrder);
    socket.on("orderPaymentUpdated", handleOrderPaymentUpdated);
    socket.on("update-status", handleUpdateStatus);
    socket.on("order-cancelled", handleOrderCancelled);
    socket.on("shop-status-updated", handleShopStatusUpdated);
    socket.on("platform-settings-updated", handlePlatformSettingsUpdated);
    socket.on("shop-verification-updated", handleShopVerificationUpdated);
    socket.on("item-availability-updated", handleItemAvailabilityUpdated);
    socket.on("item-stock-updated", handleItemStockUpdated);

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
      socket.off("platform-settings-updated", handlePlatformSettingsUpdated);
      socket.off("shop-verification-updated", handleShopVerificationUpdated);
      socket.off("item-availability-updated", handleItemAvailabilityUpdated);
      socket.off("item-stock-updated", handleItemStockUpdated);
    };
  }, [userData?._id, userData?.role, dispatch]);

  useGetCurrentUser();
  useGetMyShop();
  useGetMyOrders();

  const loading = userLoading;
  const needsMobileCompletion = Boolean(userData && !userData.mobile);

  const renderProtected = (element) => {
    if (!userData) return <Navigate to="/signin" />;
    if (needsMobileCompletion) return <Navigate to="/select-role" />;
    return <OwnerLayout>{element}</OwnerLayout>;
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] dark:bg-zinc-950 transition-colors">
        <div className="flex flex-col items-center gap-4">
          <div className="flex space-x-2">
            <div className="h-3 w-3 animate-bounce rounded-full bg-[#ff4d2d] [animation-delay:-0.3s]" />
            <div className="h-3 w-3 animate-bounce rounded-full bg-[#ff4d2d]/70 [animation-delay:-0.15s]" />
            <div className="h-3 w-3 animate-bounce rounded-full bg-[#ff4d2d]/40" />
          </div>
          <p className="text-xs font-bold uppercase tracking-widest text-slate-400 dark:text-zinc-500">
            Loading Partner Studio...
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      <Routes>
        <Route
          path="/signup"
          element={!userData ? <Signup /> : <Navigate to={needsMobileCompletion ? "/select-role" : "/"} />}
        />
        <Route
          path="/signin"
          element={!userData ? <Signin /> : <Navigate to={needsMobileCompletion ? "/select-role" : "/"} />}
        />
        <Route
          path="/forgot-password"
          element={!userData ? <ForgotPassword /> : <Navigate to={needsMobileCompletion ? "/select-role" : "/"} />}
        />
        <Route path="/auth-error" element={<AuthError />} />
        <Route
          path="/select-role"
          element={
            userData ? (
              needsMobileCompletion ? (
                <SelectedRole />
              ) : (
                <Navigate to="/" />
              )
            ) : (
              <Navigate to="/signin" />
            )
          }
        />
        <Route
          path="/complete-profile"
          element={
            userData ? (
              needsMobileCompletion ? (
                <SelectedRole />
              ) : (
                <Navigate to="/" />
              )
            ) : (
              <Navigate to="/signin" />
            )
          }
        />
        <Route
          path="/"
          element={renderProtected(<Home />)}
        />
        <Route
          path="/create-edit-shop"
          element={renderProtected(<CreateEditShop />)}
        />
        <Route
          path="/add-item"
          element={renderProtected(<AddItem />)}
        />
        <Route
          path="/edit-item/:itemId"
          element={renderProtected(<EditItem />)}
        />
        <Route
          path="/shop-earnings"
          element={renderProtected(<ShopEarnings />)}
        />
        <Route
          path="/my-order"
          element={renderProtected(<MyOrdersPage />)}
        />
        <Route
          path="/my-orders"
          element={renderProtected(<MyOrdersPage />)}
        />
        <Route
          path="/track-order/:orderId"
          element={renderProtected(<OrderDetails />)}
        />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
      <Toaster />
    </>
  );
};

export default App;
