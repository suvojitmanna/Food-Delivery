import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { IoEyeOutline, IoEyeOffOutline } from "react-icons/io5";
import { FcGoogle } from "react-icons/fc";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { serverUrl } from "../config";
import { FiUserPlus, FiCheck, FiShield, FiArrowLeft, FiRefreshCw } from "react-icons/fi";
import toast from "react-hot-toast";
import { useDispatch } from "react-redux";
import { setUserData } from "../redux/userSlice";
import { roles } from "../constants/roles";

const Signup = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const currentRole = roles.find((r) => r.key === "owner") || roles[2];
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullname] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mobile, setMobile] = useState("");
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState("form");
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
        { withCredentials: true },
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
        { withCredentials: true },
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

  const completeSignupSuccess = (user) => {
    dispatch(setUserData(user));

    toast.success(`🎉 Welcome to Vingo! Restaurant Owner account created successfully.`);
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
      transition={{ duration: 0.4 }}
      className="min-h-screen w-full flex items-center justify-center p-4 py-8 bg-[#FAF9F6] dark:bg-black text-gray-800 dark:text-zinc-200 transition-colors duration-200"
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
              className="text-3xl font-black tracking-tight text-[#F97316] flex items-center gap-2"
            >
              Vingo
              <span className="text-xs px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider bg-orange-50 dark:bg-orange-950/40 text-[#F97316] border border-orange-200/60 dark:border-orange-900/40">
                {step === "otp" ? "Verify Email" : "Owner Portal"}
              </span>
            </motion.h1>
            <p className="text-xs text-gray-500 dark:text-zinc-400 mt-0.5">
              Restaurant Partner Onboarding • Port 5174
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
            <span>Restaurant Partner</span>
          </div>
        </div>

        {step === "form" ? (
          <>
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="mb-6 p-4 rounded-2xl bg-linear-to-r from-orange-50 to-amber-50 dark:from-orange-950/30 dark:to-amber-950/20 border border-orange-100 dark:border-orange-900/30 flex items-center gap-3.5"
            >
              <div className="w-12 h-12 rounded-2xl bg-[#F97316]/10 text-[#F97316] flex items-center justify-center text-2xl shrink-0 shadow-xs">
                📈
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base font-black text-gray-900 dark:text-white tracking-tight">
                    Welcome to Vingo Restaurant Partner Network!
                  </h2>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#F97316] text-white font-extrabold uppercase tracking-wider">
                    Grow
                  </span>
                </div>
                <p className="text-xs text-gray-600 dark:text-zinc-400 mt-0.5 leading-snug">
                  Register your food outlet, reach thousands of hungry customers, and scale your restaurant business with verified security.
                </p>
              </div>
            </motion.div>

            <form onSubmit={handleInitiateSignup}>
              <div className="mb-3.5">
                <label
                  htmlFor="fullName"
                  className="block text-gray-700 dark:text-zinc-300 font-bold text-xs uppercase tracking-wider mb-1.5"
                >
                  Owner / Manager Name
                </label>
                <input
                  id="fullName"
                  type="text"
                  placeholder="Enter your full name"
                  className="w-full rounded-xl px-3.5 py-2.5 outline-none border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-zinc-500 focus:ring-2 focus:ring-[#F97316]/20 focus:border-[#F97316] transition-all duration-200 text-sm"
                  required
                  onChange={(e) => setFullname(e.target.value)}
                  value={fullName}
                />
              </div>

              <div className="mb-3.5">
                <label
                  htmlFor="email"
                  className="block text-gray-700 dark:text-zinc-300 font-bold text-xs uppercase tracking-wider mb-1.5"
                >
                  Business / Official Email
                </label>
                <input
                  id="email"
                  type="email"
                  placeholder="Enter your business email"
                  className="w-full rounded-xl px-3.5 py-2.5 outline-none border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-zinc-500 focus:ring-2 focus:ring-[#F97316]/20 focus:border-[#F97316] transition-all duration-200 text-sm"
                  required
                  onChange={(e) => setEmail(e.target.value)}
                  value={email}
                />
              </div>

              <div className="mb-3.5">
                <label
                  htmlFor="mobile"
                  className="block text-gray-700 dark:text-zinc-300 font-bold text-xs uppercase tracking-wider mb-1.5"
                >
                  Contact Number
                </label>
                <input
                  id="mobile"
                  type="tel"
                  placeholder="10-digit mobile number"
                  maxLength={10}
                  className="w-full rounded-xl px-3.5 py-2.5 outline-none border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-zinc-500 focus:ring-2 focus:ring-[#F97316]/20 focus:border-[#F97316] transition-all duration-200 text-sm"
                  required
                  onChange={(e) => setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))}
                  value={mobile}
                />
              </div>

              <div className="mb-4">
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
                    placeholder="At least 6 characters"
                    minLength={6}
                    autoComplete="new-password"
                    className="w-full rounded-xl pl-3.5 pr-10 py-2.5 outline-none border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-zinc-500 focus:ring-2 focus:ring-[#F97316]/20 focus:border-[#F97316] transition-all duration-200 text-sm"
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
                        backgroundColor: "#F97316",
                        boxShadow: `0 10px 25px -5px #F9731640`,
                      }
                    : {}
                }
              >
                {isLoading ? (
                  <span className="flex items-center gap-2">
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Sending OTP code to email...
                  </span>
                ) : (
                  <>
                    <FiUserPlus size={18} />
                    <span>Send Verification Code & Continue</span>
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

              <p className="text-center mt-4 text-xs text-gray-500 dark:text-zinc-400">
                Already registered your restaurant?{" "}
                <span
                  className="font-bold text-[#F97316] cursor-pointer hover:underline"
                  onClick={() => navigate("/signin")}
                >
                  Sign in to partner dashboard
                </span>
              </p>

              <div className="mt-5 pt-3.5 border-t border-gray-100 dark:border-zinc-800 text-center">
                <p className="text-[11px] text-gray-400 dark:text-zinc-500">
                  Looking for another portal? Open{" "}
                  <a href="http://localhost:5173/signup" className="text-red-500 font-semibold hover:underline">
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
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.3 }}
          >
            <div className="text-center mb-6">
              <div
                className="w-14 h-14 mx-auto rounded-2xl flex items-center justify-center text-2xl mb-3 shadow-md bg-orange-50 dark:bg-orange-950/40 text-[#F97316]"
              >
                <FiShield />
              </div>
              <h2 className="text-xl font-black text-gray-900 dark:text-white">
                Verify Your Business Email
              </h2>
              <p className="text-xs text-gray-500 dark:text-zinc-400 mt-1 max-w-sm mx-auto">
                We sent a 6-digit registration code to{" "}
                <span className="font-semibold text-gray-800 dark:text-zinc-200">{email}</span>.
                Enter it below to complete your{" "}
                <strong className="text-[#F97316]">Restaurant Partner</strong> onboarding.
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
                  className="w-full text-center tracking-[0.5em] text-2xl font-mono font-bold py-3 px-4 rounded-xl border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-[#F97316]/20 focus:border-[#F97316] transition-all"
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
                  ${isOtpValid && !isLoading ? "cursor-pointer bg-[#F97316]" : ""}
                `}
                style={
                  isOtpValid && !isLoading
                    ? {
                        backgroundColor: "#F97316",
                        boxShadow: `0 10px 25px -5px #F9731640`,
                      }
                    : {}
                }
              >
                {isLoading ? (
                  <span className="flex items-center gap-2">
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Verifying & Creating Partner Account...
                  </span>
                ) : (
                  <>
                    <FiCheck size={18} />
                    <span>Verify Code & Complete Registration</span>
                  </>
                )}
              </motion.button>

              <div className="flex items-center justify-between mt-5 pt-4 border-t border-gray-100 dark:border-zinc-800 text-xs">
                <button
                  type="button"
                  onClick={() => setStep("form")}
                  className="flex items-center gap-1.5 text-gray-500 hover:text-gray-800 dark:text-zinc-400 dark:hover:text-zinc-200 font-semibold cursor-pointer"
                >
                  <FiArrowLeft size={14} />
                  <span>Edit Details</span>
                </button>

                <button
                  type="button"
                  disabled={!canResend || isLoading}
                  onClick={handleResendOtp}
                  className={`
                    flex items-center gap-1 font-bold transition-colors cursor-pointer
                    ${
                      canResend
                        ? "text-[#F97316] hover:underline"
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

export default Signup;
