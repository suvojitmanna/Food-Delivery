import { useState, useMemo, useEffect, useCallback } from "react";
import { useSelector, useDispatch } from "react-redux";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate, useSearchParams } from "react-router-dom";
import OwnerCouponModal from "./OwnerCouponModal";
import { switchActiveShop } from "../redux/ownerSlice";
import {
  StatCard,
  EmptyState,
  AllShopsSection,
  RestaurantBanner,
  MenuCategoryFilter,
  OwnerMenuItemsGrid,
  VingoLiveOrdersKDS,
  AllOutletsMenuOverview,
} from "./ownerDashboard/index.js";
import {
  FiLayers,
  FiBarChart2,
  FiDollarSign,
  FiZap,
  FiSearch,
  FiX,
  FiStar,
  FiShoppingBag,
  FiPlus,
  FiTag,
} from "react-icons/fi";
import { MdSoupKitchen, MdStorefront } from "react-icons/md";
import { playNotificationSound } from "../config";

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.06, delayChildren: 0.02 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 14 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", stiffness: 260, damping: 26 },
  },
};

const normalizeCategory = (cat = "") => {
  const lower = cat.trim().toLowerCase();
  if (lower === "burgers") return "burger";
  if (lower === "sandwiches") return "sandwich";
  return lower;
};

const Dashboard = ({ shopData, onNavigate }) => {
  const { myShops } = useSelector((state) => state.owner);
  const { myOrders } = useSelector((state) => state.user);
  const dispatch = useDispatch();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawTab = searchParams.get("tab");
  const hubTab = useMemo(() => {
    const allowed = ["orders", "outlets", "menu", "analytics"];
    return allowed.includes(rawTab) ? rawTab : "orders";
  }, [rawTab]);

  const setHubTab = useCallback(
    (nextTab) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set("tab", nextTab);
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  const [activeTab, setActiveTab] = useState("All");
  const [availabilityFilter, setAvailabilityFilter] = useState("all");
  const [menuSearch, setMenuSearch] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [isAscending, setIsAscending] = useState(false);
  const [showCouponModal, setShowCouponModal] = useState(false);
  const [selectedCouponShop, setSelectedCouponShop] = useState(null);

  const availabilityCounts = useMemo(() => {
    const items = shopData.items || [];
    const available = items.filter((i) => i.isAvailable !== false).length;
    const unavailable = items.filter((i) => i.isAvailable === false).length;
    return { total: items.length, available, unavailable };
  }, [shopData.items]);

  const shopId = shopData?._id;
  const isShopVerified = !["draft", "under_review", "rejected"].includes(
    shopData?.onboardingStatus
  );

  const pendingIncomingCount = useMemo(() => {
    if (!Array.isArray(myOrders) || !shopId) return 0;
    let count = 0;
    myOrders.forEach((order) => {
      if (!order.shopOrders) return;
      order.shopOrders.forEach((so) => {
        const soShopId = (so.shop?._id || so.shop)?.toString();
        if (
          soShopId === shopId.toString() &&
          (so.status === "pending" || so.status === "placed")
        ) {
          count++;
        }
      });
    });
    return count;
  }, [myOrders, shopId]);

  const liveTodayOrdersCount = useMemo(() => {
    if (!Array.isArray(myOrders) || !shopId) return shopData.ordersToday ?? 0;
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    let count = 0;
    myOrders.forEach((order) => {
      const created = new Date(order.createdAt || order.date || 0);
      if (created >= todayStart && Array.isArray(order.shopOrders)) {
        order.shopOrders.forEach((so) => {
          const soShopId = (so.shop?._id || so.shop)?.toString();
          if (soShopId === shopId.toString()) {
            count++;
          }
        });
      }
    });
    return count || shopData.ordersToday || "Live";
  }, [myOrders, shopId, shopData.ordersToday]);

  useEffect(() => {
    if (pendingIncomingCount > 0 && hubTab !== "orders") {
      playNotificationSound();
    }
  }, [pendingIncomingCount, hubTab]);

  const toggleSortDirection = () => {
    if (sortBy === "priceLow") {
      setSortBy("priceHigh");
    } else if (sortBy === "priceHigh") {
      setSortBy("priceLow");
    } else {
      setIsAscending(!isAscending);
    }
  };

  const processedItems = useMemo(() => {
    if (!shopData.items) return [];

    let items = [...shopData.items];
    if (activeTab !== "All") {
      const targetCat = normalizeCategory(activeTab);
      items = items.filter(
        (item) => normalizeCategory(item.category) === targetCat
      );
    }

    if (availabilityFilter === "available") {
      items = items.filter((item) => item.isAvailable !== false);
    } else if (availabilityFilter === "unavailable") {
      items = items.filter((item) => item.isAvailable === false);
    }

    const q = menuSearch.trim().toLowerCase();
    if (q) {
      items = items.filter(
        (item) =>
          item.name?.toLowerCase().includes(q) ||
          item.category?.toLowerCase().includes(q) ||
          item.description?.toLowerCase().includes(q)
      );
    }

    return items.sort((a, b) => {
      let comparison;
      switch (sortBy) {
        case "priceLow":
          comparison = Number(a.price || 0) - Number(b.price || 0);
          break;
        case "priceHigh":
          comparison = Number(b.price || 0) - Number(a.price || 0);
          break;
        case "rating":
          comparison = Number(b.rating || 0) - Number(a.rating || 0);
          break;
        case "newest":
        default:
          comparison =
            new Date(b.createdAt || b.date || 0) -
            new Date(a.createdAt || a.date || 0);
          break;
      }

      if (sortBy !== "priceLow" && sortBy !== "priceHigh") {
        return isAscending ? comparison * -1 : comparison;
      }
      return comparison;
    });
  }, [shopData.items, activeTab, availabilityFilter, menuSearch, sortBy, isAscending]);

  const stats = [
    {
      label: "NET EARNINGS",
      value: "Payouts",
      sub: "Financial Hub & Settlements →",
      onClick: () => onNavigate(`/shop-earnings?shopId=${shopData._id}`),
      isSpecial: true,
      icon: FiDollarSign,
    },
    {
      label: "MENU ITEMS",
      value: shopData.items?.length ?? 0,
      sub: `${availabilityCounts.available} in stock · ${availabilityCounts.unavailable} sold out`,
      icon: FiLayers,
    },
    {
      label: "AVG RATING",
      value: shopData.rating ? `${shopData.rating} ★` : "0 ★",
      sub: "Customer satisfaction",
      icon: FiStar,
    },
    {
      label: "ORDERS TODAY",
      value: liveTodayOrdersCount,
      sub: "Real-time kitchen orders",
      icon: FiShoppingBag,
    },
  ];

  return (
    <motion.div
      initial="hidden"
      animate="show"
      variants={containerVariants}
      className="w-full max-w-7xl mx-auto flex flex-col gap-5 px-4 sm:px-6 lg:px-8 py-4"
    >
      <AllShopsSection
        myShops={myShops}
        activeShop={shopData}
        onSwitchShop={(id) => dispatch(switchActiveShop(id))}
        onNavigate={onNavigate}
        onOpenCouponModal={(shop) => {
          setSelectedCouponShop(shop);
          setShowCouponModal(true);
        }}
      />

      {!isShopVerified && (
        <motion.div
          variants={itemVariants}
          className={`rounded-2xl p-4 sm:p-5 border flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs ${
            shopData.onboardingStatus === "rejected"
              ? "bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/50 text-rose-900 dark:text-rose-200"
              : "bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/50 text-amber-900 dark:text-amber-200"
          }`}
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                  shopData.onboardingStatus === "rejected"
                    ? "bg-rose-600 text-white"
                    : "bg-amber-500 text-white"
                }`}
              >
                {shopData.onboardingStatus === "rejected"
                  ? "Verification Rejected"
                  : "Pending Vingo Admin Verification"}
              </span>
              <span className="text-xs font-extrabold">Not Live for Customers</span>
            </div>
            <p className="text-xs font-medium opacity-90">
              {shopData.onboardingStatus === "rejected"
                ? shopData.verificationNote ||
                  "Admin rejected verification. Update your KYC, bank, or restaurant details and resubmit."
                : "Your restaurant profile, menu, and KYC/bank details are under Vingo Admin review. Customers can order once Admin verifies this outlet."}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onNavigate(`/create-edit-shop?mode=edit&shopId=${shopData._id}`)
            }
            className="px-4 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-current/20 text-xs font-extrabold cursor-pointer hover:opacity-90 shrink-0"
          >
            {shopData.onboardingStatus === "rejected"
              ? "Edit & Resubmit KYC"
              : "Review Submitted Details"}
          </button>
        </motion.div>
      )}

      <motion.div
        variants={itemVariants}
        className="bg-gradient-to-r from-orange-50/80 via-white to-amber-50/40 dark:from-zinc-900 dark:via-zinc-900/90 dark:to-zinc-900 rounded-2xl p-4 border border-orange-200/70 dark:border-zinc-800 flex items-center justify-between gap-3 flex-wrap shadow-xs"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#ff4d2d]/10 text-[#ff4d2d] flex items-center justify-center text-lg font-bold shrink-0">
            👨‍🍳
          </div>
          <div className="min-w-0">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-orange-600 dark:text-orange-400 block">
              Active Kitchen Workspace
            </span>
            <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white truncate">
              {shopData.name} ({shopData.outletName || shopData.city || "Branch"})
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap text-xs font-bold">
          <span
            className={`px-3 py-1 rounded-xl border ${
              shopData.isOpen !== false
                ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200/60 dark:border-emerald-800/40"
                : "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border-rose-200/60 dark:border-rose-800/40"
            }`}
          >
            {shopData.isOpen !== false ? "🟢 Live & Taking Orders" : "🔴 Temporarily Paused"}
          </span>
          {shopData.rushMode && (
            <span className="px-3 py-1 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200/60 dark:border-amber-800/40 flex items-center gap-1">
              <FiZap size={12} className="text-amber-500 animate-bounce" />
              <span>Rush Mode (+15m)</span>
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              setSelectedCouponShop(shopData);
              setShowCouponModal(true);
            }}
            className="px-3 py-1 rounded-xl bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 hover:border-[#ff4d2d] hover:text-[#ff4d2d] transition flex items-center gap-1 cursor-pointer"
          >
            <FiTag size={12} />
            <span>Coupons</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate("/add-item")}
            className="px-3 py-1 rounded-xl bg-[#ff4d2d] text-white hover:bg-[#e53e1f] transition flex items-center gap-1 cursor-pointer"
          >
            <FiPlus size={12} />
            <span>Add Dish</span>
          </button>
        </div>
      </motion.div>

      {pendingIncomingCount > 0 && hubTab !== "orders" && (
        <motion.div
          initial={{ y: -10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="bg-gradient-to-r from-rose-600 to-red-600 text-white rounded-2xl p-4 shadow-lg shadow-rose-600/25 flex items-center justify-between gap-4 cursor-pointer"
          onClick={() => setHubTab("orders")}
        >
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center text-lg animate-bounce">
              🔔
            </span>
            <div>
              <p className="font-extrabold text-sm sm:text-base tracking-tight">
                {pendingIncomingCount} New {pendingIncomingCount === 1 ? "Order" : "Orders"} Awaiting Kitchen Acceptance!
              </p>
              <p className="text-xs text-rose-100 font-medium">
                Customer is waiting · Click to review & accept prep time now
              </p>
            </div>
          </div>
          <button
            type="button"
            className="px-4 py-2 rounded-xl bg-white text-rose-600 font-black text-xs shadow-md shrink-0 cursor-pointer"
          >
            Open KDS →
          </button>
        </motion.div>
      )}

      <motion.div
        variants={itemVariants}
        className="bg-white dark:bg-zinc-900 rounded-2xl p-2 border border-slate-200/80 dark:border-zinc-800 shadow-xs flex flex-wrap items-center justify-between gap-2"
      >
        <div className="flex flex-wrap items-center gap-1.5 w-full">
          <button
            type="button"
            onClick={() => setHubTab("orders")}
            className={`relative flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
              hubTab === "orders"
                ? "bg-[#ff4d2d] text-white shadow-sm shadow-orange-500/25"
                : "text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800"
            }`}
          >
            <MdSoupKitchen size={16} />
            <span>Live Orders (KDS)</span>
            {pendingIncomingCount > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-white text-rose-600 animate-pulse">
                {pendingIncomingCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setHubTab("outlets")}
            className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
              hubTab === "outlets"
                ? "bg-[#ff4d2d] text-white shadow-sm shadow-orange-500/25"
                : "text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800"
            }`}
          >
            <MdStorefront size={16} />
            <span>All Outlets & Menus ({myShops?.length || 1})</span>
          </button>

          <button
            type="button"
            onClick={() => setHubTab("menu")}
            className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
              hubTab === "menu"
                ? "bg-[#ff4d2d] text-white shadow-sm shadow-orange-500/25"
                : "text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800"
            }`}
          >
            <FiLayers size={15} />
            <span>Menu & Stock (86'd)</span>
            {availabilityCounts.unavailable > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                  hubTab === "menu"
                    ? "bg-white text-[#ff4d2d]"
                    : "bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400"
                }`}
              >
                {availabilityCounts.unavailable} off
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setHubTab("analytics")}
            className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
              hubTab === "analytics"
                ? "bg-[#ff4d2d] text-white shadow-sm shadow-orange-500/25"
                : "text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800"
            }`}
          >
            <FiBarChart2 size={15} />
            <span>Operations & KPIs</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate(`/shop-earnings?shopId=${shopData._id}`)}
            className="flex-1 sm:flex-none sm:ml-auto flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold text-emerald-600 dark:text-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-950/50 border border-emerald-200/70 dark:border-emerald-900/40 transition-all cursor-pointer"
          >
            <FiDollarSign size={15} />
            <span>Financials Hub →</span>
          </button>
        </div>
      </motion.div>

      <AnimatePresence mode="wait">
        {hubTab === "orders" && (
          <motion.div
            key="kds"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
          >
            <VingoLiveOrdersKDS shopData={shopData} onNavigate={onNavigate} />
          </motion.div>
        )}

        {hubTab === "outlets" && (
          <motion.div
            key="outlets"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
          >
            <AllOutletsMenuOverview
              myShops={myShops}
              activeShopId={shopData?._id}
              onSwitchShop={(id) => dispatch(switchActiveShop(id))}
              onNavigate={onNavigate}
              onOpenCouponModal={(shop) => {
                setSelectedCouponShop(shop);
                setShowCouponModal(true);
              }}
            />
          </motion.div>
        )}

        {hubTab === "menu" && (
          <motion.div
            key="menu"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="flex flex-col gap-5"
          >
            <RestaurantBanner shopData={shopData} onNavigate={onNavigate} />

            <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 border border-slate-200/80 dark:border-zinc-800 shadow-xs flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
              <div>
                <p className="text-[10px] tracking-wider text-orange-600 dark:text-orange-400 font-extrabold uppercase">
                  Dish Availability Control
                </p>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                  {shopData.name} ({shopData.outletName || shopData.city || "Current Outlet"})
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 sm:w-56">
                  <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                  <input
                    type="text"
                    value={menuSearch}
                    onChange={(e) => setMenuSearch(e.target.value)}
                    placeholder="Search dishes..."
                    className="w-full h-9 pl-8 pr-7 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200/80 dark:border-zinc-700 text-xs font-medium text-slate-800 dark:text-zinc-100 placeholder:text-slate-400 focus:outline-none focus:border-[#ff4d2d]"
                  />
                  {menuSearch && (
                    <button
                      type="button"
                      onClick={() => setMenuSearch("")}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      <FiX size={12} />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1 bg-slate-100/80 dark:bg-zinc-800/80 p-1 rounded-xl border border-slate-200/70 dark:border-zinc-700">
                  <button
                    type="button"
                    onClick={() => setAvailabilityFilter("all")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                      availabilityFilter === "all"
                        ? "bg-[#ff4d2d] text-white shadow-xs"
                        : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    All ({availabilityCounts.total})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAvailabilityFilter("available")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                      availabilityFilter === "available"
                        ? "bg-emerald-600 text-white shadow-xs"
                        : "text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-zinc-700"
                    }`}
                  >
                    <span>🟢 In Stock</span>
                    <span>({availabilityCounts.available})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAvailabilityFilter("unavailable")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                      availabilityFilter === "unavailable"
                        ? "bg-rose-600 text-white shadow-xs"
                        : "text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-zinc-700"
                    }`}
                  >
                    <span>🔴 Sold Out</span>
                    <span>({availabilityCounts.unavailable})</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="pb-10">
              <MenuCategoryFilter
                activeTab={activeTab}
                setActiveTab={setActiveTab}
                sortBy={sortBy}
                setSortBy={setSortBy}
                isAscending={isAscending}
                toggleSortDirection={toggleSortDirection}
              />

              <OwnerMenuItemsGrid
                processedItems={processedItems}
                activeTab={activeTab}
                onNavigate={onNavigate}
              />
            </div>
          </motion.div>
        )}

        {hubTab === "analytics" && (
          <motion.div
            key="analytics"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="flex flex-col gap-6"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {stats.map((s) => (
                <StatCard key={s.label} {...s} />
              ))}
            </div>

            <RestaurantBanner shopData={shopData} onNavigate={onNavigate} />
          </motion.div>
        )}
      </AnimatePresence>

      <OwnerCouponModal
        isOpen={showCouponModal}
        onClose={() => {
          setShowCouponModal(false);
          setSelectedCouponShop(null);
        }}
        shopData={selectedCouponShop || shopData}
      />
    </motion.div>
  );
};

const OwnerDashboard = () => {
  const { myShopData } = useSelector((state) => state.owner);
  const navigate = useNavigate();

  return (
    <div className="w-full min-h-full bg-[#F8FAFC] dark:bg-zinc-950 flex flex-col items-center antialiased text-slate-800 dark:text-zinc-100 font-sans pb-16 pt-4 sm:pt-6 transition-colors duration-200">
      <AnimatePresence mode="wait">
        {!myShopData ? (
          <EmptyState key="empty" onNavigate={navigate} />
        ) : (
          <Dashboard key="dash" shopData={myShopData} onNavigate={navigate} />
        )}
      </AnimatePresence>
    </div>
  );
};

export default OwnerDashboard;
