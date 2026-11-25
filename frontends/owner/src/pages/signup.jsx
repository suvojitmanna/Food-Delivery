import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { IoEyeOutline, IoEyeOffOutline } from "react-icons/io5";
import { FcGoogle } from "react-icons/fc";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { serverUrl } from "../config";
import { FiUserPlus, FiCheck, FiShield, FiArrowLeft, FiRefreshCw, FiSun, FiMoon } from "react-icons/fi";
import { MdOutlineDeliveryDining } from "react-icons/md";
import toast from "react-hot-toast";
import { useDispatch, useSelector } from "react-redux";
import { setUserData, toggleTheme } from "../redux/userSlice";
import {
  DRAFT_KEYS,
  clearDraft,
  readDraft,
  writeDraft,
} from "../utils/draftStorage";

const Signup = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { theme } = useSelector((state) => state.user);

  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullname] = useState(
    () => readDraft(DRAFT_KEYS.signup())?.fullName || ""
  );
  const [email, setEmail] = useState(
    () => readDraft(DRAFT_KEYS.signup())?.email || ""
  );
  const [password, setPassword] = useState("");
  const [mobile, setMobile] = useState(
    () => readDraft(DRAFT_KEYS.signup())?.mobile || ""
  );
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState("form");

  useEffect(() => {
    if (fullName || email || mobile) {
      writeDraft(DRAFT_KEYS.signup(), { fullName, email, mobile });
    } else {
      clearDraft(DRAFT_KEYS.signup());
    }
  }, [fullName, email, mobile]);
  const [isLoading, setIsLoading] = useState(false);
  const [resendTimer, setResendTimer] = useState(30);
  const [canResend, setCanResend] = useState(false);

  const isFormValid =
    fullName.trim() &&
    email.trim() &&
    mobile.trim().length === 10 &&
    password.length >= 6;
  const isOtpValid = otp.trim().length === 6;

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

  const handleInitiateSignup = async (e) => {
    e.preventDefault();
    if (!isFormValid || isLoading) return;

    setIsLoading(true);
    try {
      const result = await axios.post(
        `${serverUrl}/api/auth/signup`,
        {
          fullName: fullName.trim(),
          email: email.trim().toLowerCase(),
          password,
          mobile: mobile.trim(),
          role: "owner",
        },
        { withCredentials: true }
      );

      if (result.data.requiresOtp) {
        toast.success("🔐 6-digit verification code sent to your email!");
        setStep("otp");
        setResendTimer(30);
        setCanResend(false);
      } else {
        completeSignupSuccess(result.data.user || result.data);
      }
    } catch (error) {
      const errorMessage =
        error.response?.data?.message ||
        error.response?.data ||
        error.message ||
        "Something went wrong during sign up";
      toast.error(errorMessage);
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
        `${serverUrl}/api/auth/signup`,
        {
          email: email.trim().toLowerCase(),
          otp: otp.trim(),
        },
        { withCredentials: true }
      );

      completeSignupSuccess(result.data.user || result.data);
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
          email: email.trim().toLowerCase(),
          type: "signup",
        },
        { withCredentials: true }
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

  const completeSignupSuccess = (user) => {
    clearDraft(DRAFT_KEYS.signup());
    dispatch(setUserData(user));
    toast.success("🎉 Welcome to Vingo! Restaurant Owner account created successfully.");
    toast("Welcome confirmation email sent to your inbox! 📧", { icon: "✉️" });

    setTimeout(() => {
      navigate("/create-edit-shop");
    }, 700);
  };

  const handleGoogleLogin = () => {
    try {
      window.location.href = `${serverUrl}/api/auth/google`;
    } catch (error) {
      console.error("Google signup error:", error.message);
      toast.error("Google Login Failed");
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.35 }}
      className="min-h-screen w-full flex items-center justify-center p-4 py-8 bg-[#F8FAFC] dark:bg-zinc-950 text-slate-800 dark:text-zinc-200 transition-colors duration-200 relative overflow-hidden"
    >
      <div className="absolute -top-24 -left-24 w-80 h-80 bg-orange-200/30 dark:bg-orange-950/20 blur-3xl rounded-full pointer-events-none" />
      <div className="absolute -bottom-24 -right-24 w-80 h-80 bg-rose-200/20 dark:bg-rose-950/15 blur-3xl rounded-full pointer-events-none" />

      <button
        type="button"
        onClick={() => dispatch(toggleTheme())}
        className="fixed top-4 right-4 sm:top-6 sm:right-6 z-30 w-10 h-10 rounded-xl bg-white/90 dark:bg-zinc-900/90 backdrop-blur-md shadow-sm border border-slate-200/80 dark:border-zinc-800 flex items-center justify-center text-slate-700 dark:text-amber-400 cursor-pointer"
        title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
      >
        {theme === "dark" ? <FiSun size={18} /> : <FiMoon size={18} />}
      </button>

      <motion.div
        initial={{ y: 24, opacity: 0, scale: 0.97 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        transition={{ duration: 0.4 }}
        className="relative z-10 bg-white dark:bg-zinc-900 rounded-3xl shadow-2xl w-full max-w-md p-6 sm:p-8 border border-slate-200/80 dark:border-zinc-800 transition-colors"
      >
        <div className="flex items-center justify-center gap-2.5 mb-5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#ff4d2d] to-rose-600 flex items-center justify-center shadow-md shadow-orange-500/20">
            <MdOutlineDeliveryDining className="text-white text-xl" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-[#E23744] italic font-black text-3xl tracking-tighter">
              Vingo
            </span>
            <span className="px-2 py-0.5 rounded-md bg-orange-50 dark:bg-orange-950/50 border border-orange-200/70 dark:border-orange-900/50 text-[10px] font-extrabold uppercase tracking-wider text-[#ff4d2d]">
              Partner
            </span>
          </div>
        </div>

        {step === "form" ? (
          <>
            <div className="mb-5 p-4 rounded-2xl bg-gradient-to-r from-orange-50/80 to-amber-50/50 dark:from-orange-950/30 dark:to-amber-950/20 border border-orange-200/60 dark:border-orange-900/30 flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-[#ff4d2d]/10 text-[#ff4d2d] flex items-center justify-center text-xl shrink-0">
                📈
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-sm font-black text-slate-900 dark:text-white tracking-tight">
                  Join Vingo Restaurant Partner Network
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5 leading-snug">
                  Register your outlet, reach local diners, and grow with real-time order & payout tools.
                </p>
              </div>
            </div>

            <form onSubmit={handleInitiateSignup} className="space-y-3.5">
              <div>
                <label
                  htmlFor="fullName"
                  className="block text-slate-600 dark:text-zinc-400 font-bold text-xs uppercase tracking-wider mb-1.5"
                >
                  Owner / Manager Name
                </label>
                <input
                  id="fullName"
                  type="text"
                  placeholder="Enter your full name"
                  className="w-full h-11 rounded-xl px-3.5 outline-none border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-900 dark:text-white focus:bg-white dark:focus:bg-zinc-800 focus:border-[#ff4d2d] transition-all text-sm"
                  required
                  onChange={(e) => setFullname(e.target.value)}
                  value={fullName}
                />
              </div>

              <div>
                <label
                  htmlFor="email"
                  className="block text-slate-600 dark:text-zinc-400 font-bold text-xs uppercase tracking-wider mb-1.5"
                >
                  Business / Official Email
                </label>
                <input
                  id="email"
                  type="email"
                  placeholder="Enter your business email"
                  className="w-full h-11 rounded-xl px-3.5 outline-none border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-900 dark:text-white focus:bg-white dark:focus:bg-zinc-800 focus:border-[#ff4d2d] transition-all text-sm"
                  required
                  onChange={(e) => setEmail(e.target.value)}
                  value={email}
                />
              </div>

              <div>
                <label
                  htmlFor="mobile"
                  className="block text-slate-600 dark:text-zinc-400 font-bold text-xs uppercase tracking-wider mb-1.5"
                >
                  Contact Number
                </label>
                <input
                  id="mobile"
                  type="tel"
                  placeholder="10-digit mobile number"
                  maxLength={10}
                  className="w-full h-11 rounded-xl px-3.5 outline-none border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-900 dark:text-white focus:bg-white dark:focus:bg-zinc-800 focus:border-[#ff4d2d] transition-all text-sm"
                  required
                  onChange={(e) => setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))}
                  value={mobile}
                />
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block text-slate-600 dark:text-zinc-400 font-bold text-xs uppercase tracking-wider mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="At least 6 characters"
                    minLength={6}
                    autoComplete="new-password"
                    className="w-full h-11 rounded-xl pl-3.5 pr-10 outline-none border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-900 dark:text-white focus:bg-white dark:focus:bg-zinc-800 focus:border-[#ff4d2d] transition-all text-sm"
                    required
                    onChange={(e) => setPassword(e.target.value)}
                    value={password}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-300 cursor-pointer"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <IoEyeOutline size={18} /> : <IoEyeOffOutline size={18} />}
                  </button>
                </div>
              </div>

              <motion.button
                whileHover={isFormValid && !isLoading ? { scale: 1.01 } : {}}
                whileTap={isFormValid && !isLoading ? { scale: 0.98 } : {}}
                type="submit"
                disabled={!isFormValid || isLoading}
                className={`w-full h-12 mt-2 text-white font-extrabold text-sm rounded-xl shadow-md transition-all flex items-center justify-center gap-2 disabled:bg-slate-300 dark:disabled:bg-zinc-800 disabled:text-slate-500 disabled:cursor-not-allowed disabled:shadow-none ${
                  isFormValid && !isLoading
                    ? "bg-gradient-to-r from-[#ff4d2d] to-orange-500 shadow-orange-500/20 cursor-pointer"
                    : ""
                }`}
              >
                {isLoading ? (
                  <span className="flex items-center gap-2">
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Sending OTP code to email...
                  </span>
                ) : (
                  <>
                    <FiUserPlus size={17} />
                    <span>Send Verification Code & Continue</span>
                  </>
                )}
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                type="button"
                className="w-full h-11 flex items-center justify-center gap-2 border border-slate-200 dark:border-zinc-700 rounded-xl px-4 transition-colors cursor-pointer bg-white dark:bg-zinc-800/90 text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-700/80 font-semibold text-sm"
                onClick={handleGoogleLogin}
              >
                <FcGoogle size={19} />
                <span>Sign in with Google</span>
              </motion.button>

              <p className="text-center pt-2 text-xs text-slate-500 dark:text-zinc-400">
                Already registered your restaurant?{" "}
                <span
                  className="font-bold text-[#ff4d2d] cursor-pointer hover:underline"
                  onClick={() => navigate("/signin")}
                >
                  Sign in to partner dashboard
                </span>
              </p>

              <div className="pt-3.5 border-t border-slate-100 dark:border-zinc-800 text-center">
                <p className="text-[11px] text-slate-400 dark:text-zinc-500">
                  Looking for another portal? Open{" "}
                  <a href="http://localhost:5173/signup" className="text-rose-500 font-semibold hover:underline">
                    Customer App
                  </a>{" "}
                  •{" "}
                  <a href="http://localhost:5175/signup" className="text-emerald-500 font-semibold hover:underline">
                    Delivery Fleet
                  </a>{" "}
                  •{" "}
                  <a href="http://localhost:5176/signup" className="text-indigo-500 font-semibold hover:underline">
                    Admin
                  </a>
                </p>
              </div>
            </form>
          </>
        ) : (
          <motion.div
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.25 }}
          >
            <div className="text-center mb-6">
              <div className="w-14 h-14 mx-auto rounded-2xl flex items-center justify-center text-2xl mb-3 shadow-sm bg-orange-50 dark:bg-orange-950/40 text-[#ff4d2d]">
                <FiShield />
              </div>
              <h2 className="text-xl font-black text-slate-900 dark:text-white">
                Verify Your Business Email
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 max-w-sm mx-auto">
                We sent a 6-digit registration code to{" "}
                <span className="font-semibold text-slate-800 dark:text-zinc-200">{email}</span>.
                Enter it below to complete your{" "}
                <strong className="text-[#ff4d2d]">Restaurant Partner</strong> onboarding.
              </p>
            </div>

            <form onSubmit={handleVerifyOtp}>
              <div className="mb-5">
                <label className="block text-center text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400 mb-2">
                  6-Digit Email OTP
                </label>
                <input
                  type="text"
                  maxLength={6}
                  placeholder="••••••"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  autoFocus
                  className="w-full text-center tracking-[0.5em] text-2xl font-mono font-bold py-3 px-4 rounded-xl border border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-900 dark:text-white outline-none focus:border-[#ff4d2d] transition-all"
                  required
                />
              </div>

              <motion.button
                whileHover={isOtpValid && !isLoading ? { scale: 1.01 } : {}}
                whileTap={isOtpValid && !isLoading ? { scale: 0.98 } : {}}
                type="submit"
                disabled={!isOtpValid || isLoading}
                className={`w-full h-12 text-white font-extrabold text-sm rounded-xl shadow-md transition-all flex items-center justify-center gap-2 disabled:bg-slate-300 dark:disabled:bg-zinc-800 disabled:text-slate-500 disabled:cursor-not-allowed ${
                  isOtpValid && !isLoading
                    ? "bg-gradient-to-r from-[#ff4d2d] to-orange-500 cursor-pointer shadow-orange-500/20"
                    : ""
                }`}
              >
                {isLoading ? (
                  <span className="flex items-center gap-2">
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Verifying & Creating Partner Account...
                  </span>
                ) : (
                  <>
                    <FiCheck size={17} />
                    <span>Verify Code & Complete Registration</span>
                  </>
                )}
              </motion.button>

              <div className="flex items-center justify-between mt-5 pt-4 border-t border-slate-100 dark:border-zinc-800 text-xs">
                <button
                  type="button"
                  onClick={() => setStep("form")}
                  className="flex items-center gap-1.5 text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-200 font-semibold cursor-pointer"
                >
                  <FiArrowLeft size={14} />
                  <span>Edit Details</span>
                </button>

                <button
                  type="button"
                  disabled={!canResend || isLoading}
                  onClick={handleResendOtp}
                  className={`flex items-center gap-1 font-bold transition-colors ${
                    canResend
                      ? "text-[#ff4d2d] hover:underline cursor-pointer"
                      : "text-slate-400 dark:text-zinc-600 cursor-not-allowed"
                  }`}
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

export default Signup;
