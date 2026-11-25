import { useEffect, useState } from "react";
import { IoIosArrowRoundBack } from "react-icons/io";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { MdOutlineEmail, MdVerifiedUser } from "react-icons/md";
import { IoEyeOutline, IoEyeOffOutline } from "react-icons/io5";
import { RiLockPasswordLine } from "react-icons/ri";
import { FiSun, FiMoon } from "react-icons/fi";
import toast from "react-hot-toast";
import { serverUrl } from "../config";
import axios from "axios";
import { useDispatch, useSelector } from "react-redux";
import { toggleTheme } from "../redux/userSlice";
import {
  DRAFT_KEYS,
  clearDraft,
  readDraft,
  writeDraft,
} from "../utils/draftStorage";

const ForgotPassword = () => {
  const [email, setEmail] = useState(
    () => readDraft(DRAFT_KEYS.forgotPassword())?.email || ""
  );
  const [step, setStep] = useState(1);
  const [otp, setOtp] = useState("");

  useEffect(() => {
    if (email) {
      writeDraft(DRAFT_KEYS.forgotPassword(), { email });
    } else {
      clearDraft(DRAFT_KEYS.forgotPassword());
    }
  }, [email]);
  const [timer, setTimer] = useState(30);
  const canResend = timer === 0;
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { theme } = useSelector((state) => state.user);

  const handleSendOtp = async () => {
    try {
      if (!email) {
        return toast.error("Email is required");
      }

      const { data } = await axios.post(
        `${serverUrl}/api/auth/send-otp`,
        { email },
        { withCredentials: true }
      );

      if (data.success) {
        toast.success(data.message);
        setStep(2);
        setTimer(30);
      }
    } catch (error) {
      console.error("Send OTP error:", error.response?.data || error.message);
      toast.error(error.response?.data?.message || "Failed to send OTP");
    }
  };

  const handleVerifyOtp = async () => {
    try {
      if (!otp) {
        return toast.error("OTP is required");
      }
      const { data } = await axios.post(
        `${serverUrl}/api/auth/verify-otp`,
        { email, otp },
        { withCredentials: true }
      );

      if (data.success) {
        toast.success(data.message);
        setStep(3);
      }
    } catch (error) {
      console.error("Verify OTP error:", error.response?.data || error.message);
      toast.error(error.response?.data?.message || "OTP verification failed");
    }
  };

  useEffect(() => {
    let interval;
    if (step === 2 && timer > 0) {
      interval = setInterval(() => {
        setTimer((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [timer, step]);

  const handleResendOtp = async () => {
    try {
      const { data } = await axios.post(
        `${serverUrl}/api/auth/send-otp`,
        { email },
        { withCredentials: true }
      );

      if (data.success) {
        toast.success("OTP Resent Successfully 🎉");
        setTimer(30);
      }
    } catch (error) {
      console.error("Resend OTP error:", error.response?.data || error.message);
      toast.error(error.response?.data?.message || "Failed to resend OTP");
    }
  };

  const handleResetPassword = async () => {
    try {
      if (!newPassword || !confirmPassword) {
        return toast.error("All fields are required");
      }
      if (newPassword !== confirmPassword) {
        return toast.error("Passwords do not match");
      }
      const { data } = await axios.post(
        `${serverUrl}/api/auth/reset-password`,
        { email, newPassword, confirmPassword },
        { withCredentials: true }
      );

      if (data.success) {
        clearDraft(DRAFT_KEYS.forgotPassword());
        toast.success("Password Reset Successfully 🎉");
        navigate("/");
      }
    } catch (error) {
      console.error("Reset password error:", error.response?.data || error.message);
      toast.error(error.response?.data?.message || "Password reset failed");
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="flex w-full items-center justify-center min-h-screen p-4 bg-[#F8FAFC] dark:bg-zinc-950 text-slate-800 dark:text-zinc-200 transition-colors duration-200 relative overflow-hidden"
    >
      <button
        type="button"
        onClick={() => dispatch(toggleTheme())}
        className="fixed top-4 right-4 sm:top-6 sm:right-6 z-30 w-10 h-10 rounded-xl bg-white/90 dark:bg-zinc-900/90 backdrop-blur-md shadow-sm border border-slate-200/80 dark:border-zinc-800 flex items-center justify-center text-slate-700 dark:text-amber-400 cursor-pointer"
        title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
      >
        {theme === "dark" ? <FiSun size={18} /> : <FiMoon size={18} />}
      </button>

      <motion.div
        initial={{ y: 24, scale: 0.96 }}
        animate={{ y: 0, scale: 1 }}
        transition={{ duration: 0.35 }}
        className="bg-white dark:bg-zinc-900 rounded-3xl shadow-2xl w-full max-w-md p-6 sm:p-8 border border-slate-200/80 dark:border-zinc-800 transition-colors"
      >
        <div className="flex items-center gap-3 mb-6">
          <motion.button
            type="button"
            whileHover={{ x: -3 }}
            whileTap={{ scale: 0.92 }}
            onClick={() => navigate("/signin")}
            className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-zinc-800 flex items-center justify-center text-[#ff4d2d] cursor-pointer"
          >
            <IoIosArrowRoundBack size={26} />
          </motion.button>

          <div>
            <h1 className="text-xl font-black tracking-tight text-slate-900 dark:text-white">
              Forgot Password
            </h1>
            <p className="text-[11px] text-slate-400 font-semibold">
              Step {step} of 3
            </p>
          </div>
        </div>

        <div className="flex gap-1.5 mb-6">
          {[1, 2, 3].map((s) => (
            <div
              key={s}
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                step >= s ? "bg-[#ff4d2d]" : "bg-slate-200 dark:bg-zinc-800"
              }`}
            />
          ))}
        </div>

        {step === 1 && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            <div>
              <label
                htmlFor="email"
                className="block text-slate-600 dark:text-zinc-400 font-bold text-xs uppercase tracking-wider mb-1.5"
              >
                Registered Email
              </label>
              <input
                id="email"
                type="email"
                placeholder="Enter your registered email"
                className="w-full h-11 rounded-xl px-3.5 outline-none border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-900 dark:text-white focus:bg-white dark:focus:bg-zinc-800 focus:border-[#ff4d2d] transition-all text-sm"
                onChange={(e) => setEmail(e.target.value)}
                value={email}
              />
            </div>

            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              type="button"
              onClick={handleSendOtp}
              className="w-full h-12 text-white font-extrabold rounded-xl shadow-md transition-all bg-gradient-to-r from-[#ff4d2d] to-orange-500 shadow-orange-500/20 cursor-pointer flex items-center justify-center gap-2 text-sm"
            >
              <MdOutlineEmail size={18} />
              <span>Send OTP</span>
            </motion.button>
          </motion.div>
        )}

        {step === 2 && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            <div>
              <label
                htmlFor="otp"
                className="block text-slate-600 dark:text-zinc-400 font-bold text-xs uppercase tracking-wider mb-1.5"
              >
                Enter 6-Digit OTP
              </label>
              <input
                id="otp"
                type="text"
                placeholder="••••••"
                maxLength={6}
                className="w-full h-12 rounded-xl px-3.5 outline-none border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-900 dark:text-white focus:border-[#ff4d2d] transition-all tracking-[0.4em] text-lg text-center font-mono font-bold"
                onChange={(e) => setOtp(e.target.value)}
                value={otp}
              />
            </div>

            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              type="button"
              className="w-full h-12 text-white font-extrabold rounded-xl shadow-md transition-all bg-gradient-to-r from-[#ff4d2d] to-orange-500 shadow-orange-500/20 cursor-pointer flex items-center justify-center gap-2 text-sm"
              onClick={handleVerifyOtp}
            >
              <MdVerifiedUser size={18} />
              <span>Verify OTP</span>
            </motion.button>

            <p className="text-xs text-slate-500 dark:text-zinc-400 text-center pt-1">
              {canResend ? (
                <span
                  onClick={handleResendOtp}
                  className="text-[#ff4d2d] cursor-pointer hover:underline font-bold"
                >
                  Resend OTP
                </span>
              ) : (
                <span>
                  Resend OTP in <span className="text-[#ff4d2d] font-bold">{timer}s</span>
                </span>
              )}
            </p>
          </motion.div>
        )}

        {step === 3 && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            <div>
              <label className="block text-slate-600 dark:text-zinc-400 font-bold text-xs uppercase tracking-wider mb-1.5">
                New Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter new password"
                  className="w-full h-11 rounded-xl px-3.5 pr-10 outline-none border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-900 dark:text-white focus:border-[#ff4d2d] transition-all text-sm"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 cursor-pointer"
                >
                  {showPassword ? <IoEyeOutline size={18} /> : <IoEyeOffOutline size={18} />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-slate-600 dark:text-zinc-400 font-bold text-xs uppercase tracking-wider mb-1.5">
                Confirm Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Confirm new password"
                  className="w-full h-11 rounded-xl px-3.5 pr-10 outline-none border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-900 dark:text-white focus:border-[#ff4d2d] transition-all text-sm"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 cursor-pointer"
                >
                  {showPassword ? <IoEyeOutline size={18} /> : <IoEyeOffOutline size={18} />}
                </button>
              </div>
            </div>

            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              type="button"
              className="w-full h-12 mt-2 text-white font-extrabold rounded-xl shadow-md transition-all bg-gradient-to-r from-[#ff4d2d] to-orange-500 shadow-orange-500/20 cursor-pointer flex items-center justify-center gap-2 text-sm"
              onClick={handleResetPassword}
            >
              <RiLockPasswordLine size={18} />
              <span>Reset Password</span>
            </motion.button>
          </motion.div>
        )}
      </motion.div>
    </motion.div>
  );
};

export default ForgotPassword;
