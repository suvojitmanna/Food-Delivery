import { useState, useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { useDispatch, useSelector } from "react-redux";
import { addMyOrder, setTheme, setPlatformSettings, updateUserGoldMembership, updateRealtimeOrderStatus, updateShopInMyCityStatus, updateItemInMyCityStock } from "./redux/userSlice";
import { updateShopStatus, updateItemAvailability } from "./redux/ownerSlice";
import { glassToast, playNotificationSound } from "./config";

import Signup from "./pages/signup";
import Signin from "./pages/signin";
import ForgotPassword from "./pages/forgotPassword";
import AuthError from "./pages/AuthError";
import Home from "./pages/home";
import SelectedRole from "./pages/selectedRole";
import OrderPlaced from "./pages/OrderPlaced";
import MyOrder from "./pages/myOrder";
import GoldMembership from "./pages/GoldMembership";

import AllRestaurantCard from "./components/AllRestaurantCard";
import MenuCard from "./components/menuCard";
import Cart from "./components/Cart";
import DeliveryAddressPage from "./components/DeliveryAddressPage";
import MultiCart from "./components/Multicart";

import FloatingCartBar from "./components/FloatingCart";
import CartBottomSheet from "./components/CartBottomSheet";

import useGetCurrentUser from "./hooks/useGetCurrentUser";
import useGetCity from "./hooks/useGetCity";
import useGetByCity from "./hooks/useGetByCity";
import useGetItemByCity from "./hooks/useGetItemByCity";
import useGetMyOrders from "./hooks/useGetMyOrders";
import UseUpdateLocation from "./hooks/useUpdateLocation";
import TrackOrder from "./components/trackOrder";
import OrderDetails from "./components/OrderDetails";
import ChangeLocation from "./components/changeLocation";
import socket from "./socket";

const App = () => {
  const location = useLocation();
  const { userData, city, userLoading, cityLoading, shopLoading, itemLoading, theme } =
    useSelector((state) => state.user);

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

  const [showCartSheet, setShowCartSheet] = useState(false);

  useEffect(() => {
    const handleOpen = () => setShowCartSheet(true);
    window.addEventListener("open-cart-sheet", handleOpen);
    return () => {
      window.removeEventListener("open-cart-sheet", handleOpen);
    };
  }, []);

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
        glassToast(`🔔 Order placed successfully! Total: ₹${data.totalAmount || ""}`, "success");
      }
    };

    const handleOrderPaymentUpdated = (data) => {
      if (data) {
        dispatch(addMyOrder(data));
        glassToast(`🔔 Payment confirmed for Order #${(data._id || data.orderId)?.slice(-6) || ""}`, "success");
      }
    };

    const handleUpdateStatus = (data) => {
      dispatch(updateRealtimeOrderStatus(data));
      glassToast(`Order Status Updated: ${data.status}`, "success");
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

    const handleDeliveryOtp = (data) => {
      playNotificationSound();
      glassToast(`🔐 Delivery OTP: ${data.deliveryOtp}`, "success");
    };

    const handleShopStatusUpdated = (data) => {
      const { shopId, isOpen, rushMode, isCodEnabled, name } = data || {};
      dispatch(updateShopInMyCityStatus({ shopId, isOpen, rushMode, isCodEnabled }));
      dispatch(updateShopStatus({ shopId, isOpen, rushMode, isCodEnabled }));

      if (typeof isOpen === "boolean") {
        if (!isOpen) {
          glassToast(`🔴 ${name ? `"${name}"` : "Restaurant"} is now OFFLINE (Store Closed)`, "error");
        } else {
          glassToast(`🟢 ${name ? `"${name}"` : "Restaurant"} is now ONLINE and accepting orders!`, "success");
        }
      }

      if (typeof rushMode === "boolean" && rushMode) {
        glassToast(`⚡ Delivery partner busy: Orders near ${name ? `"${name}"` : "restaurant"} may be delayed for some time.`, "info");
      }
    };

    const handlePlatformSettingsUpdated = (data) => {
      if (data) {
        dispatch(setPlatformSettings(data));
      }
    };

    const handleGoldMembershipUpdated = (data) => {
      if (data?.goldMembership) {
        dispatch(updateUserGoldMembership(data.goldMembership));
      }
    };

    const handleCouponsUpdated = () => {
      window.dispatchEvent(new Event("coupons-updated"));
    };

    const handleItemAvailabilityUpdated = (data) => {
      const { itemId, isAvailable, dailyQuantity, remainingQuantity, name } = data || {};
      dispatch(updateItemAvailability({ itemId, isAvailable }));
      dispatch(
        updateItemInMyCityStock({
          itemId,
          isAvailable,
          dailyQuantity,
          remainingQuantity,
        })
      );
      if (typeof isAvailable === "boolean" && !isAvailable) {
        glassToast(`⚠️ ${name ? `"${name}"` : "A menu item"} just went OUT OF STOCK`, "error");
      }
    };

    const handleItemStockUpdated = (data) => {
      const { itemId, isAvailable, dailyQuantity, remainingQuantity } = data || {};
      dispatch(
        updateItemInMyCityStock({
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
    socket.on("delivery-otp", handleDeliveryOtp);
    socket.on("shop-status-updated", handleShopStatusUpdated);
    socket.on("platform-settings-updated", handlePlatformSettingsUpdated);
    socket.on("gold-membership-updated", handleGoldMembershipUpdated);
    socket.on("coupons-updated", handleCouponsUpdated);
    socket.on("item-availability-updated", handleItemAvailabilityUpdated);
    socket.on("item-stock-updated", handleItemStockUpdated);

    socket.on("connect_error", (error) => {
      console.error("[Client Socket] Error:", error.message);
    });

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
      socket.off("delivery-otp", handleDeliveryOtp);
      socket.off("shop-status-updated", handleShopStatusUpdated);
      socket.off("platform-settings-updated", handlePlatformSettingsUpdated);
      socket.off("gold-membership-updated", handleGoldMembershipUpdated);
      socket.off("coupons-updated", handleCouponsUpdated);
      socket.off("item-availability-updated", handleItemAvailabilityUpdated);
      socket.off("item-stock-updated", handleItemStockUpdated);
      socket.off("connect_error");
    };
  }, [userData?._id, dispatch]);

  useGetCurrentUser();
  UseUpdateLocation();
  useGetCity();
  useGetByCity();
  useGetItemByCity(city?.city);
  useGetMyOrders();

  const loading = userLoading || cityLoading || shopLoading || itemLoading;
  const needsMobileCompletion = Boolean(userData && !userData.mobile);
  const hideFloatingCart =
    location.pathname.startsWith("/signin") ||
    location.pathname.startsWith("/signup") ||
    location.pathname.startsWith("/forgot-password") ||
    location.pathname.startsWith("/auth-error") ||
    location.pathname.startsWith("/select-role") ||
    location.pathname.startsWith("/complete-profile") ||
    location.pathname.startsWith("/cart") ||
    location.pathname.startsWith("/multi-cart") ||
    location.pathname.startsWith("/menu") ||
    location.pathname.startsWith("/DeliveryAddressPage") ||
    location.pathname.startsWith("/order-placed") ||
    location.pathname.startsWith("/track-order") ||
    location.pathname.startsWith("/orders/details") ||
    location.pathname.startsWith("/order-details") ||
    location.pathname.startsWith("/my-order") ||
    location.pathname.startsWith("/my-orders") ||
    location.pathname.startsWith("/gold") ||
    location.pathname.startsWith("/change-location");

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
        <Route path="/signup" element={!userData ? <Signup /> : <Navigate to={needsMobileCompletion ? "/select-role" : "/"} />} />
        <Route path="/signin" element={!userData ? <Signin /> : <Navigate to={needsMobileCompletion ? "/select-role" : "/"} />} />
        <Route path="/forgot-password" element={!userData ? <ForgotPassword /> : <Navigate to={needsMobileCompletion ? "/select-role" : "/"} />} />
        <Route path="/auth-error" element={<AuthError />} />
        <Route path="/change-location" element={<ChangeLocation />} />
        <Route
          path="/"
          element={
            userData ? (
              needsMobileCompletion ? (
                <Navigate to="/select-role" />
              ) : (
                <Home />
              )
            ) : (
              <Navigate to="/signin" />
            )
          }
        />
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
        <Route path="/all-restaurants" element={userData ? (needsMobileCompletion ? <Navigate to="/select-role" /> : <AllRestaurantCard />) : <Navigate to="/signin" />} />
        <Route path="/menu/:id" element={userData ? (needsMobileCompletion ? <Navigate to="/select-role" /> : <MenuCard />) : <Navigate to="/signin" />} />
        <Route path="/cart/:shopId" element={needsMobileCompletion ? <Navigate to="/select-role" /> : <Cart />} />
        <Route path="/multi-cart" element={needsMobileCompletion ? <Navigate to="/select-role" /> : <MultiCart />} />
        <Route path="/DeliveryAddressPage" element={needsMobileCompletion ? <Navigate to="/select-role" /> : <DeliveryAddressPage />} />
        <Route path="/DeliveryAddressPage/:id" element={needsMobileCompletion ? <Navigate to="/select-role" /> : <DeliveryAddressPage />} />
        <Route path="/order-placed" element={needsMobileCompletion ? <Navigate to="/select-role" /> : <OrderPlaced />} />
        <Route path="/my-order" element={needsMobileCompletion ? <Navigate to="/select-role" /> : <MyOrder />} />
        <Route path="/my-orders" element={needsMobileCompletion ? <Navigate to="/select-role" /> : <MyOrder />} />
        <Route path="/gold" element={userData ? (needsMobileCompletion ? <Navigate to="/select-role" /> : <GoldMembership />) : <Navigate to="/signin" />} />
        <Route path="/track-order/:orderId" element={needsMobileCompletion ? <Navigate to="/select-role" /> : <TrackOrder />} />
        <Route path="/orders/details/:orderId" element={needsMobileCompletion ? <Navigate to="/select-role" /> : <OrderDetails />} />
        <Route path="/order-details/:orderId" element={needsMobileCompletion ? <Navigate to="/select-role" /> : <OrderDetails />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>

      {!hideFloatingCart && (
        <>
          <FloatingCartBar onOpen={() => setShowCartSheet(true)} />
          <CartBottomSheet
            open={showCartSheet}
            onClose={() => setShowCartSheet(false)}
          />
        </>
      )}
      <Toaster />
    </>
  );
};

export default App;
