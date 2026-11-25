import { motion } from "framer-motion";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  FiAlertTriangle,
  FiArrowLeft,
  FiExternalLink,
  FiKey,
  FiLock,
  FiMail,
  FiMoon,
  FiSun,
} from "react-icons/fi";
import { FcGoogle } from "react-icons/fc";
import { toggleTheme } from "../redux/userSlice";
import { roles } from "../constants/roles";

const PORTAL_META = {
  badge: "Delivery Partner",
  accent: "#10B981",
  gradient: "from-[#10B981] to-teal-500",
  badgeClass:
    "bg-emerald-50 dark:bg-emerald-950/50 text-[#10B981] border border-emerald-200/70 dark:border-emerald-900/50",
};

const AuthError = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const theme = useSelector((state) => state.user.theme);

  const type = searchParams.get("type") || "otp-account";
  const email = searchParams.get("email") || "";
  const registeredRole = searchParams.get("registeredRole") || "";
  const message =
    searchParams.get("message") ||
    "This email was registered using Email & Password OTP. Please sign in with your password and email OTP instead of Google.";

  const targetRole = roles.find((r) => r.key === registeredRole);
  const isOtpConflict = type === "otp-account";
  const isRoleMismatch = type === "role-mismatch";

  const title = isOtpConflict
    ? "Use Email & Password Sign-In"
    : isRoleMismatch
      ? "Wrong Portal for This Account"
      : "Google Sign-In Failed";

  const signinTarget = email
    ? `/signin?email=${encodeURIComponent(email)}`
    : "/signin";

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
          <span
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider ${PORTAL_META.badgeClass}`}
          >
            {PORTAL_META.badge}
          </span>
        </div>

        <div className="flex flex-col items-center text-center mb-5">
          <div className="w-16 h-16 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200/70 dark:border-red-900/50 flex items-center justify-center text-red-500 mb-4 relative">
            {isOtpConflict ? <FiLock size={28} /> : <FiAlertTriangle size={28} />}
            <span className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 flex items-center justify-center shadow-sm">
              <FcGoogle size={16} />
            </span>
          </div>

          <h1 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white tracking-tight">
            {title}
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-zinc-400 mt-2 leading-relaxed">
            {message}
          </p>
        </div>

        {email && (
          <div className="mb-5 px-3.5 py-2.5 rounded-xl bg-gray-50 dark:bg-zinc-800/70 border border-gray-200/80 dark:border-zinc-700/80 flex items-center justify-center gap-2 text-xs font-semibold text-gray-700 dark:text-zinc-200">
            <FiMail size={14} style={{ color: PORTAL_META.accent }} className="shrink-0" />
            <span className="truncate">{email}</span>
          </div>
        )}

        <div className="space-y-2.5">
          {isRoleMismatch && targetRole?.port ? (
            <a
              href={`http://${window.location.hostname}:${targetRole.port}/signin`}
              className={`w-full h-12 rounded-xl font-bold text-sm text-white bg-gradient-to-r ${PORTAL_META.gradient} flex items-center justify-center gap-2 shadow-md transition-transform hover:scale-[1.01]`}
            >
              <span>Open {targetRole.label} Portal</span>
              <FiExternalLink size={15} />
            </a>
          ) : (
            <motion.button
              type="button"
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => navigate(signinTarget, { replace: true })}
              className={`w-full h-12 rounded-xl font-bold text-sm text-white bg-gradient-to-r ${PORTAL_META.gradient} flex items-center justify-center gap-2 shadow-md cursor-pointer`}
            >
              <FiKey size={15} />
              <span>
                {isOtpConflict ? "Sign In with Email & Password" : "Back to Sign In"}
              </span>
            </motion.button>
          )}

          {isOtpConflict && (
            <button
              type="button"
              onClick={() => navigate("/forgot-password")}
              className="w-full h-11 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800/80 hover:bg-gray-50 dark:hover:bg-zinc-800 text-xs font-bold text-gray-700 dark:text-zinc-200 transition-colors cursor-pointer"
            >
              Forgot Password? Reset via Email OTP
            </button>
          )}

          {isRoleMismatch && (
            <button
              type="button"
              onClick={() => navigate("/signin", { replace: true })}
              className="w-full h-11 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800/80 hover:bg-gray-50 dark:hover:bg-zinc-800 text-xs font-bold text-gray-700 dark:text-zinc-200 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <FiArrowLeft size={14} />
              <span>Back to Delivery Sign In</span>
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
};

export default AuthError;
