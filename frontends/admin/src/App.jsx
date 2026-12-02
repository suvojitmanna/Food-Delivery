import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { useDispatch, useSelector } from "react-redux";
import { setTheme } from "./redux/userSlice";

import Signup from "./pages/signup";
import Signin from "./pages/signin";
import ForgotPassword from "./pages/forgotPassword";
import AuthError from "./pages/AuthError";
import SelectedRole from "./pages/selectedRole";
import Home from "./pages/home";
import VingoOwner from "./pages/VingoOwner";
import VingoEarnings from "./pages/VingoEarnings";

import useGetCurrentUser from "./hooks/useGetCurrentUser";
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
    if (!userData?._id) {
      if (socket.connected) socket.disconnect();
      return;
    }

    const handleConnect = () => {
      socket.emit("identity", {
        userId: userData._id,
      });
    };

    socket.on("connect", handleConnect);

    if (!socket.connected) {
      socket.connect();
    } else {
      handleConnect();
    }

    return () => {
      socket.off("connect", handleConnect);
    };
  }, [userData?._id, userData?.role]);

  useGetCurrentUser();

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
          path="/admin"
          element={renderProtected(<VingoOwner />)}
        />
        <Route
          path="/vingo-owner"
          element={renderProtected(<VingoOwner />)}
        />
        <Route
          path="/vingo-earnings"
          element={renderProtected(<VingoEarnings />)}
        />
        <Route
          path="/admin/earnings"
          element={renderProtected(<VingoEarnings />)}
        />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
      <Toaster />
    </>
  );
};

export default App;
