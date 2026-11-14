import { useEffect, useState } from "react";
import { IoIosArrowRoundBack } from "react-icons/io";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { MdOutlineEmail, MdVerifiedUser } from "react-icons/md";
import { IoEyeOutline, IoEyeOffOutline } from "react-icons/io5";
import { RiLockPasswordLine } from "react-icons/ri";
import toast from "react-hot-toast";
import { serverUrl } from "../config";
import axios from "axios";

const ForgotPassword = () => {
  const [email, setEmail] = useState("");
  const [step, setStep] = useState(1);
  const [otp, setOtp] = useState("");
  const [timer, setTimer] = useState(30);
  const canResend = timer === 0;
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();
  const handleSendOtp = async () => {
    try {
      if (!email) {
        return toast.error("Email is required");
      }

      const { data } = await axios.post(`${serverUrl}/api/auth/send-otp`, { email }, {
        withCredentials: true,
      },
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
      const { data } = await axios.post(`${serverUrl}/api/auth/verify-otp`, {
        email,
        otp,
      }, {
        withCredentials: true,
      },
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
      const { data } = await axios.post(`${serverUrl}/api/auth/send-otp`, { email }, {
        withCredentials: true,
      },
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
      const { data } = await axios.post(`${serverUrl}/api/auth/reset-password`, {
        email,
        newPassword,
        confirmPassword,
      }, {
        withCredentials: true,
      },
      );

      if (data.success) {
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
      className="flex w-full items-center justify-center min-h-screen p-4 bg-[#FAF9F6] dark:bg-[#0c0c0e] text-gray-800 dark:text-zinc-200 transition-colors duration-200"
    >
      <motion.div
        initial={{ y: 30, scale: 0.95 }}
        animate={{ y: 0, scale: 1 }}
        transition={{ duration: 0.4 }}
        className="bg-white dark:bg-zinc-900 rounded-3xl shadow-2xl w-full max-w-md p-6 sm:p-8 border border-gray-100 dark:border-zinc-800 transition-colors"
      >
        <div className="flex items-center gap-4 mb-6">
          <motion.div whileHover={{ x: -4 }} whileTap={{ scale: 0.9 }}>
            <IoIosArrowRoundBack
              size={32}
              className="text-[#E23744] cursor-pointer"
              onClick={() => navigate("/signin")}
            />
          </motion.div>

          <h1 className="text-2xl font-black tracking-tight text-gray-900 dark:text-white">
            Forgot Password
          </h1>
        </div>

        {step === 1 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="mb-4"
          >
            <label
              htmlFor="email"
              className="block text-gray-700 dark:text-zinc-300 font-bold text-xs uppercase tracking-wider mb-1.5"
            >
              Email
            </label>

            <input
              id="email"
              type="email"
              placeholder="Enter your registered email"
              className="w-full rounded-xl px-3.5 py-2.5 outline-none border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-zinc-500 focus:ring-2 focus:ring-[#E23744]/20 focus:border-[#E23744] transition-all duration-200 text-sm"
              onChange={(e) => setEmail(e.target.value)}
              value={email}
            />

            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              type="button"
              onClick={handleSendOtp}
              className="w-full mt-5 text-white font-bold py-3 rounded-xl shadow-md transition-all bg-[#E23744] hover:bg-[#d02835] shadow-[#E23744]/25 cursor-pointer flex items-center justify-center gap-2 text-sm"
            >
              <motion.span
                animate={{ x: [0, 4, 0] }}
                transition={{
                  duration: 1,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              >
                <MdOutlineEmail size={20} />
              </motion.span>

              <motion.span
                animate={{ opacity: [1, 0.8, 1] }}
                transition={{
                  duration: 1,
                  repeat: Infinity,
                }}
              >
                Send OTP
              </motion.span>
            </motion.button>
          </motion.div>
        )}

        {step === 2 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="mb-4"
          >
            <label
              htmlFor="otp"
              className="block text-gray-700 dark:text-zinc-300 font-bold text-xs uppercase tracking-wider mb-1.5"
            >
              Enter OTP
            </label>

            <input
              id="otp"
              type="text"
              placeholder="Enter 6 digit OTP"
              maxLength={6}
              className="w-full rounded-xl px-3.5 py-2.5 outline-none border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-zinc-500 focus:ring-2 focus:ring-[#E23744]/20 focus:border-[#E23744] transition-all duration-200 tracking-widest text-sm text-center font-bold"
              onChange={(e) => setOtp(e.target.value)}
              value={otp}
            />

            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              type="button"
              className="w-full mt-5 text-white font-bold py-3 rounded-xl shadow-md transition-all bg-[#E23744] hover:bg-[#d02835] shadow-[#E23744]/25 cursor-pointer flex items-center justify-center gap-2 text-sm"
              onClick={handleVerifyOtp}
            >
              <motion.span
                animate={{ rotate: [0, 10, -10, 0] }}
                transition={{
                  duration: 1,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              >
                <MdVerifiedUser size={20} />
              </motion.span>

              <motion.span
                animate={{ opacity: [1, 0.8, 1] }}
                transition={{
                  duration: 1,
                  repeat: Infinity,
                }}
              >
                Verify OTP
              </motion.span>
            </motion.button>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 }}
              className="text-xs text-gray-500 dark:text-zinc-400 mt-4 text-center"
            >
              {canResend ? (
                <motion.span
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={handleResendOtp}
                  className="text-[#E23744] cursor-pointer hover:underline font-bold"
                >
                  Resend OTP
                </motion.span>
              ) : (
                <span>
                  Resend OTP in{" "}
                  <span className="text-[#E23744] font-bold">{timer}s</span>
                </span>
              )}
            </motion.p>
          </motion.div>
        )}

        {step === 3 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="space-y-4"
          >
            <div>
              <label className="block text-gray-700 dark:text-zinc-300 font-bold text-xs uppercase tracking-wider mb-1.5">
                New Password
              </label>

              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter new password"
                  className="w-full rounded-xl px-3.5 py-2.5 pr-10 outline-none border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-zinc-500 focus:ring-2 focus:ring-[#E23744]/20 focus:border-[#E23744] transition-all duration-200 text-sm"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 dark:text-zinc-500 cursor-pointer"
                >
                  {showPassword ? (
                    <IoEyeOutline size={20} />
                  ) : (
                    <IoEyeOffOutline size={20} />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-gray-700 dark:text-zinc-300 font-bold text-xs uppercase tracking-wider mb-1.5">
                Confirm Password
              </label>

              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Confirm new password"
                  className="w-full rounded-xl px-3.5 py-2.5 pr-10 outline-none border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-zinc-500 focus:ring-2 focus:ring-[#E23744]/20 focus:border-[#E23744] transition-all duration-200 text-sm"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 dark:text-zinc-500 cursor-pointer"
                >
                  {showPassword ? (
                    <IoEyeOutline size={20} />
                  ) : (
                    <IoEyeOffOutline size={20} />
                  )}
                </button>
              </div>
            </div>

            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              type="button"
              className="w-full mt-4 text-white font-bold py-3 rounded-xl shadow-md transition-all bg-[#E23744] hover:bg-[#d02835] shadow-[#E23744]/25 cursor-pointer flex items-center justify-center gap-2 text-sm"
              onClick={handleResetPassword}
            >
              <motion.span
                animate={{ rotate: [0, 10, -10, 0] }}
                transition={{
                  duration: 1,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              >
                <RiLockPasswordLine size={20} />
              </motion.span>

              <motion.span
                animate={{ opacity: [1, 0.8, 1] }}
                transition={{
                  duration: 1,
                  repeat: Infinity,
                }}
              >
                Reset Password
              </motion.span>
            </motion.button>
          </motion.div>
        )}
      </motion.div>
    </motion.div>
  );
};

export default ForgotPassword;
