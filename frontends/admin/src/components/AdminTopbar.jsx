import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import {
  FiMenu,
  FiSun,
  FiMoon,
  FiRefreshCw,
  FiChevronDown,
  FiShield,
} from "react-icons/fi";
import { MdLogout, MdOutlineAccountBalanceWallet } from "react-icons/md";
import { FaCrown } from "react-icons/fa6";
import { serverUrl, glassToast } from "../config";
import { setUserData, toggleTheme } from "../redux/userSlice";

const AdminTopbar = ({
  onOpenMobileSidebar,
  icon: SectionIcon = FaCrown,
  title,
  subtitle,
  badgeText = "HQ Owner",
  liveLabel = "Live Real-time",
  leftExtra,
  rightActions,
  onRefresh,
  refreshing = false,
}) => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { userData, theme } = useSelector((state) => state.user);

  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const profileRef = useRef(null);

  useEffect(() => {
    if (!showProfileMenu) return;
    const handleOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setShowProfileMenu(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === "Escape") setShowProfileMenu(false);
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [showProfileMenu]);

  const handleLogout = async () => {
    try {
      await axios.get(`${serverUrl}/api/auth/signout`, {
        withCredentials: true,
      });
      dispatch(setUserData(null));
      setShowProfileMenu(false);
      glassToast("Signed out of Admin Console", "success");
      navigate("/signin");
    } catch (error) {
      console.error("Logout failed:", error);
      glassToast("Failed to sign out. Please try again.", "error");
    }
  };

  const userInitial = userData?.fullName
    ? userData.fullName.trim()[0]?.toUpperCase()
    : "A";

  return (
    <header className="sticky top-0 z-30 h-[68px] w-full bg-white/80 dark:bg-zinc-950/80 backdrop-blur-xl border-b border-slate-200/80 dark:border-zinc-800/80 shadow-[0_4px_24px_-12px_rgba(15,23,42,0.08)] dark:shadow-none transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-full flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          {onOpenMobileSidebar && (
            <motion.button
              type="button"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.94 }}
              onClick={onOpenMobileSidebar}
              aria-label="Open navigation menu"
              className="lg:hidden w-10 h-10 rounded-xl bg-slate-100/90 dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 text-slate-700 dark:text-zinc-200 hover:border-[#E23744]/50 hover:text-[#E23744] flex items-center justify-center transition cursor-pointer shrink-0"
            >
              <FiMenu size={19} />
            </motion.button>
          )}

          {leftExtra}

          <AnimatePresence mode="wait">
            <motion.div
              key={title}
              initial={{ opacity: 0, y: -5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 5 }}
              transition={{ duration: 0.16, ease: "easeOut" }}
              className="flex items-center gap-2.5 sm:gap-3 min-w-0"
            >
              <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-[#E23744] dark:text-rose-400 border border-rose-200/70 dark:border-rose-900/40 hidden sm:flex items-center justify-center shrink-0">
                <SectionIcon size={18} />
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="font-black text-base sm:text-lg tracking-tight text-slate-900 dark:text-white truncate leading-tight">
                    {title}
                  </h1>
                  {badgeText && (
                    <span className="hidden md:inline-flex items-center gap-1 text-[10px] uppercase font-black px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/60 text-[#E23744] dark:text-rose-400 border border-rose-200/80 dark:border-rose-900/40 shrink-0">
                      <FiShield size={10} />
                      {badgeText}
                    </span>
                  )}
                </div>
                {subtitle && (
                  <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400 hidden sm:block truncate">
                    {subtitle}
                  </p>
                )}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {liveLabel && (
            <div className="hidden xl:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200/80 dark:border-emerald-900/40 text-xs font-bold">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>{liveLabel}</span>
            </div>
          )}

          {rightActions}

          {onRefresh && (
            <motion.button
              type="button"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.94 }}
              onClick={onRefresh}
              disabled={refreshing}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-slate-100/90 dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 hover:bg-slate-200/70 dark:hover:bg-zinc-800 flex items-center justify-center transition cursor-pointer disabled:opacity-60"
              title="Refresh"
              aria-label="Refresh"
            >
              <FiRefreshCw
                size={16}
                className={refreshing ? "animate-spin text-[#E23744]" : ""}
              />
            </motion.button>
          )}

          <div className="relative pl-1 border-l border-slate-200/80 dark:border-zinc-800" ref={profileRef}>
            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => setShowProfileMenu((prev) => !prev)}
              className="h-9 sm:h-10 rounded-xl bg-slate-100/90 dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 hover:border-[#E23744]/50 p-1 sm:pr-2.5 flex items-center gap-2 transition cursor-pointer"
            >
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-rose-100 dark:bg-rose-950/60 text-[#E23744] dark:text-rose-400 flex items-center justify-center font-black text-xs overflow-hidden shrink-0">
                {userData?.profilePic ? (
                  <img
                    src={userData.profilePic}
                    alt={userData.fullName || "Admin"}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  userInitial
                )}
              </div>
              <span className="hidden md:block text-xs font-bold text-slate-800 dark:text-zinc-100 max-w-[96px] truncate">
                {userData?.fullName?.split(" ")[0] || "Admin"}
              </span>
              <FiChevronDown
                size={13}
                className={`hidden md:block text-slate-400 transition-transform duration-200 ${showProfileMenu ? "rotate-180 text-[#E23744]" : ""
                  }`}
              />
            </motion.button>

            <AnimatePresence>
              {showProfileMenu && (
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.96 }}
                  transition={{ duration: 0.16, ease: "easeOut" }}
                  className="absolute right-0 top-13 w-64 bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-2xl shadow-2xl overflow-hidden z-50"
                >
                  <div className="px-4 py-3.5 bg-gradient-to-r from-rose-50/80 to-amber-50/40 dark:from-zinc-800/80 dark:to-zinc-900 border-b border-slate-100 dark:border-zinc-800">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                      Signed in as
                    </p>
                    <p className="text-sm font-black text-slate-900 dark:text-white truncate mt-0.5">
                      {userData?.fullName || "Platform Admin"}
                    </p>
                    <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-md bg-rose-100 dark:bg-rose-950/60 text-[#E23744] dark:text-rose-400 text-[10px] font-extrabold uppercase tracking-wider">
                      <FiShield size={10} /> {userData?.role || "admin"}
                    </span>
                  </div>

                  <div className="p-2 space-y-1">
                    <motion.button
                      whileHover="hover"
                      whileTap={{ scale: 0.98 }}
                      onClick={() => dispatch(toggleTheme())}
                      aria-label="Toggle dark mode"
                      title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
                      className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all text-xs font-medium text-slate-700 dark:text-zinc-200 cursor-pointer hover:bg-slate-100/80 dark:hover:bg-zinc-800"
                    >
                      <motion.div
                        key={theme}
                        initial={{ rotate: -30, opacity: 0, scale: 0.8 }}
                        animate={{ rotate: 0, opacity: 1, scale: 1 }}
                        variants={{
                          hover: {
                            rotate: theme === "dark" ? 45 : -20,
                            scale: 1.15,
                          },
                        }}
                        transition={{
                          type: "spring",
                          stiffness: 260,
                          damping: 16,
                        }}
                        className="flex items-center justify-center text-lg"
                      >
                        {theme === "dark" ? (
                          <FiSun className="text-amber-400" />
                        ) : (
                          <FiMoon className="text-blue-700" />
                        )}
                      </motion.div>
                      <span>{theme === "dark" ? "Dark Mode" : "Light Mode"}</span>
                    </motion.button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowProfileMenu(false);
                        navigate("/vingo-owner");
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                    >
                      <FaCrown size={14} className="text-[#E23744]" />
                      <span>Control Center</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowProfileMenu(false);
                        navigate("/vingo-earnings");
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 transition cursor-pointer"
                    >
                      <MdOutlineAccountBalanceWallet size={15} />
                      <span>Platform Treasury</span>
                    </button>

                    <div className="pt-1 mt-1 border-t border-slate-100 dark:border-zinc-800">
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition cursor-pointer"
                      >
                        <MdLogout size={15} />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </header>
  );
};

export default AdminTopbar;
