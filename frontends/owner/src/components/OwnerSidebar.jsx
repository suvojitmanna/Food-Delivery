import { useState, useMemo, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import {
  FiLayers,
  FiPlusCircle,
  FiBarChart2,
  FiDollarSign,
  FiTag,
  FiSliders,
  FiPlusSquare,
  FiChevronsLeft,
  FiChevronsRight,
  FiChevronDown,
  FiCheck,
  FiSun,
  FiMoon,
  FiX,
  FiPlus,
} from "react-icons/fi";
import {
  MdOutlineDeliveryDining,
  MdSoupKitchen,
  MdStorefront,
  MdLogout,
} from "react-icons/md";
import { FaStore, FaGear } from "react-icons/fa6";
import { FaUserCircle } from "react-icons/fa";
import { TbReceipt2 } from "react-icons/tb";
import { serverUrl, glassToast } from "../config";
import { setUserData, toggleTheme } from "../redux/userSlice";
import { switchActiveShop } from "../redux/ownerSlice";

const getInitials = (name) => {
  if (!name) return "VP";
  return name
    .split(" ")
    .filter(Boolean)
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
};

const SidebarNavBody = ({
  collapsed,
  isMobile = false,
  onToggleCollapse,
  onCloseMobile,
  onOpenAccountModal,
  onOpenCouponModal,
}) => {
  const { userData, myOrders, theme } = useSelector((state) => state.user);
  const { myShopData, myShops } = useSelector((state) => state.owner);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  const [outletMenuOpen, setOutletMenuOpen] = useState(false);
  const outletMenuRef = useRef(null);

  const isCompact = !isMobile && collapsed;

  const shopsList = useMemo(() => {
    if (Array.isArray(myShops) && myShops.length > 0) return myShops;
    return myShopData ? [myShopData] : [];
  }, [myShops, myShopData]);

  const activeShopId = myShopData?._id?.toString();

  const pendingIncomingCount = useMemo(() => {
    if (!Array.isArray(myOrders) || !activeShopId) return 0;
    let count = 0;
    myOrders.forEach((order) => {
      order.shopOrders?.forEach((so) => {
        const soShopId = (so.shop?._id || so.shop)?.toString();
        if (
          soShopId === activeShopId &&
          (so.status === "pending" || so.status === "placed")
        ) {
          count += 1;
        }
      });
    });
    return count;
  }, [myOrders, activeShopId]);

  const allPendingOrdersCount = useMemo(() => {
    if (!Array.isArray(myOrders)) return 0;
    return myOrders.filter(
      (order) =>
        order.status?.toLowerCase() === "pending" ||
        order.shopOrders?.some((so) => {
          const st = so.status?.toLowerCase();
          return st === "pending" || st === "placed";
        })
    ).length;
  }, [myOrders]);

  const unavailableItemsCount = useMemo(() => {
    const items = myShopData?.items || [];
    return items.filter((item) => item.isAvailable === false).length;
  }, [myShopData?.items]);

  const totalItemsCount = myShopData?.items?.length || 0;

  const isActiveShopVerified = !["draft", "under_review", "rejected"].includes(
    myShopData?.onboardingStatus
  );
  const isActiveShopOpen = isActiveShopVerified && myShopData?.isOpen !== false;

  useEffect(() => {
    if (!outletMenuOpen) return;
    const handleOutsideClick = (e) => {
      if (outletMenuRef.current && !outletMenuRef.current.contains(e.target)) {
        setOutletMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [outletMenuOpen]);

  const searchParams = new URLSearchParams(location.search);
  const rawTab = searchParams.get("tab");
  const currentTab = rawTab || "orders";
  const currentMode = searchParams.get("mode");
  const pathname = location.pathname;

  const navSections = useMemo(
    () => [
      {
        title: "Kitchen & Orders",
        items: [
          {
            id: "kds",
            label: "Live Orders (KDS)",
            icon: MdSoupKitchen,
            to: "/?tab=orders",
            isActive:
              pathname === "/" && (!rawTab || currentTab === "orders"),
            badge: pendingIncomingCount > 0 ? pendingIncomingCount : null,
            badgeTone: "urgent",
          },
          {
            id: "orders",
            label: "Store Orders",
            icon: TbReceipt2,
            to: "/my-order",
            isActive:
              pathname === "/my-order" ||
              pathname === "/my-orders" ||
              pathname.startsWith("/track-order"),
            badge: allPendingOrdersCount > 0 ? allPendingOrdersCount : null,
            badgeTone: "warm",
          },
        ],
      },
      {
        title: "Menu & Catalog",
        items: [
          {
            id: "menu",
            label: "Menu & Stock",
            icon: FiLayers,
            to: "/?tab=menu",
            isActive: pathname === "/" && currentTab === "menu",
            badge:
              unavailableItemsCount > 0
                ? `${unavailableItemsCount} off`
                : totalItemsCount > 0
                  ? totalItemsCount
                  : null,
            badgeTone: unavailableItemsCount > 0 ? "danger" : "neutral",
          },
          {
            id: "add-item",
            label: "Add New Dish",
            icon: FiPlusCircle,
            to: "/add-item",
            requiresShop: true,
            isActive: pathname === "/add-item",
          },
        ],
      },
      {
        title: "Outlets & Growth",
        items: [
          {
            id: "outlets",
            label: "All Outlets",
            icon: MdStorefront,
            to: "/?tab=outlets",
            isActive: pathname === "/" && currentTab === "outlets",
            badge: shopsList.length > 0 ? shopsList.length : null,
            badgeTone: "neutral",
          },
          {
            id: "analytics",
            label: "Operations & KPIs",
            icon: FiBarChart2,
            to: "/?tab=analytics",
            isActive: pathname === "/" && currentTab === "analytics",
          },
          {
            id: "coupons",
            label: "Offers & Coupons",
            icon: FiTag,
            action: "coupons",
            requiresShop: true,
            isActive: false,
          },
          {
            id: "earnings",
            label: "Earnings & Payouts",
            icon: FiDollarSign,
            to: myShopData?._id
              ? `/shop-earnings?shopId=${myShopData._id}`
              : "/shop-earnings",
            isActive: pathname === "/shop-earnings",
            accent: "emerald",
          },
        ],
      },
      {
        title: "Store Settings",
        items: [
          ...(myShopData
            ? [
                {
                  id: "edit-shop",
                  label: "Outlet Settings",
                  icon: FiSliders,
                  to: `/create-edit-shop?mode=edit&shopId=${myShopData._id}`,
                  isActive:
                    pathname === "/create-edit-shop" && currentMode !== "new",
                },
              ]
            : []),
          {
            id: "new-shop",
            label: myShopData ? "Register New Outlet" : "Register Restaurant",
            icon: FiPlusSquare,
            to: "/create-edit-shop?mode=new",
            isActive:
              pathname === "/create-edit-shop" &&
              (currentMode === "new" || !myShopData),
          },
        ],
      },
    ],
    [
      pathname,
      rawTab,
      currentTab,
      currentMode,
      pendingIncomingCount,
      allPendingOrdersCount,
      unavailableItemsCount,
      totalItemsCount,
      shopsList.length,
      myShopData,
    ]
  );

  const handleNavClick = (item) => {
    setOutletMenuOpen(false);
    if (item.requiresShop && !myShopData) {
      glassToast("Register your restaurant outlet first", "error");
      navigate("/create-edit-shop?mode=new");
      if (isMobile && onCloseMobile) onCloseMobile();
      return;
    }

    if (item.action === "coupons") {
      if (onOpenCouponModal) onOpenCouponModal();
      if (isMobile && onCloseMobile) onCloseMobile();
      return;
    }

    if (item.to) {
      navigate(item.to);
    }
    if (isMobile && onCloseMobile) onCloseMobile();
  };

  const handleLogout = async () => {
    try {
      await axios.get(`${serverUrl}/api/auth/signout`, {
        withCredentials: true,
      });
      dispatch(setUserData(null));
      if (isMobile && onCloseMobile) onCloseMobile();
      navigate("/signin");
    } catch (error) {
      console.error("Logout failed:", error);
      glassToast("Failed to logout", "error");
    }
  };

  const getBadgeClasses = (tone, isActive) => {
    if (isActive) {
      return "bg-white text-[#ff4d2d] shadow-xs";
    }
    switch (tone) {
      case "urgent":
        return "bg-[#ff4d2d] text-white animate-pulse shadow-xs";
      case "warm":
        return "bg-orange-100 dark:bg-orange-950/60 text-[#ff4d2d] border border-orange-200/70 dark:border-orange-900/50";
      case "danger":
        return "bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400";
      case "neutral":
      default:
        return "bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300";
    }
  };

  return (
    <div className="flex flex-col h-full w-full">
      {/* Top Brand Header */}
      <div
        className={`h-16 shrink-0 flex items-center border-b border-slate-200/70 dark:border-zinc-800/80 ${
          isCompact ? "justify-center px-2" : "justify-between px-4"
        }`}
      >
        <motion.button
          type="button"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => {
            navigate("/");
            if (isMobile && onCloseMobile) onCloseMobile();
          }}
          className="flex items-center gap-2.5 cursor-pointer group min-w-0"
          title="Vingo Partner Studio"
        >
          <motion.div
            whileHover={{ rotate: -6, scale: 1.06 }}
            transition={{ type: "spring", stiffness: 360, damping: 20 }}
            className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#ff4d2d] to-rose-600 flex items-center justify-center shadow-md shadow-orange-500/20 dark:shadow-none shrink-0"
          >
            <MdOutlineDeliveryDining className="text-white text-xl" />
          </motion.div>
          {!isCompact && (
            <div className="flex items-baseline gap-1.5 truncate">
              <span className="text-[#E23744] italic font-black text-2xl tracking-tighter">
                Vingo
              </span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-orange-50 dark:bg-orange-950/50 border border-orange-200/70 dark:border-orange-900/50 text-[10px] font-extrabold uppercase tracking-wider text-[#ff4d2d]">
                Partner
              </span>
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
            className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-zinc-900 text-slate-500 dark:text-zinc-400 hover:text-[#ff4d2d] flex items-center justify-center transition cursor-pointer shrink-0"
          >
            <FiX size={17} />
          </motion.button>
        ) : (
          !isCompact && (
            <motion.button
              type="button"
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.94 }}
              onClick={onToggleCollapse}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="w-8 h-8 rounded-xl bg-slate-100/80 dark:bg-zinc-900 border border-slate-200/70 dark:border-zinc-800 text-slate-500 dark:text-zinc-400 hover:text-[#ff4d2d] hover:border-[#ff4d2d]/40 flex items-center justify-center transition cursor-pointer shrink-0"
            >
              <FiChevronsLeft size={15} />
            </motion.button>
          )
        )}
      </div>

      {/* Expand button when desktop sidebar is collapsed */}
      {isCompact && (
        <div className="px-3 pt-2.5 flex justify-center">
          <motion.button
            type="button"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.94 }}
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            className="w-10 h-8 rounded-xl bg-slate-100/80 dark:bg-zinc-900 border border-slate-200/70 dark:border-zinc-800 text-slate-500 dark:text-zinc-400 hover:text-[#ff4d2d] hover:border-[#ff4d2d]/40 flex items-center justify-center transition cursor-pointer"
          >
            <FiChevronsRight size={15} />
          </motion.button>
        </div>
      )}

      {/* Active Kitchen Switcher Card */}
      <div className="px-3 pt-3 pb-1 relative shrink-0" ref={outletMenuRef}>
        {myShopData ? (
          <>
            <button
              type="button"
              onClick={() => setOutletMenuOpen((prev) => !prev)}
              title={
                isCompact
                  ? `${myShopData.name} (${myShopData.outletName || myShopData.city || "Branch"})`
                  : "Switch active restaurant outlet"
              }
              className={`w-full flex items-center rounded-2xl border transition-all cursor-pointer ${
                isCompact ? "justify-center p-2" : "justify-between gap-2.5 p-2.5"
              } ${
                outletMenuOpen
                  ? "bg-orange-50/90 dark:bg-orange-950/30 border-[#ff4d2d]/50 shadow-xs"
                  : "bg-slate-50/90 dark:bg-zinc-900/80 border-slate-200/80 dark:border-zinc-800 hover:border-orange-300 dark:hover:border-zinc-700"
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="relative w-9 h-9 rounded-xl overflow-hidden bg-white dark:bg-zinc-800 border border-slate-200/80 dark:border-zinc-700 shrink-0 flex items-center justify-center">
                  {myShopData.image ? (
                    <img
                      src={myShopData.image}
                      alt={myShopData.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <FaStore size={14} className="text-[#ff4d2d]" />
                  )}
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white dark:border-zinc-900 ${
                      !isActiveShopVerified
                        ? "bg-amber-500"
                        : isActiveShopOpen
                          ? "bg-emerald-500"
                          : "bg-rose-500"
                    }`}
                  />
                </div>

                {!isCompact && (
                  <div className="min-w-0 text-left">
                    <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate leading-tight">
                      {myShopData.name}
                    </p>
                    <p className="text-[10px] font-semibold text-slate-500 dark:text-zinc-400 truncate mt-0.5 flex items-center gap-1">
                      <span
                        className={
                          !isActiveShopVerified
                            ? "text-amber-600 dark:text-amber-400 font-bold"
                            : isActiveShopOpen
                              ? "text-emerald-600 dark:text-emerald-400 font-bold"
                              : "text-rose-600 dark:text-rose-400 font-bold"
                        }
                      >
                        {!isActiveShopVerified
                          ? myShopData.onboardingStatus === "rejected"
                            ? "Rejected"
                            : "Pending"
                          : isActiveShopOpen
                            ? "Online"
                            : "Paused"}
                      </span>
                      <span>·</span>
                      <span className="truncate">
                        {myShopData.outletName || myShopData.city || "Main"}
                      </span>
                    </p>
                  </div>
                )}
              </div>

              {!isCompact && (
                <FiChevronDown
                  size={14}
                  className={`text-slate-400 shrink-0 transition-transform ${
                    outletMenuOpen ? "rotate-180 text-[#ff4d2d]" : ""
                  }`}
                />
              )}
            </button>

            <AnimatePresence>
              {outletMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.97 }}
                  transition={{ duration: 0.15 }}
                  className={
                    isCompact
                      ? "fixed left-[84px] top-[76px] w-72 bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl border border-slate-200/80 dark:border-zinc-800 p-2 z-50"
                      : "mt-2 w-full bg-white dark:bg-zinc-900 rounded-2xl shadow-xl border border-slate-200/80 dark:border-zinc-800 p-2 z-50"
                  }
                >
                  <div className="px-2 py-1 flex items-center justify-between">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                      Kitchens ({shopsList.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setOutletMenuOpen(false);
                        navigate("/create-edit-shop?mode=new");
                        if (isMobile && onCloseMobile) onCloseMobile();
                      }}
                      className="text-[11px] font-bold text-[#ff4d2d] hover:underline flex items-center gap-0.5 cursor-pointer"
                    >
                      <FiPlus size={11} /> Add
                    </button>
                  </div>

                  <div className="max-h-52 overflow-y-auto space-y-1 mt-1">
                    {shopsList.map((shop) => {
                      const isCurrent = shop._id?.toString() === activeShopId;
                      const shopOpen = shop.isOpen !== false;
                      return (
                        <button
                          key={shop._id}
                          type="button"
                          onClick={() => {
                            dispatch(switchActiveShop(shop._id));
                            setOutletMenuOpen(false);
                            glassToast(
                              `Active kitchen: ${shop.name} (${shop.city || "Branch"})`,
                              "success"
                            );
                          }}
                          className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-xl text-left transition cursor-pointer ${
                            isCurrent
                              ? "bg-orange-50 dark:bg-orange-950/40 text-[#ff4d2d] border border-orange-200/70 dark:border-orange-900/50"
                              : "hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200"
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                shopOpen ? "bg-emerald-500" : "bg-rose-500"
                              }`}
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-bold truncate">
                                {shop.name}
                              </p>
                              <p className="text-[10px] text-slate-500 dark:text-zinc-400 truncate">
                                {shop.outletName || shop.city || "Branch"}
                              </p>
                            </div>
                          </div>
                          {isCurrent && (
                            <FiCheck size={13} className="shrink-0 text-[#ff4d2d]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </>
        ) : (
          <button
            type="button"
            onClick={() => {
              navigate("/create-edit-shop");
              if (isMobile && onCloseMobile) onCloseMobile();
            }}
            title="Setup Your Restaurant"
            className={`w-full flex items-center rounded-2xl bg-gradient-to-r from-[#ff4d2d] to-orange-500 text-white shadow-sm shadow-orange-500/20 hover:from-[#e83e1f] hover:to-orange-600 transition cursor-pointer ${
              isCompact ? "justify-center p-2.5" : "gap-2.5 p-3"
            }`}
          >
            <FiPlusCircle size={17} className="shrink-0" />
            {!isCompact && (
              <div className="text-left min-w-0">
                <p className="text-xs font-extrabold truncate">Setup Kitchen</p>
                <p className="text-[10px] text-orange-100 truncate">
                  Register your restaurant
                </p>
              </div>
            )}
          </button>
        )}
      </div>

      {/* Navigation Sections */}
      <nav
        aria-label="Restaurant owner navigation"
        className="flex-1 overflow-y-auto px-3 py-3 space-y-5"
      >
        {navSections.map((section) => (
          <div key={section.title} className="space-y-1">
            {!isCompact ? (
              <p className="px-2.5 pb-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-slate-400 dark:text-zinc-500">
                {section.title}
              </p>
            ) : (
              <div className="mx-2 my-1 border-t border-slate-200/70 dark:border-zinc-800/80" />
            )}

            <div className="space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon;
                const isEmerald = item.accent === "emerald";
                const pillClass = isEmerald
                  ? "bg-gradient-to-r from-emerald-600 to-teal-600 shadow-md shadow-emerald-500/20"
                  : "bg-gradient-to-r from-[#ff4d2d] to-[#E23744] shadow-md shadow-orange-500/20";
                const inactiveClass = isEmerald
                  ? "text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50/80 dark:hover:bg-emerald-950/30"
                  : "text-slate-600 dark:text-zinc-300 hover:bg-slate-100/90 dark:hover:bg-zinc-900 hover:text-slate-900 dark:hover:text-white";

                return (
                  <motion.button
                    key={item.id}
                    type="button"
                    whileHover={{ x: isCompact ? 0 : 2 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => handleNavClick(item)}
                    title={isCompact ? item.label : undefined}
                    aria-current={item.isActive ? "page" : undefined}
                    className={`relative w-full flex items-center rounded-xl transition-colors duration-150 cursor-pointer group ${
                      isCompact
                        ? "justify-center h-11 px-2"
                        : "justify-between gap-2.5 px-3 py-2.5"
                    } ${item.isActive ? "text-white" : inactiveClass}`}
                  >
                    {item.isActive && (
                      <motion.span
                        layoutId={
                          isMobile
                            ? "ownerSidebarActivePillMobile"
                            : "ownerSidebarActivePill"
                        }
                        transition={{
                          type: "spring",
                          stiffness: 380,
                          damping: 30,
                        }}
                        className={`absolute inset-0 rounded-xl ${pillClass}`}
                      />
                    )}

                    <div className="relative z-10 flex items-center gap-3 min-w-0">
                      {!isCompact && item.isActive && (
                        <motion.span
                          initial={{ scaleY: 0.4, opacity: 0 }}
                          animate={{ scaleY: 1, opacity: 1 }}
                          className="w-1 h-4 rounded-full bg-white/90 shrink-0 -ml-1"
                        />
                      )}
                      <Icon
                        size={18}
                        className={`shrink-0 transition-transform duration-150 group-hover:scale-110 ${
                          item.isActive
                            ? "text-white"
                            : isEmerald
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-slate-400 dark:text-zinc-400 group-hover:text-[#ff4d2d]"
                        }`}
                      />
                      {!isCompact && (
                        <span className="text-xs font-bold truncate">
                          {item.label}
                        </span>
                      )}
                    </div>

                    {!isCompact &&
                      item.badge !== null &&
                      item.badge !== undefined && (
                        <motion.span
                          initial={{ scale: 0.85, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          className={`relative z-10 px-2 py-0.5 rounded-full text-[10px] font-black tabular-nums shrink-0 ${getBadgeClasses(
                            item.badgeTone,
                            item.isActive
                          )}`}
                        >
                          {item.badge}
                        </motion.span>
                      )}

                    {isCompact &&
                      item.badge !== null &&
                      item.badge !== undefined && (
                        <span
                          className={`absolute z-10 top-1.5 right-1.5 w-2 h-2 rounded-full ring-2 ring-white dark:ring-zinc-950 ${
                            item.badgeTone === "urgent"
                              ? "bg-[#ff4d2d] animate-ping"
                              : item.badgeTone === "danger"
                                ? "bg-rose-500"
                                : "bg-orange-400"
                          }`}
                        />
                      )}
                  </motion.button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom Utility & Partner Account Footer */}
      <div className="shrink-0 border-t border-slate-200/80 dark:border-zinc-800/80 p-3 space-y-1.5 bg-slate-50/50 dark:bg-zinc-950/60">
        <motion.button
          type="button"
          whileHover={{ x: isCompact ? 0 : 2 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => {
            if (onOpenAccountModal) onOpenAccountModal();
            if (isMobile && onCloseMobile) onCloseMobile();
          }}
          title={isCompact ? "Account Settings" : undefined}
          className={`w-full flex items-center rounded-xl text-xs font-semibold text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-900 hover:text-slate-900 dark:hover:text-white transition cursor-pointer ${
            isCompact ? "justify-center h-10 px-2" : "gap-3 px-3 py-2"
          }`}
        >
          <FaGear size={15} className="text-slate-400 dark:text-zinc-400 shrink-0" />
          {!isCompact && <span>Account Settings</span>}
        </motion.button>

        <motion.button
          type="button"
          whileHover={{ x: isCompact ? 0 : 2 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => dispatch(toggleTheme())}
          aria-label="Toggle dark mode"
          title={
            theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"
          }
          className={`w-full flex items-center rounded-xl text-xs font-semibold text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-900 hover:text-slate-900 dark:hover:text-white transition cursor-pointer ${
            isCompact ? "justify-center h-10 px-2" : "justify-between px-3 py-2"
          }`}
        >
          <span className="flex items-center gap-3">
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
                  <FiMoon size={16} className="text-slate-500" />
                )}
              </motion.span>
            </AnimatePresence>
            {!isCompact && (
              <span>{theme === "dark" ? "Light Mode" : "Dark Mode"}</span>
            )}
          </span>
          {!isCompact && (
            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-200/70 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400">
              {theme === "dark" ? "Dark" : "Light"}
            </span>
          )}
        </motion.button>

        <div
          className={`pt-2 mt-1 border-t border-slate-200/70 dark:border-zinc-800/80 flex items-center ${
            isCompact ? "flex-col gap-2" : "justify-between gap-2"
          }`}
        >
          <div
            className={`flex items-center gap-2.5 min-w-0 ${
              isCompact ? "justify-center" : ""
            }`}
            title={userData?.fullName || "Partner"}
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-slate-100 to-slate-200 dark:from-zinc-800 dark:to-zinc-700 border border-slate-200 dark:border-zinc-700 overflow-hidden flex items-center justify-center shrink-0">
              {userData?.profilePic ? (
                <img
                  src={userData.profilePic}
                  alt={userData.fullName || "Partner"}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : userData?.fullName ? (
                <span className="text-xs font-extrabold text-slate-700 dark:text-zinc-200">
                  {getInitials(userData.fullName)}
                </span>
              ) : (
                <FaUserCircle className="text-slate-400 text-lg" />
              )}
            </div>
            {!isCompact && (
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-800 dark:text-zinc-100 truncate">
                  {userData?.fullName || "Partner"}
                </p>
                <p className="text-[10px] font-semibold text-[#ff4d2d] uppercase tracking-wider truncate">
                  {userData?.role || "Owner"}
                </p>
              </div>
            )}
          </div>

          <motion.button
            type="button"
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.94 }}
            onClick={handleLogout}
            title="Logout"
            aria-label="Logout"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-transparent hover:border-rose-200/70 dark:hover:border-rose-900/50 transition cursor-pointer shrink-0"
          >
            <MdLogout size={17} />
          </motion.button>
        </div>
      </div>
    </div>
  );
};

const OwnerSidebar = ({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  onOpenAccountModal,
  onOpenCouponModal,
}) => {
  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && onCloseMobile) {
        onCloseMobile();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen, onCloseMobile]);

  return (
    <>
      {/* Desktop Fixed Left Sidebar */}
      <aside
        className={`hidden lg:flex flex-col fixed top-0 left-0 bottom-0 z-40 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-xl border-r border-slate-200/80 dark:border-zinc-800/80 shadow-[4px_0_24px_-12px_rgba(15,23,42,0.08)] dark:shadow-none transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] select-none ${
          collapsed ? "w-[78px]" : "w-[264px]"
        }`}
      >
        <SidebarNavBody
          collapsed={collapsed}
          isMobile={false}
          onToggleCollapse={onToggleCollapse}
          onCloseMobile={onCloseMobile}
          onOpenAccountModal={onOpenAccountModal}
          onOpenCouponModal={onOpenCouponModal}
        />
      </aside>

      {/* Mobile / Tablet Slide-over Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={onCloseMobile}
              className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs lg:hidden"
            />
            <motion.aside
              initial={{ x: -290 }}
              animate={{ x: 0 }}
              exit={{ x: -290 }}
              transition={{ type: "spring", stiffness: 340, damping: 32 }}
              className="fixed top-0 left-0 bottom-0 z-50 w-[280px] max-w-[85vw] bg-white dark:bg-zinc-950 border-r border-slate-200/80 dark:border-zinc-800 shadow-2xl flex flex-col lg:hidden select-none"
            >
              <SidebarNavBody
                collapsed={false}
                isMobile={true}
                onToggleCollapse={onToggleCollapse}
                onCloseMobile={onCloseMobile}
                onOpenAccountModal={onOpenAccountModal}
                onOpenCouponModal={onOpenCouponModal}
              />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
};

export default OwnerSidebar;
