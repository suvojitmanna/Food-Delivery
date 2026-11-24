import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { IoEyeOutline, IoEyeOffOutline } from "react-icons/io5";
import { FcGoogle } from "react-icons/fc";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { serverUrl } from "../config";
import { FiLogIn, FiShield, FiArrowLeft, FiRefreshCw } from "react-icons/fi";
import toast from "react-hot-toast";
import { useDispatch } from "react-redux";
import { setUserData } from "../redux/userSlice";
import { roles } from "../constants/roles";

const Signin = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const currentRole = roles.find((r) => r.key === "admin") || roles[3];
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState("credentials");
  const [isLoading, setIsLoading] = useState(false);
  const [resendTimer, setResendTimer] = useState(30);
  const [canResend, setCanResend] = useState(false);

  const isFormValid = email.trim() && password.length >= 6;
  const isOtpValid = otp.trim().length === 6;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const authError = params.get("error");
    if (authError) {
      toast.error(authError);
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  useEffect(() => {
    let interval;
    if (step === "otp" && resendTimer > 0) {
      interval = setInterval(() => {
        setResendTimer((prev) => {
          if (prev <= 1) {
            setCanResend(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [step, resendTimer]);

  const handleInitiateSignin = async (e) => {
    e.preventDefault();
    if (!isFormValid || isLoading) return;

    setIsLoading(true);
    try {
      const result = await axios.post(
        `${serverUrl}/api/auth/signin`,
        {
          email,
          password,
        },
        {
          withCredentials: true,
        },
      );

      if (result.data.requiresOtp) {
        toast.success("🔐 6-digit verification code sent to your email!");
        setStep("otp");
        setResendTimer(30);
        setCanResend(false);
      } else {
        completeUserLogin(result.data.user || result.data);
      }
    } catch (error) {
      if (error.response?.data?.message) {
        toast.error(error.response.data.message);
      } else if (error.response?.status === 400) {
        toast.error("No account found with this email 🚫");
      } else if (error.response?.status === 401 || error.response?.status === 404) {
        toast.error("Incorrect Password 🚫");
      } else {
        toast.error("Something went wrong during sign in");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (!isOtpValid || isLoading) return;

    setIsLoading(true);
    try {
      const result = await axios.post(
        `${serverUrl}/api/auth/signin`,
        {
          email,
          otp: otp.trim(),
        },
        {
          withCredentials: true,
        },
      );

      completeUserLogin(result.data.user || result.data);
    } catch (error) {
      toast.error(error.response?.data?.message || "Invalid or expired verification code 🚫");
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (!canResend || isLoading) return;

    setIsLoading(true);
    try {
      await axios.post(
        `${serverUrl}/api/auth/resend-auth-otp`,
        {
          email,
          type: "signin",
        },
        { withCredentials: true },
      );
      toast.success("New verification code sent to your email! ✉️");
      setResendTimer(30);
      setCanResend(false);
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to resend code");
    } finally {
      setIsLoading(false);
    }
  };

  const completeUserLogin = (user) => {
    dispatch(setUserData(user));

    toast.success(`🎉 Welcome back, Platform Administrator! Logged in successfully.`);
    toast("Welcome confirmation email sent to your inbox 📧", { icon: "✉️" });

    setTimeout(() => {
      navigate("/");
    }, 600);
  };

  const handleGoogleLogin = () => {
    try {
      window.location.href = `${serverUrl}/api/auth/google`;
    } catch (error) {
      console.error("Google login error:", error.message);
      toast.error("Google Login Failed");
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
      className="min-h-screen w-full flex items-center justify-center p-4 bg-[#FAF9F6] dark:bg-black text-gray-800 dark:text-zinc-200 transition-colors duration-200"
    >
      <motion.div
        initial={{ y: 30, opacity: 0, scale: 0.96 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        transition={{ duration: 0.45 }}
        className="bg-white dark:bg-zinc-900 rounded-3xl shadow-2xl w-full max-w-lg p-6 sm:p-8 border border-gray-100 dark:border-zinc-800 transition-colors"
      >
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <motion.h1
              initial={{ x: -20, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ delay: 0.15 }}
              className="text-3xl font-black tracking-tight text-[#6366F1] flex items-center gap-2"
            >
              Vingo
              <span className="text-xs px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider bg-indigo-50 dark:bg-indigo-950/40 text-[#6366F1] border border-indigo-200/60 dark:border-indigo-900/40">
                {step === "otp" ? "Verify OTP" : "Admin Console"}
              </span>
            </motion.h1>
            <p className="text-xs text-gray-500 dark:text-zinc-400 mt-0.5">
              Platform Master Console • Port 5176
            </p>
          </div>

          <div
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border shadow-xs"
            style={{
              backgroundColor: `${currentRole.color}15`,
              borderColor: `${currentRole.color}40`,
              color: currentRole.color,
            }}
          >
            <span>{currentRole.icon}</span>
            <span>Platform Admin</span>
          </div>
        </div>

        {step === "credentials" ? (
          <>
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="mb-6 p-4 rounded-2xl bg-linear-to-r from-indigo-50 to-violet-50 dark:from-indigo-950/30 dark:to-violet-950/20 border border-indigo-100 dark:border-indigo-900/30 flex items-center gap-3.5"
            >
              <div className="w-12 h-12 rounded-2xl bg-[#6366F1]/10 text-[#6366F1] flex items-center justify-center text-2xl shrink-0 shadow-xs">
                🛡️
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base font-black text-gray-900 dark:text-white tracking-tight">
                    Welcome back, Vingo Platform Administrator!
                  </h2>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#6366F1] text-white font-extrabold uppercase tracking-wider">
                    Admin
                  </span>
                </div>
                <p className="text-xs text-gray-600 dark:text-zinc-400 mt-0.5 leading-snug">
                  Authorized system credentials required. Access platform controls, live metrics, and user management.
                </p>
              </div>
            </motion.div>

            <form onSubmit={handleInitiateSignin}>
              <div className="mb-4">
                <label
                  htmlFor="email"
                  className="block text-gray-700 dark:text-zinc-300 font-bold text-xs uppercase tracking-wider mb-1.5"
                >
                  Administrator Email
                </label>
                <input
                  id="email"
                  type="email"
                  placeholder="Enter admin email address"
                  className="w-full rounded-xl px-3.5 py-2.5 outline-none border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-zinc-500 focus:ring-2 focus:ring-[#6366F1]/20 focus:border-[#6366F1] transition-all duration-200 text-sm"
                  required
                  onChange={(e) => setEmail(e.target.value)}
                  value={email}
                />
              </div>

              <div className="mb-2">
                <label
                  htmlFor="password"
                  className="block text-gray-700 dark:text-zinc-300 font-bold text-xs uppercase tracking-wider mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    minLength={6}
                    autoComplete="current-password"
                    className="w-full rounded-xl pl-3.5 pr-10 py-2.5 outline-none border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-zinc-500 focus:ring-2 focus:ring-[#6366F1]/20 focus:border-[#6366F1] transition-all duration-200 text-sm"
                    required
                    onChange={(e) => setPassword(e.target.value)}
                    value={password}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 dark:text-zinc-500 hover:text-gray-600 dark:hover:text-zinc-300 cursor-pointer"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <IoEyeOutline size={19} /> : <IoEyeOffOutline size={19} />}
                  </button>
                </div>
              </div>

              <div className="flex justify-end mb-4">
                <span
                  onClick={() => navigate("/forgot-password")}
                  className="text-xs font-semibold text-[#6366F1] cursor-pointer hover:underline"
                >
                  Forgot Password?
                </span>
              </div>

              <motion.button
                whileHover={isFormValid && !isLoading ? { scale: 1.01 } : {}}
                whileTap={isFormValid && !isLoading ? { scale: 0.98 } : {}}
                type="submit"
                disabled={!isFormValid || isLoading}
                className={`
                  w-full text-white font-bold py-3 rounded-xl shadow-md transition-all flex items-center justify-center gap-2
                  disabled:bg-gray-300 dark:disabled:bg-zinc-800 disabled:text-gray-400 dark:disabled:text-zinc-600 disabled:cursor-not-allowed disabled:shadow-none
                  ${isFormValid && !isLoading ? "cursor-pointer" : ""}
                `}
                style={
                  isFormValid && !isLoading
                    ? {
                        backgroundColor: "#6366F1",
                        boxShadow: `0 10px 25px -5px #6366F140`,
                      }
                    : {}
                }
              >
                {isLoading ? (
                  <span className="flex items-center gap-2">
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Sending OTP to email...
                  </span>
                ) : (
                  <>
                    <FiLogIn size={18} />
                    <span>Sign In to Admin Console</span>
                  </>
                )}
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                type="button"
                className="w-full mt-3 flex items-center justify-center gap-2 border border-gray-200 dark:border-zinc-700/80 rounded-xl px-4 py-2.5 transition-colors duration-200 cursor-pointer bg-white dark:bg-zinc-800/90 text-gray-700 dark:text-zinc-200 hover:bg-gray-50 dark:hover:bg-zinc-700/80 hover:border-gray-300 dark:hover:border-zinc-600 font-medium text-sm shadow-xs"
                onClick={handleGoogleLogin}
              >
                <FcGoogle size={20} />
                <span>Sign in with Google</span>
              </motion.button>

              <p className="text-center mt-5 text-xs text-gray-500 dark:text-zinc-400">
                New administrator?{" "}
                <span
                  className="font-bold text-[#6366F1] cursor-pointer hover:underline"
                  onClick={() => navigate("/signup")}
                >
                  Register admin account
                </span>
              </p>

              <div className="mt-5 pt-3.5 border-t border-gray-100 dark:border-zinc-800 text-center">
                <p className="text-[11px] text-gray-400 dark:text-zinc-500">
                  Looking for another portal? Open{" "}
                  <a href="http://localhost:5173/signin" className="text-red-500 font-semibold hover:underline">
                    Customer App
                  </a>{" "}
                  •{" "}
                  <a href="http://localhost:5174/signin" className="text-orange-500 font-semibold hover:underline">
                    Restaurant Owner
                  </a>{" "}
                  •{" "}
                  <a href="http://localhost:5175/signin" className="text-emerald-500 font-semibold hover:underline">
                    Delivery Fleet
                  </a>
                </p>
              </div>
            </form>
          </>
        ) : (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.3 }}
          >
            <div className="text-center mb-6">
              <div
                className="w-14 h-14 mx-auto rounded-2xl flex items-center justify-center text-2xl mb-3 shadow-md bg-indigo-50 dark:bg-indigo-950/40 text-[#6366F1]"
              >
                <FiShield />
              </div>
              <h2 className="text-xl font-black text-gray-900 dark:text-white">
                Enter Verification Code
              </h2>
              <p className="text-xs text-gray-500 dark:text-zinc-400 mt-1 max-w-sm mx-auto">
                We sent a 6-digit OTP code to{" "}
                <span className="font-semibold text-gray-800 dark:text-zinc-200">{email}</span>.
                Enter it below to sign into your{" "}
                <strong className="text-[#6366F1]">Platform Administrator</strong> account.
              </p>
            </div>

            <form onSubmit={handleVerifyOtp}>
              <div className="mb-4">
                <label className="block text-center text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-zinc-400 mb-2">
                  6-Digit Email OTP
                </label>
                <input
                  type="text"
                  maxLength={6}
                  placeholder="••••••"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  autoFocus
                  className="w-full text-center tracking-[0.5em] text-2xl font-mono font-bold py-3 px-4 rounded-xl border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-[#6366F1]/20 focus:border-[#6366F1] transition-all"
                  required
                />
              </div>

              <motion.button
                whileHover={isOtpValid && !isLoading ? { scale: 1.01 } : {}}
                whileTap={isOtpValid && !isLoading ? { scale: 0.98 } : {}}
                type="submit"
                disabled={!isOtpValid || isLoading}
                className={`
                  w-full text-white font-bold py-3 rounded-xl shadow-md transition-all flex items-center justify-center gap-2
                  disabled:bg-gray-300 dark:disabled:bg-zinc-800 disabled:text-gray-400 dark:disabled:text-zinc-600 disabled:cursor-not-allowed
                  ${isOtpValid && !isLoading ? "cursor-pointer bg-[#6366F1]" : ""}
                `}
                style={
                  isOtpValid && !isLoading
                    ? {
                        backgroundColor: "#6366F1",
                        boxShadow: `0 10px 25px -5px #6366F140`,
                      }
                    : {}
                }
              >
                {isLoading ? (
                  <span className="flex items-center gap-2">
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Verifying & Logging In...
                  </span>
                ) : (
                  <>
                    <FiLogIn size={18} />
                    <span>Verify Code & Sign In</span>
                  </>
                )}
              </motion.button>

              <div className="flex items-center justify-between mt-5 pt-4 border-t border-gray-100 dark:border-zinc-800 text-xs">
                <button
                  type="button"
                  onClick={() => setStep("credentials")}
                  className="flex items-center gap-1.5 text-gray-500 hover:text-gray-800 dark:text-zinc-400 dark:hover:text-zinc-200 font-semibold cursor-pointer"
                >
                  <FiArrowLeft size={14} />
                  <span>Change Email</span>
                </button>

                <button
                  type="button"
                  disabled={!canResend || isLoading}
                  onClick={handleResendOtp}
                  className={`
                    flex items-center gap-1 font-bold transition-colors cursor-pointer
                    ${
                      canResend
                        ? "text-[#6366F1] hover:underline"
                        : "text-gray-400 dark:text-zinc-600 cursor-not-allowed"
                    }
                  `}
                >
                  <FiRefreshCw size={13} className={isLoading ? "animate-spin" : ""} />
                  <span>{canResend ? "Resend Code" : `Resend in ${resendTimer}s`}</span>
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </motion.div>
    </motion.div>
  );
};

export default Signin;
