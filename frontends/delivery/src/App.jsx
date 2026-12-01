import { useEffect } from "react";
import axios from "axios";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { useDispatch, useSelector } from "react-redux";
import { setTheme, setUserData } from "./redux/userSlice";
import { serverUrl, glassToast, playNotificationSound } from "./config";

import Signup from "./pages/signup";
import Signin from "./pages/signin";
import ForgotPassword from "./pages/forgotPassword";
import AuthError from "./pages/AuthError";
import SelectedRole from "./pages/selectedRole";
import Home from "./pages/home";
import DeliveryEarnings from "./pages/DeliveryEarnings";
import PartnerRegistration from "./pages/PartnerRegistration";
import TrackOrder from "./components/trackOrder";
import OrderDetails from "./components/OrderDetails";

import useGetCurrentUser from "./hooks/useGetCurrentUser";
import UseUpdateLocation from "./hooks/useUpdateLocation";
import socket from "./socket";

const App = () => {
  const location = useLocation();
  const { userData, userLoading, theme } = useSelector((state) => state.user);

  useEffect(() => {
    window.scrollTo(0, 0);
    document.documentElement.scrollTo(0, 0);
    document.body.scrollTo(0, 0);
  }, [location.pathname, location.search]);

  const dispatch = useDispatch();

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

  useEffect(() => {
    if (!userData?._id) return;

    const handleConnect = () => {
      socket.emit("identity", {
        userId: userData._id,
      });
    };

    const handleNewAssignment = () => {
      playNotificationSound();
      glassToast("🛵 New delivery request available nearby!", "success");
    };

    const handleDeliveryVerificationUpdated = async (data) => {
      try {
        const res = await axios.get(`${serverUrl}/api/user/current-user`, {
          withCredentials: true,
        });
        if (res.data?.user) {
          dispatch(setUserData(res.data.user));
        }
      } catch (e) {
        console.log(e);
      }

      if (data?.deliveryOnboardingStatus === "verified") {
        playNotificationSound();
        glassToast("🎉 Congratulations! Your Delivery Partner KYC is Verified. You can go On Duty now!", "success");
      } else if (
        data?.deliveryOnboardingStatus === "rejected" ||
        data?.deliveryOnboardingStatus === "suspended"
      ) {
        glassToast(
          data.deliveryVerificationNote ||
          "Your Delivery Partner verification needs attention.",
          "error"
        );
      }
    };

    socket.on("connect", handleConnect);
    socket.on("newAssignment", handleNewAssignment);
    socket.on(
      "delivery-verification-updated",
      handleDeliveryVerificationUpdated
    );

    if (!socket.connected) {
      socket.connect();
    } else {
      handleConnect();
    }

    return () => {
      socket.off("connect", handleConnect);
      socket.off("newAssignment", handleNewAssignment);
      socket.off("delivery-verification-updated", handleDeliveryVerificationUpdated);
    };
  }, [userData?._id, dispatch]);

  useGetCurrentUser();
  UseUpdateLocation();

  const needsMobileCompletion = Boolean(userData && !userData.mobile);

  const renderProtected = (element) => {
    if (!userData) return <Navigate to="/signin" />;
    if (needsMobileCompletion) return <Navigate to="/select-role" />;
    return element;
  };

  if (userLoading) {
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
          path="/partner-registration"
          element={renderProtected(<PartnerRegistration />)}
        />
        <Route
          path="/delivery-earnings"
          element={renderProtected(<DeliveryEarnings />)}
        />
        <Route path="/track-order/:orderId" element={needsMobileCompletion ? <Navigate to="/select-role" /> : <TrackOrder />} />
        <Route path="/orders/details/:orderId" element={needsMobileCompletion ? <Navigate to="/select-role" /> : <OrderDetails />} />
        <Route path="/order-details/:orderId" element={needsMobileCompletion ? <Navigate to="/select-role" /> : <OrderDetails />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
      <Toaster />
    </>
  );
};

export default App;
