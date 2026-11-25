import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { useDispatch, useSelector } from "react-redux";
import { setTheme } from "./redux/userSlice";
import { glassToast, playNotificationSound } from "./config";

import Signup from "./pages/signup";
import Signin from "./pages/signin";
import ForgotPassword from "./pages/forgotPassword";
import AuthError from "./pages/AuthError";
import SelectedRole from "./pages/selectedRole";
import Home from "./pages/home";
import DeliveryEarnings from "./pages/DeliveryEarnings";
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

    socket.on("connect", handleConnect);
    socket.on("newAssignment", handleNewAssignment);

    if (!socket.connected) {
      socket.connect();
    } else {
      handleConnect();
    }

    return () => {
      socket.off("connect", handleConnect);
      socket.off("newAssignment", handleNewAssignment);
    };
  }, [userData?._id]);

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
