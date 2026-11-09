import { useState, useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { useSelector } from "react-redux";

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

import AllRestaurantCard from "./components/AllRestunantcard";
import MenuCard from "./components/menuCard";
import Cart from "./components/Cart";
import DeliveryAddressPage from "./components/DeliveryAddressPage";
import MultiCart from "./components/Multicart";

import FloatingCartBar from "./components/FloatingCart";
import CartBottomSheet from "./components/CartBottomSheet";

import useGetCurrentUser from "./hooks/userGetCurrentUser";
import useGetCity from "./hooks/useGetCity";
import useGetMyShop from "./hooks/useGetMyShop";
import useGetByCity from "./hooks/useGetByCity";
import useGetItemByCity from "./hooks/useGetItemByCity";
import useGetMyOrders from "./hooks/useGetMyOrders";
import UseUpdateLocation from "./hooks/useUpdateLocation";
import TrackOrder from "./components/trackOrder";
import ChangeLocation from "./components/changeLocation";
import socket from "./socket";

const App = () => {
  const { userData, city, userLoading, cityLoading, shopLoading, itemLoading } =
    useSelector((state) => state.user);

  const [showCartSheet, setShowCartSheet] = useState(false);
  const isOwner = userData?.role === "owner";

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
  socket.on("connect", handleConnect);
  socket.on("connect_error", (error) => {
    console.log("SOCKET ERROR:", error.message);
  });
  if (!socket.connected) {
    socket.connect();
  } else {
    handleConnect();
  }
  return () => {
    socket.off("connect", handleConnect);
    socket.off("connect_error");
    socket.disconnect();
  };
}, [userData?._id]);

  useGetCurrentUser();
  UseUpdateLocation();
  useGetCity();
  useGetMyShop();
  useGetByCity();
  useGetItemByCity(city?.city);
  useGetMyOrders();

  const loading = userLoading || cityLoading || shopLoading || itemLoading;
  const location = useLocation();
  const hideFloatingCart =
    location.pathname.startsWith("/cart") ||
    location.pathname.startsWith("/multi-cart") ||
    location.pathname.startsWith("/menu") ||
    location.pathname.startsWith("/DeliveryAddressPage") ||
    location.pathname.startsWith("/order-placed") ||
    location.pathname.startsWith("/track-order") ||
    location.pathname.startsWith("/my-order") ||
    location.pathname.startsWith("/change-location");

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex space-x-2">
          <div className="h-3 w-3 animate-bounce rounded-full bg-red-600 [animation-delay:-0.3s]" />
          <div className="h-3 w-3 animate-bounce rounded-full bg-red-500 [animation-delay:-0.15s]" />
          <div className="h-3 w-3 animate-bounce rounded-full bg-red-400" />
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
        <Route path="/DeliveryAddressPage" element={<DeliveryAddressPage />} />
        <Route
          path="/DeliveryAddressPage/:id"
          element={<DeliveryAddressPage />}
        />
        <Route path="/order-placed" element={<OrderPlaced />} />
        <Route path="/my-order" element={<MyOrder />} />
        <Route path="/track-order/:orderId" element={<TrackOrder />} />
      </Routes>

      {!isOwner && !hideFloatingCart && (
        <FloatingCartBar onOpen={() => setShowCartSheet(true)} />
      )}
      {!isOwner && (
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
