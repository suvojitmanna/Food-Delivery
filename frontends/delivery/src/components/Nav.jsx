import axios from "axios";
import { useEffect, useRef, useState } from "react";
import { MdLogout, MdOutlineAccountBalanceWallet } from "react-icons/md";
import { RiEBike2Fill } from "react-icons/ri";
import { FiSun, FiMoon, FiShield, FiChevronDown } from "react-icons/fi";
import { AnimatePresence, motion } from "framer-motion";
import { useDispatch, useSelector } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import { serverUrl } from "../config";
import { setUserData, toggleTheme } from "../redux/userSlice";

const Nav = () => {
  const { userData, theme } = useSelector((state) => state.user);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [showMenu, setShowMenu] = useState(false);
  const [failedAvatarSrc, setFailedAvatarSrc] = useState("");
  const menuRef = useRef(null);

  const riderPhoto =
    userData?.deliveryDocuments?.profilePhoto || userData?.profilePic || "";
  const showAvatarImg = Boolean(riderPhoto && riderPhoto !== failedAvatarSrc);

  const onboardingStatus = userData?.deliveryOnboardingStatus || "not_submitted";
  const isVerified = onboardingStatus === "verified";
  const isDutyOnline = isVerified && userData?.isDutyOnline !== false;

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setShowMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = async () => {
    try {
      await axios.get(`${serverUrl}/api/auth/signout`, {
        withCredentials: true,
      });
      dispatch(setUserData(null));
      navigate("/signin");
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const getInitials = (name) => {
    if (!name) return "DP";
    return name
      .split(" ")
      .filter(Boolean)
      .map((w) => w[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
  };

  const navItems = [
    { label: "Orders", path: "/", icon: RiEBike2Fill },
    { label: "Earnings", path: "/delivery-earnings", icon: MdOutlineAccountBalanceWallet },
    { label: "Partner ID", path: "/partner-registration", icon: FiShield },
  ];

  return (
    <header className="fixed top-0 inset-x-0 z-50 h-16 sm:h-[70px] bg-white/95 dark:bg-zinc-950/95 backdrop-blur-xl border-b border-gray-200/80 dark:border-zinc-800 transition-colors">
      <div className="max-w-5xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate("/")}
          className="flex items-center gap-2.5 cursor-pointer group"
        >
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-[#E23744] text-white flex items-center justify-center shadow-md shadow-rose-500/20 group-hover:scale-105 transition-transform">
            <RiEBike2Fill size={20} />
          </div>
          <div className="text-left">
            <div className="flex items-center gap-1.5">
              <span className="text-base sm:text-lg font-black tracking-tight text-gray-900 dark:text-white leading-none">
                Vingo
              </span>
              <span className="text-[10px] font-black uppercase tracking-widest bg-rose-50 dark:bg-rose-950/50 text-[#E23744] px-2 py-0.5 rounded-md border border-rose-200/70 dark:border-rose-900/50">
                Partner
              </span>
            </div>
            <p className="text-[10px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider mt-0.5 hidden sm:block">
              Delivery Fleet App
            </p>
          </div>
        </button>

        <nav className="hidden md:flex items-center gap-1.5 bg-gray-100/80 dark:bg-zinc-900 p-1 rounded-2xl border border-gray-200/60 dark:border-zinc-800">
          {navItems.map((item) => {
            const active = location.pathname === item.path;
            const Icon = item.icon;
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => navigate(item.path)}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${active
                    ? "bg-white dark:bg-zinc-800 text-[#E23744] shadow-xs"
                    : "text-gray-600 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-white"
                  }`}
              >
                <Icon size={14} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 sm:gap-2.5">
          {isVerified ? (
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black uppercase tracking-wider border ${isDutyOnline
                  ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/50"
                  : "bg-gray-100 dark:bg-zinc-900 text-gray-600 dark:text-zinc-400 border-gray-200 dark:border-zinc-800"
                }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${isDutyOnline ? "bg-emerald-500 animate-pulse" : "bg-gray-400"
                  }`}
              />
              {isDutyOnline ? "On Duty" : "Off Duty"}
            </span>
          ) : (
            <button
              type="button"
              onClick={() => navigate("/partner-registration")}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800/50 cursor-pointer"
            >
              <FiShield size={11} />
              {onboardingStatus === "under_review" ? "KYC Review" : "Verify KYC"}
            </button>
          )}

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setShowMenu((prev) => !prev)}
              className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-2xl bg-gray-100 dark:bg-zinc-900 border border-gray-200/80 dark:border-zinc-800 hover:border-[#E23744]/40 transition cursor-pointer"
            >
              <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-[#E23744] to-rose-600 text-white text-xs font-black flex items-center justify-center shrink-0 overflow-hidden">
                {showAvatarImg ? (
                  <img
                    src={riderPhoto}
                    alt={userData?.fullName || "Rider"}
                    onError={() => setFailedAvatarSrc(riderPhoto)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  getInitials(userData?.fullName)
                )}
              </div>
              <span className="hidden sm:block text-xs font-bold text-gray-800 dark:text-zinc-200 max-w-[100px] truncate">
                {userData?.fullName?.split(" ")[0] || "Rider"}
              </span>
              <FiChevronDown
                size={13}
                className={`text-gray-500 transition-transform ${showMenu ? "rotate-180" : ""
                  }`}
              />
            </button>

            <AnimatePresence>
              {showMenu && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.96 }}
                  transition={{ duration: 0.15 }}
                  className="absolute right-0 mt-2 w-64 bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl border border-gray-200/80 dark:border-zinc-800 p-2 z-50"
                >
                  <div className="px-3 py-2.5 border-b border-gray-100 dark:border-zinc-800 mb-1.5">
                    <p className="text-sm font-black text-gray-900 dark:text-white truncate">
                      {userData?.fullName || "Delivery Partner"}
                    </p>
                    <p className="text-[11px] font-medium text-gray-500 dark:text-zinc-400 truncate">
                      {userData?.mobile || userData?.email}
                    </p>
                  </div>
                  <motion.button
                    whileHover="hover"
                    whileTap={{ scale: 0.98 }}
                    onClick={() => dispatch(toggleTheme())}
                    aria-label="Toggle dark mode"
                    title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
                    className="w-full flex items-center gap-3 px-3 py-3 rounded-2xl transition-all text-xs font-medium text-slate-700 dark:text-zinc-200 cursor-pointer hover:bg-slate-100/80 dark:hover:bg-zinc-800"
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
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.path}
                        type="button"
                        onClick={() => {
                          setShowMenu(false);
                          navigate(item.path);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold text-gray-700 dark:text-zinc-200 hover:bg-gray-50 dark:hover:bg-zinc-800 transition cursor-pointer"
                      >
                        <Icon size={16} className="text-[#E23744]" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}

                  <div className="my-1.5 border-t border-gray-100 dark:border-zinc-800" />

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-black text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition cursor-pointer"
                  >
                    <MdLogout size={16} />
                    <span>Sign Out</span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Nav;
