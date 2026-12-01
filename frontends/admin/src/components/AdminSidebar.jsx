import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import axios from "axios";
import { AnimatePresence, motion } from "framer-motion";
import {
  FiSun,
  FiMoon,
  FiChevronsLeft,
  FiChevronsRight,
  FiX,
  FiShield,
  FiArrowLeft,
} from "react-icons/fi";
import { MdLogout, MdStorefront, MdOutlineDeliveryDining } from "react-icons/md";
import { FaCrown } from "react-icons/fa6";
import { serverUrl, glassToast } from "../config";
import { setUserData, toggleTheme } from "../redux/userSlice";
import {
  ADMIN_NAV_SECTIONS,
  SHOP_INSPECT_NAV_SECTIONS,
  DELIVERY_INSPECT_NAV_SECTIONS,
} from "../constants/adminNav";
import { getAdminShopStatusMeta } from "../utils/scheduleHelper";

const SIDEBAR_STORAGE_KEY = "vingo_admin_sidebar_collapsed";

const getInspectStatusBadge = (shop) => {
  const meta = getAdminShopStatusMeta(shop);
  return {
    label: meta.isVerified ? meta.verifiedLabel : meta.inspectorLabel,
    dotClass: meta.dotClass,
    pillClass: meta.pillClass,
  };
};

const getDeliveryInspectStatusBadge = (boy) => {
  const status = boy?.deliveryOnboardingStatus || "not_submitted";
  if (status === "verified") {
    const onDuty = boy?.isOnline && boy?.isDutyOnline !== false;
    return {
      label: onDuty ? "Verified • On Duty" : "Verified • Off Duty",
      dotClass: onDuty ? "bg-emerald-500" : "bg-amber-500",
      pillClass:
        "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60",
    };
  }
  if (status === "under_review") {
    return {
      label: "Pending Review",
      dotClass: "bg-amber-500",
      pillClass:
        "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60",
    };
  }
  if (status === "rejected" || status === "suspended") {
    return {
      label: status === "rejected" ? "Rejected" : "Suspended",
      dotClass: "bg-rose-500",
      pillClass:
        "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60",
    };
  }
  return {
    label: "Not Submitted",
    dotClass: "bg-slate-400",
    pillClass:
      "bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 border-slate-200 dark:border-zinc-700",
  };
};

const SidebarBody = ({
  activeKey,
  stats,
  inspectContext,
  isCollapsed,
  onToggleCollapse,
  onNavigateItem,
  onCloseMobile,
  isMobile = false,
  userData,
  theme,
  onToggleTheme,
  onLogout,
  loggingOut,
}) => {
  const collapsed = !isMobile && isCollapsed;
  const userInitial = userData?.fullName
    ? userData.fullName.trim()[0]?.toUpperCase()
    : "A";

  const isInspectMode = Boolean(inspectContext?.active);
  const isDeliveryInspect = inspectContext?.type === "delivery";
  const inspectShop = inspectContext?.shop;
  const inspectOwner = inspectContext?.owner || inspectShop?.owner;
  const inspectRider = inspectContext?.deliveryBoy;
  const inspectStatusMeta = isDeliveryInspect
    ? getDeliveryInspectStatusBadge(inspectRider)
    : getInspectStatusBadge(inspectShop);

  const navSections = isInspectMode
    ? isDeliveryInspect
      ? DELIVERY_INSPECT_NAV_SECTIONS
      : SHOP_INSPECT_NAV_SECTIONS
    : ADMIN_NAV_SECTIONS;
  const currentActiveKey = isInspectMode
    ? inspectContext?.activeTab || "overview"
    : activeKey;
  const currentStats = isInspectMode
    ? isDeliveryInspect
      ? {
          tripsCount: inspectContext?.tripStats?.totalTrips ?? 0,
        }
      : {
          menuCount: inspectShop?.items?.length ?? 0,
          ordersCount: inspectShop?.orderStats?.totalOrders ?? 0,
          ownerShopsCount: inspectContext?.ownerShops?.length ?? 0,
        }
    : stats;

  const backLabel =
    inspectContext?.backLabel ||
    (isDeliveryInspect ? "Back to Delivery Partners" : "Back to All Shops");

  return (
    <div className="flex flex-col h-full w-full select-none">
      <div
        className={`h-[68px] px-4 border-b border-gray-200/80 dark:border-zinc-800/80 flex items-center shrink-0 ${collapsed ? "justify-center" : "justify-between gap-2"
          }`}
      >
        <motion.button
          type="button"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => {
            if (isInspectMode) {
              onCloseMobile?.();
              inspectContext.onExit?.("overview");
            } else {
              onNavigateItem({ id: "overview" });
            }
          }}
          className={`flex items-center gap-2.5 text-left cursor-pointer min-w-0 ${collapsed ? "justify-center" : ""
            }`}
          title="Vingo Admin Command Center"
        >
          <motion.div
            whileHover={{ rotate: -6, scale: 1.06 }}
            transition={{ type: "spring", stiffness: 360, damping: 20 }}
            className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#E23744] to-rose-500 flex items-center justify-center text-white shadow-md shadow-rose-500/25 shrink-0"
          >
            <FaCrown size={18} />
          </motion.div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-black text-lg tracking-tight text-gray-900 dark:text-white leading-none">
                  VINGO
                </span>
                <span className="text-[10px] uppercase font-black px-1.5 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/60 text-[#E23744] dark:text-rose-400 border border-rose-200 dark:border-rose-900/40 leading-none">
                  {isInspectMode ? "Inspect" : "Admin"}
                </span>
              </div>
              <p className="text-[11px] text-gray-500 dark:text-zinc-400 truncate mt-1">
                {isInspectMode
                  ? isDeliveryInspect
                    ? "Rider A–Z Inspector"
                    : "Shop A–Z Inspector"
                  : "HQ Control Center"}
              </p>
            </div>
          )}
        </motion.button>

        {isMobile ? (
          <motion.button
            type="button"
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.94 }}
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="p-2 rounded-xl bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-300 hover:bg-gray-200 dark:hover:bg-zinc-700 transition cursor-pointer shrink-0"
          >
            <FiX size={18} />
          </motion.button>
        ) : (
          !collapsed && (
            <motion.button
              type="button"
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.94 }}
              onClick={onToggleCollapse}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="p-2 rounded-xl text-gray-400 hover:text-gray-700 dark:hover:text-zinc-200 hover:bg-gray-100 dark:hover:bg-zinc-800/80 transition cursor-pointer shrink-0"
            >
              <FiChevronsLeft size={17} />
            </motion.button>
          )
        )}
      </div>

      {collapsed && (
        <div className="px-3 pt-3 flex justify-center shrink-0">
          <motion.button
            type="button"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.94 }}
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            className="w-11 h-9 rounded-xl bg-gray-100/80 dark:bg-zinc-900 border border-gray-200/80 dark:border-zinc-800 text-gray-500 dark:text-zinc-400 hover:text-[#E23744] hover:border-rose-200 dark:hover:border-rose-900/50 flex items-center justify-center transition cursor-pointer"
          >
            <FiChevronsRight size={17} />
          </motion.button>
        </div>
      )}

      {isInspectMode && (
        <div className="px-3 pt-3 space-y-2.5 shrink-0">
          <motion.button
            type="button"
            whileHover={{ x: collapsed ? 0 : -2 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => {
              onCloseMobile?.();
              inspectContext.onExit?.();
            }}
            title={backLabel}
            aria-label={backLabel}
            className={`w-full flex items-center rounded-xl border border-gray-200/80 dark:border-zinc-800 bg-gray-50/90 dark:bg-zinc-900/80 text-gray-700 dark:text-zinc-200 hover:text-[#E23744] dark:hover:text-rose-400 hover:border-rose-200 dark:hover:border-rose-900/50 hover:bg-rose-50/60 dark:hover:bg-rose-950/25 transition cursor-pointer ${collapsed
              ? "justify-center h-10 px-2"
              : "gap-2 px-3 py-2 text-xs font-extrabold"
              }`}
          >
            <FiArrowLeft size={15} className="shrink-0" />
            {!collapsed && <span className="truncate">{backLabel}</span>}
          </motion.button>

          {collapsed ? (
            <div
              className="flex justify-center"
              title={
                isDeliveryInspect
                  ? inspectRider
                    ? `${inspectRider.fullName} (${inspectStatusMeta.label})`
                    : "Inspecting Rider"
                  : inspectShop
                    ? `${inspectShop.name} (${inspectStatusMeta.label})`
                    : inspectOwner?.fullName || "Inspecting Outlet"
              }
            >
              <div className="relative w-10 h-10 rounded-xl overflow-hidden bg-rose-50 dark:bg-rose-950/50 border border-gray-200 dark:border-zinc-700 flex items-center justify-center text-[#E23744]">
                {isDeliveryInspect ? (
                  inspectRider?.deliveryDocuments?.profilePhoto ||
                  inspectRider?.profilePic ? (
                    <img
                      src={
                        inspectRider.deliveryDocuments?.profilePhoto ||
                        inspectRider.profilePic
                      }
                      alt={inspectRider.fullName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <MdOutlineDeliveryDining size={18} />
                  )
                ) : inspectShop?.image ? (
                  <img
                    src={inspectShop.image}
                    alt={inspectShop.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <MdStorefront size={18} />
                )}
                <span
                  className={`absolute bottom-0.5 right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white dark:border-zinc-950 ${inspectStatusMeta.dotClass}`}
                />
              </div>
            </div>
          ) : (
            <div className="p-2.5 rounded-2xl bg-gradient-to-br from-rose-50/80 to-white dark:from-zinc-900 dark:to-zinc-900/60 border border-rose-200/70 dark:border-zinc-800">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="relative w-10 h-10 rounded-xl overflow-hidden bg-rose-100 dark:bg-rose-950/50 border border-gray-200/80 dark:border-zinc-700 flex items-center justify-center text-[#E23744] shrink-0">
                  {isDeliveryInspect ? (
                    inspectRider?.deliveryDocuments?.profilePhoto ||
                    inspectRider?.profilePic ? (
                      <img
                        src={
                          inspectRider.deliveryDocuments?.profilePhoto ||
                          inspectRider.profilePic
                        }
                        alt={inspectRider.fullName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <MdOutlineDeliveryDining size={18} />
                    )
                  ) : inspectShop?.image ? (
                    <img
                      src={inspectShop.image}
                      alt={inspectShop.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <MdStorefront size={18} />
                  )}
                  <span
                    className={`absolute bottom-0.5 right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white dark:border-zinc-900 ${inspectStatusMeta.dotClass}`}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-black text-gray-900 dark:text-white truncate">
                    {isDeliveryInspect
                      ? inspectContext?.loading && !inspectRider
                        ? "Loading rider..."
                        : inspectRider?.fullName || "Delivery Partner"
                      : inspectContext?.loading && !inspectShop
                        ? "Loading outlet..."
                        : inspectShop?.name || inspectOwner?.fullName || "Owner Profile"}
                  </p>
                  <p className="text-[10px] font-medium text-gray-500 dark:text-zinc-400 truncate mt-0.5">
                    {isDeliveryInspect
                      ? [inspectRider?.workZone || inspectRider?.city, inspectRider?.vehicleNumber]
                          .filter(Boolean)
                          .join(" • ") || inspectRider?.email || "Rider Profile"
                      : inspectShop
                        ? [inspectShop.outletName, inspectShop.city]
                            .filter(Boolean)
                            .join(" • ") || "Main Outlet"
                        : inspectOwner?.email || "Inspector Mode"}
                  </p>
                </div>
              </div>
              <div className="mt-2 flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${inspectStatusMeta.pillClass}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${inspectStatusMeta.dotClass}`} />
                  {inspectStatusMeta.label}
                </span>
                {!isDeliveryInspect && inspectOwner?.fullName && inspectShop && (
                  <span className="text-[10px] font-semibold text-gray-400 dark:text-zinc-500 truncate">
                    {inspectOwner.fullName}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      <nav
        aria-label={
          isInspectMode
            ? "Shop inspector sidebar navigation"
            : "Admin sidebar navigation"
        }
        className="flex-1 overflow-y-auto px-3 py-4"
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={isInspectMode ? "inspect-nav" : "admin-nav"}
            initial={{ opacity: 0, x: isInspectMode ? 10 : -10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: isInspectMode ? -10 : 10 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            className="space-y-5"
          >
            {navSections.map((section) => (
              <div key={section.group} className="space-y-1.5">
                {!collapsed ? (
                  <p className="px-3 text-[10px] font-black uppercase tracking-[0.14em] text-gray-400 dark:text-zinc-500">
                    {section.group}
                  </p>
                ) : (
                  <div className="mx-3 border-t border-gray-100 dark:border-zinc-800/80" />
                )}

                <div className="space-y-1">
                  {section.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = currentActiveKey === item.id;
                    const count =
                      item.countKey && currentStats?.[item.countKey] !== undefined
                        ? currentStats[item.countKey]
                        : undefined;
                    const pendingCount =
                      item.pendingKey && currentStats?.[item.pendingKey]
                        ? currentStats[item.pendingKey]
                        : 0;

                    return (
                      <motion.button
                        key={item.id}
                        type="button"
                        whileHover={{ x: collapsed ? 0 : 2 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => {
                          if (isInspectMode) {
                            onCloseMobile?.();
                            inspectContext.onSelectTab?.(item.id);
                          } else {
                            onNavigateItem(item);
                          }
                        }}
                        title={collapsed ? item.label : undefined}
                        aria-current={isActive ? "page" : undefined}
                        className={`group relative w-full flex items-center rounded-xl transition-colors duration-150 cursor-pointer ${collapsed
                          ? "justify-center px-2 py-2.5"
                          : "justify-between gap-2.5 px-3 py-2.5"
                          } ${isActive
                            ? "text-white"
                            : "text-gray-600 dark:text-zinc-300 hover:bg-gray-100/90 dark:hover:bg-zinc-900 hover:text-gray-900 dark:hover:text-white"
                          }`}
                      >
                        {isActive && (
                          <motion.span
                            layoutId={`${isMobile
                              ? "adminSidebarActivePillMobile"
                              : "adminSidebarActivePill"
                            }-${isInspectMode ? "inspect" : "main"}`}
                            transition={{
                              type: "spring",
                              stiffness: 380,
                              damping: 30,
                            }}
                            className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#E23744] to-rose-600 shadow-md shadow-rose-500/20"
                          />
                        )}

                        <div
                          className={`relative z-10 flex items-center min-w-0 ${collapsed ? "justify-center" : "gap-3"
                            }`}
                        >
                          {!collapsed && isActive && (
                            <motion.span
                              initial={{ scaleY: 0.4, opacity: 0 }}
                              animate={{ scaleY: 1, opacity: 1 }}
                              className="w-1 h-4 rounded-full bg-white/90 shrink-0 -ml-1"
                            />
                          )}
                          <span
                            className={`flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-110 ${isActive
                              ? "text-white"
                              : "text-gray-500 dark:text-zinc-400 group-hover:text-[#E23744] dark:group-hover:text-rose-400"
                              }`}
                          >
                            <Icon size={18} />
                          </span>

                          {!collapsed && (
                            <span className="text-[13px] font-bold truncate">
                              {item.label}
                            </span>
                          )}
                        </div>

                        {!collapsed && (
                          <div className="relative z-10 flex items-center gap-1.5 shrink-0">
                            {pendingCount > 0 && (
                              <motion.span
                                initial={{ scale: 0.85, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                className={`px-1.5 py-0.5 rounded-md text-[10px] font-black ${isActive
                                  ? "bg-amber-300 text-amber-950"
                                  : "bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/60"
                                  }`}
                              >
                                {pendingCount}
                              </motion.span>
                            )}
                            {count !== undefined && (
                              <span
                                className={`px-1.5 py-0.5 rounded-md text-[10px] font-black tabular-nums ${isActive
                                  ? "bg-white/20 text-white"
                                  : item.countTone === "rose" && count > 0
                                    ? "bg-rose-50 dark:bg-rose-950/50 text-[#E23744] dark:text-rose-400"
                                    : "bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-400"
                                  }`}
                              >
                                {count}
                              </span>
                            )}
                            {item.badgeText && (
                              <span
                                className={`px-1.5 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider ${isActive
                                  ? "bg-white/20 text-white"
                                  : "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200/70 dark:border-emerald-900/40"
                                  }`}
                              >
                                {item.badgeText}
                              </span>
                            )}
                          </div>
                        )}

                        {collapsed && (pendingCount > 0 || (item.countTone === "rose" && count > 0)) && (
                          <span
                            className={`absolute z-10 top-1.5 right-2 w-2 h-2 rounded-full ring-2 ring-white dark:ring-zinc-950 ${pendingCount > 0 ? "bg-amber-400" : "bg-[#E23744]"
                              }`}
                          />
                        )}
                      </motion.button>
                    );
                  })}
                </div>
              </div>
            ))}
          </motion.div>
        </AnimatePresence>
      </nav>

      <div className="p-3 border-t border-gray-200/80 dark:border-zinc-800/80 space-y-2 shrink-0 bg-gray-50/60 dark:bg-zinc-900/40">
        <motion.button
          type="button"
          whileHover={{ x: collapsed ? 0 : 2 }}
          whileTap={{ scale: 0.98 }}
          onClick={onToggleTheme}
          title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
          className={`w-full flex items-center rounded-xl text-xs font-bold text-gray-600 dark:text-zinc-300 hover:bg-white dark:hover:bg-zinc-800 border border-transparent hover:border-gray-200/80 dark:hover:border-zinc-700/80 transition cursor-pointer ${collapsed ? "justify-center p-2.5" : "justify-between px-3 py-2"
            }`}
        >
          <span className="flex items-center gap-2.5">
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={theme === "dark" ? "sun" : "moon"}
                initial={{ rotate: -35, scale: 0.7, opacity: 0 }}
                animate={{ rotate: 0, scale: 1, opacity: 1 }}
                exit={{ rotate: 35, scale: 0.7, opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="flex items-center justify-center shrink-0"
              >
                {theme === "dark" ? (
                  <FiSun size={16} className="text-amber-400" />
                ) : (
                  <FiMoon size={16} className="text-slate-600" />
                )}
              </motion.span>
            </AnimatePresence>
            {!collapsed && (
              <span>{theme === "dark" ? "Dark Mode" : "Light Mode"}</span>
            )}
          </span>
          {!collapsed && (
            <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md bg-gray-200/70 dark:bg-zinc-800 text-gray-500 dark:text-zinc-400">
              {theme === "dark" ? "On" : "Off"}
            </span>
          )}
        </motion.button>
        <div
          className={`flex items-center rounded-xl bg-white dark:bg-zinc-900 border border-gray-200/80 dark:border-zinc-800 ${collapsed ? "justify-center p-2" : "gap-2.5 p-2.5"
            }`}
          title={collapsed ? `${userData?.fullName || "Admin"} (${userData?.role || "admin"})` : undefined}
        >
          <div className="w-8 h-8 rounded-lg bg-rose-100 dark:bg-rose-950/60 text-[#E23744] dark:text-rose-400 flex items-center justify-center font-black text-xs shrink-0 overflow-hidden">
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
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-gray-900 dark:text-white truncate">
                {userData?.fullName || "Platform Admin"}
              </p>
              <p className="text-[10px] font-semibold text-gray-400 dark:text-zinc-500 flex items-center gap-1 capitalize truncate">
                <FiShield size={10} className="text-[#E23744] shrink-0" />
                <span>{userData?.role || "admin"}</span>
              </p>
            </div>
          )}
        </div>

        <motion.button
          type="button"
          whileHover={{ x: collapsed ? 0 : 2 }}
          whileTap={{ scale: 0.98 }}
          onClick={onLogout}
          disabled={loggingOut}
          title={collapsed ? "Sign Out" : undefined}
          className={`w-full flex items-center rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer disabled:opacity-50 ${collapsed ? "justify-center p-2.5" : "gap-2.5 px-3 py-2"
            }`}
        >
          <MdLogout size={17} className="shrink-0" />
          {!collapsed && <span>{loggingOut ? "Signing out..." : "Sign Out"}</span>}
        </motion.button>
      </div>
    </div>
  );
};

const AdminSidebar = ({
  activeKey,
  onSelectTab,
  stats: statsProp,
  inspectContext = null,
  mobileOpen = false,
  onCloseMobile,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const { userData, theme } = useSelector((state) => state.user);

  const [isCollapsed, setIsCollapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
    } catch {
      return false;
    }
  });
  const [fetchedStats, setFetchedStats] = useState(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const resolvedActiveKey =
    activeKey ||
    (location.pathname.includes("earnings") ? "treasury" : "overview");

  useEffect(() => {
    if (statsProp !== undefined) return;
    let ignore = false;
    const loadStats = async () => {
      try {
        const { data } = await axios.get(`${serverUrl}/api/admin/overview`, {
          withCredentials: true,
        });
        if (!ignore && data?.success && data?.stats) {
          setFetchedStats(data.stats);
        }
      } catch (e) {
        console.log(e);
      }
    };
    loadStats();
    return () => {
      ignore = true;
    };
  }, [statsProp]);

  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        onCloseMobile?.();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const handleToggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch (e){
        console.log(e);
      }
      return next;
    });
  };

  const handleNavigateItem = (item) => {
    onCloseMobile?.();

    if (item.route) {
      if (location.pathname !== item.route) {
        navigate(item.route);
      }
      return;
    }

    if (onSelectTab) {
      onSelectTab(item.id);
      return;
    }

    navigate(
      item.id === "overview" ? "/vingo-owner" : `/vingo-owner?tab=${item.id}`
    );
  };

  const handleLogout = async () => {
    try {
      setLoggingOut(true);
      await axios.get(`${serverUrl}/api/auth/signout`, {
        withCredentials: true,
      });
      dispatch(setUserData(null));
      glassToast("Signed out of Admin Console", "success");
      navigate("/signin");
    } catch (error) {
      console.error("Logout failed:", error);
      glassToast("Failed to sign out. Please try again.", "error");
    } finally {
      setLoggingOut(false);
    }
  };

  const sharedProps = {
    activeKey: resolvedActiveKey,
    stats: statsProp !== undefined ? statsProp : fetchedStats,
    inspectContext,
    isCollapsed,
    onToggleCollapse: handleToggleCollapse,
    onNavigateItem: handleNavigateItem,
    onCloseMobile,
    userData,
    theme,
    onToggleTheme: () => dispatch(toggleTheme()),
    onLogout: handleLogout,
    loggingOut,
  };

  return (
    <>
      <aside
        className={`hidden lg:flex flex-col sticky top-0 h-screen shrink-0 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-xl border-r border-gray-200/80 dark:border-zinc-800/80 shadow-[4px_0_24px_-12px_rgba(15,23,42,0.08)] dark:shadow-none transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] z-30 ${isCollapsed ? "w-[82px]" : "w-[272px]"
          }`}
      >
        <SidebarBody {...sharedProps} />
      </aside>

      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={onCloseMobile}
              className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 340, damping: 34 }}
              className="relative z-10 w-72 max-w-[85vw] h-full bg-white dark:bg-zinc-950 border-r border-gray-200 dark:border-zinc-800 shadow-2xl flex flex-col"
            >
              <SidebarBody {...sharedProps} isMobile />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};

export default AdminSidebar;
