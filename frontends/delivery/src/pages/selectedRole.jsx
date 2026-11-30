import { useState } from "react";
import { motion } from "framer-motion";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import toast from "react-hot-toast";
import { FiArrowRight, FiLogOut, FiMoon, FiPhone, FiShield, FiSun } from "react-icons/fi";
import { FcGoogle } from "react-icons/fc";
import { serverUrl } from "../config";
import { setUserData, toggleTheme } from "../redux/userSlice";

const PORTAL_META = {
  badge: "Delivery Partner",
  accent: "#10B981",
  gradient: "from-[#10B981] to-teal-500",
  subtitle:
    "Add your 10-digit mobile number so customers and restaurants can contact you during deliveries.",
};

export default function RoleSelection() {
  const user = useSelector((state) => state.user.userData);
  const theme = useSelector((state) => state.user.theme);
  const [mobile, setMobile] = useState(
    (user?.mobile || "").replace(/\D/g, "").slice(0, 10)
  );
  const [errorMsg, setErrorMsg] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const navigate = useNavigate();
  const dispatch = useDispatch();

  const isMobileValid = /^\d{10}$/.test(mobile);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isMobileValid || isSubmitting) {
      setErrorMsg("Please enter a valid 10-digit mobile number.");
      return;
    }

    setErrorMsg("");
    setIsSubmitting(true);
    try {
      const { data } = await axios.put(
        `${serverUrl}/api/auth/select-role`,
        { mobile },
        { withCredentials: true }
      );

      dispatch(setUserData(data.user));
      toast.success("Mobile saved! Complete your Delivery Partner KYC to start riding.");
      navigate("/partner-registration", { replace: true });
    } catch (error) {
      const message =
        error.response?.data?.message || "Failed to save mobile number";
      setErrorMsg(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await axios.get(`${serverUrl}/api/auth/signout`, {
        withCredentials: true,
      });
    } catch (err) {
      console.error("Sign out error:", err.message);
    } finally {
      dispatch(setUserData(null));
      navigate("/signin", { replace: true });
    }
  };

  const initials = (user?.fullName || user?.email || "D")
    .trim()
    .charAt(0)
    .toUpperCase();

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 bg-[#FAF9F6] dark:bg-zinc-950 text-gray-800 dark:text-zinc-100 transition-colors duration-200 relative overflow-hidden">
      <button
        type="button"
        onClick={() => dispatch(toggleTheme())}
        className="fixed top-4 right-4 sm:top-6 sm:right-6 z-30 w-10 h-10 rounded-xl bg-white/90 dark:bg-zinc-900/90 backdrop-blur-md shadow-sm border border-gray-200 dark:border-zinc-800 flex items-center justify-center text-gray-700 dark:text-amber-400 cursor-pointer"
        title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
      >
        {theme === "dark" ? <FiSun size={18} /> : <FiMoon size={18} />}
      </button>

      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35 }}
        className="w-full max-w-md bg-white dark:bg-zinc-900 rounded-3xl shadow-2xl border border-gray-100 dark:border-zinc-800 p-6 sm:p-8"
      >
        <div className="flex items-center justify-center gap-2 mb-6">
          <span
            className="italic font-black text-3xl tracking-tighter"
            style={{ color: PORTAL_META.accent }}
          >
            Vingo
          </span>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-emerald-50 dark:bg-emerald-950/50 text-[#10B981] border border-emerald-200/70 dark:border-emerald-900/50">
            {PORTAL_META.badge}
          </span>
        </div>

        <div className="mb-5">
          <h1 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight">
            Add Mobile Number
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-zinc-400 mt-1 leading-relaxed">
            {PORTAL_META.subtitle}
          </p>
        </div>

        {user && (
          <div className="mb-5 p-3.5 rounded-2xl bg-gray-50 dark:bg-zinc-800/70 border border-gray-200/80 dark:border-zinc-700/80 flex items-center gap-3">
            {user.profilePic ? (
              <img
                src={user.profilePic}
                alt={user.fullName || "Rider"}
                className="w-11 h-11 rounded-full object-cover border border-gray-200 dark:border-zinc-700 shrink-0"
              />
            ) : (
              <div
                className="w-11 h-11 rounded-full flex items-center justify-center font-black text-white shrink-0"
                style={{ backgroundColor: PORTAL_META.accent }}
              >
                {initials}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <p className="text-sm font-bold text-gray-900 dark:text-white truncate">
                  {user.fullName || "Delivery Partner"}
                </p>
                <FcGoogle size={15} className="shrink-0" />
              </div>
              <p className="text-xs text-gray-500 dark:text-zinc-400 truncate">
                {user.email}
              </p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="google-mobile"
                className="text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-zinc-400"
              >
                Mobile Number *
              </label>
              <span className="text-[11px] font-semibold text-gray-400 dark:text-zinc-500 tabular-nums">
                {mobile.length}/10
              </span>
            </div>

            <div className="flex items-center rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 overflow-hidden focus-within:ring-2 focus-within:ring-[#10B981]/20 focus-within:border-[#10B981] transition-all">
              <span className="px-3.5 h-12 flex items-center gap-1.5 text-sm font-bold text-gray-600 dark:text-zinc-300 bg-gray-50 dark:bg-zinc-800/90 border-r border-gray-200 dark:border-zinc-700 select-none">
                <FiPhone size={14} style={{ color: PORTAL_META.accent }} />
                +91
              </span>
              <input
                id="google-mobile"
                type="tel"
                inputMode="numeric"
                maxLength={10}
                autoFocus
                value={mobile}
                onChange={(e) => {
                  setErrorMsg("");
                  setMobile(e.target.value.replace(/\D/g, "").slice(0, 10));
                }}
                placeholder="Enter 10-digit mobile number"
                className="w-full h-12 px-3.5 bg-transparent text-sm font-semibold text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-zinc-500 outline-none"
                required
              />
            </div>

            {errorMsg && (
              <p className="mt-1.5 text-xs font-semibold text-red-500">
                {errorMsg}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 text-[11px] text-gray-500 dark:text-zinc-400 bg-gray-50 dark:bg-zinc-800/50 rounded-xl px-3 py-2 border border-gray-100 dark:border-zinc-800">
            <FiShield size={14} className="shrink-0 text-emerald-500" />
            <span>One-time setup for your {PORTAL_META.badge} account.</span>
          </div>

          <motion.button
            type="submit"
            disabled={!isMobileValid || isSubmitting}
            whileHover={isMobileValid && !isSubmitting ? { scale: 1.01 } : {}}
            whileTap={isMobileValid && !isSubmitting ? { scale: 0.98 } : {}}
            className={`w-full h-12 rounded-xl font-bold text-sm text-white flex items-center justify-center gap-2 transition-all shadow-md ${
              isMobileValid && !isSubmitting
                ? `bg-gradient-to-r ${PORTAL_META.gradient} cursor-pointer shadow-emerald-500/20`
                : "bg-gray-300 dark:bg-zinc-800 text-gray-500 dark:text-zinc-600 cursor-not-allowed shadow-none"
            }`}
          >
            {isSubmitting ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Saving Number...
              </span>
            ) : (
              <>
                <span>Save & Continue</span>
                <FiArrowRight size={16} />
              </>
            )}
          </motion.button>
        </form>

        <button
          type="button"
          onClick={handleSignOut}
          className="w-full mt-4 py-2 text-xs font-semibold text-gray-500 dark:text-zinc-400 hover:text-gray-800 dark:hover:text-zinc-200 flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
        >
          <FiLogOut size={13} />
          <span>Sign in with a different account</span>
        </button>
      </motion.div>
    </div>
  );
}
