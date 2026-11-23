import { useState, useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { useDispatch, useSelector } from "react-redux";
import { addMyOrder, updateRealtimeOrderStatus, updateShopInMyCityStatus } from "./redux/userSlice";
import { updateShopStatus, updateItemAvailability } from "./redux/ownerSlice";
import { glassToast, playNotificationSound } from "./config";

import Signup from "./pages/signup";
import Signin from "./pages/signin";
import ForgotPassword from "./pages/forgotPassword";
import Home from "./pages/home";
import SelectedRole from "./pages/selectedRole";
import CreateEditShop from "./pages/createEditShop";
import AddItem from "./pages/addItem";
import EditItem from "./pages/editItem";
import OrderPlaced from "./pages/OrderPlaced";
import MyOrder from "./pages/myOrder";
import VingoOwner from "./pages/VingoOwner";
import VingoEarnings from "./pages/VingoEarnings";
import ShopEarnings from "./pages/ShopEarnings";
import DeliveryEarnings from "./pages/DeliveryEarnings";
import OffersPage from "./pages/OffersPage";

import AllRestaurantCard from "./components/AllRestaurantCard";
import MenuCard from "./components/menuCard";
import Cart from "./components/Cart";
import DeliveryAddressPage from "./components/DeliveryAddressPage";
import MultiCart from "./components/Multicart";

import FloatingCartBar from "./components/FloatingCart";
import CartBottomSheet from "./components/CartBottomSheet";

import useGetCurrentUser from "./hooks/useGetCurrentUser";
import useGetCity from "./hooks/useGetCity";
import useGetMyShop from "./hooks/useGetMyShop";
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
    const activeTheme = theme || localStorage.getItem("theme") || "light";
    if (activeTheme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [theme]);

  const [showCartSheet, setShowCartSheet] = useState(false);
  const isOwner = userData?.role === "owner";

  useEffect(() => {
    const handleOpen = () => setShowCartSheet(true);
    window.addEventListener("open-cart-sheet", handleOpen);
    return () => {
      window.removeEventListener("open-cart-sheet", handleOpen);
    };
  }, []);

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
        if (userData?.role === "owner") {
          playNotificationSound();
          glassToast(`🔔 Payment confirmed for Order #${(data._id || data.orderId)?.slice(-6) || ""}`, "success");
        }
      }
    };

    const handleUpdateStatus = (data) => {
      dispatch(updateRealtimeOrderStatus(data));
      if (userData?.role === "user") {
        glassToast(`Order Status Updated: ${data.status}`, "success");
      } else if (userData?.role === "owner") {
        glassToast(`Order #${(data.orderId || data._id)?.slice(-6) || ""} status: ${data.status}`, "success");
      }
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

    const handleNewAssignment = () => {
      if (userData?.role === "deliveryBoy") {
        playNotificationSound();
        glassToast("🛵 New delivery request available nearby!", "success");
      }
    };

    const handleDeliveryOtp = (data) => {
      if (userData?.role === "user") {
        playNotificationSound();
        glassToast(`🔐 Delivery OTP: ${data.deliveryOtp}`, "success");
      }
    };

    const handleShopStatusUpdated = (data) => {
      const { shopId, isOpen, rushMode, name } = data || {};
      dispatch(updateShopInMyCityStatus({ shopId, isOpen, rushMode }));
      dispatch(updateShopStatus({ shopId, isOpen, rushMode }));

      if (typeof isOpen === "boolean") {
        if (!isOpen) {
          playNotificationSound();
          glassToast(
            `🔴 ${name ? `"${name}"` : "Restaurant"} is now OFFLINE (Store Closed)`,
            "error"
          );
        } else {
          glassToast(
            `🟢 ${name ? `"${name}"` : "Restaurant"} is now ONLINE and accepting orders!`,
            "success"
          );
        }
      }

      if (typeof rushMode === "boolean" && rushMode) {
        glassToast(
          `⚡ Delivery partner busy: Orders near ${name ? `"${name}"` : "restaurant"} may be delayed for some time.`,
          "info"
        );
      }
    };

    const handleItemAvailabilityUpdated = (data) => {
      const { itemId, isAvailable, name } = data || {};
      dispatch(updateItemAvailability({ itemId, isAvailable }));
      if (typeof isAvailable === "boolean" && !isAvailable) {
        glassToast(
          `⚠️ ${name ? `"${name}"` : "A menu item"} just went OUT OF STOCK`,
          "error"
        );
      }
    };

    socket.on("connect", handleConnect);
    socket.on("newOrder", handleNewOrder);
    socket.on("orderPaymentUpdated", handleOrderPaymentUpdated);
    socket.on("update-status", handleUpdateStatus);
    socket.on("order-cancelled", handleOrderCancelled);
    socket.on("newAssignment", handleNewAssignment);
    socket.on("delivery-otp", handleDeliveryOtp);
    socket.on("shop-status-updated", handleShopStatusUpdated);
    socket.on("item-availability-updated", handleItemAvailabilityUpdated);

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
      socket.off("newAssignment", handleNewAssignment);
      socket.off("delivery-otp", handleDeliveryOtp);
      socket.off("shop-status-updated", handleShopStatusUpdated);
      socket.off("item-availability-updated", handleItemAvailabilityUpdated);
      socket.off("connect_error");
    };
  }, [userData?._id, userData?.role, dispatch]);

  useGetCurrentUser();
  UseUpdateLocation();
  useGetCity();
  useGetMyShop();
  useGetByCity();
  useGetItemByCity(city?.city);
  useGetMyOrders();

  const loading = userLoading || cityLoading || shopLoading || itemLoading;
  const hideFloatingCart =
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
    location.pathname.startsWith("/shop-earnings") ||
    location.pathname.startsWith("/delivery-earnings") ||
    location.pathname.startsWith("/vingo-earnings") ||
    location.pathname.startsWith("/vingo-owner") ||
    location.pathname.startsWith("/admin") ||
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
        <Route path="/change-location" element={<ChangeLocation />} />
        <Route
          path="/"
          element={
            userData ? (
              userData.isProfileComplete ? (
                <Home />
              ) : (
                <Navigate to="/select-role" />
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
              !userData.isProfileComplete ? (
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
          path="/create-edit-shop"
          element={userData ? <CreateEditShop /> : <Navigate to="/" />}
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
          path="/all-restaurants"
          element={userData ? <AllRestaurantCard /> : <Navigate to="/signin" />}
        />

        <Route
          path="/menu/:id"
          element={userData ? <MenuCard /> : <Navigate to="/signin" />}
        />

        <Route path="/cart/:shopId" element={<Cart />} />
        <Route path="/multi-cart" element={<MultiCart />} />
        <Route path="/offers" element={<OffersPage />} />
        <Route path="/DeliveryAddressPage" element={<DeliveryAddressPage />} />
        <Route
          path="/DeliveryAddressPage/:id"
          element={<DeliveryAddressPage />}
        />
        <Route path="/order-placed" element={<OrderPlaced />} />
        <Route path="/my-order" element={<MyOrder />} />
        <Route path="/my-orders" element={<MyOrder />} />
        <Route path="/track-order/:orderId" element={<TrackOrder />} />
        <Route path="/orders/details/:orderId" element={<OrderDetails />} />
        <Route path="/order-details/:orderId" element={<OrderDetails />} />
        <Route
          path="/shop-earnings"
          element={userData ? <ShopEarnings /> : <Navigate to="/signin" />}
        />
        <Route
          path="/delivery-earnings"
          element={userData ? <DeliveryEarnings /> : <Navigate to="/signin" />}
        />
        <Route
          path="/vingo-earnings"
          element={userData ? <VingoEarnings /> : <Navigate to="/signin" />}
        />
        <Route
          path="/admin/earnings"
          element={userData ? <VingoEarnings /> : <Navigate to="/signin" />}
        />
        <Route
          path="/vingo-owner"
          element={userData ? <VingoOwner /> : <Navigate to="/signin" />}
        />
        <Route
          path="/admin"
          element={userData ? <VingoOwner /> : <Navigate to="/signin" />}
        />
      </Routes>

      {!isOwner && userData?.role !== "admin" && !hideFloatingCart && (
        <FloatingCartBar onOpen={() => setShowCartSheet(true)} />
      )}
      {!isOwner && userData?.role !== "admin" && (
        <CartBottomSheet
          open={showCartSheet}
          onClose={() => setShowCartSheet(false)}
        />
      )}

      <Toaster />
    </>
  );
};

export default App;
