import { useState, useMemo, useEffect } from "react";
import Nav from "./Nav";
import { useSelector, useDispatch } from "react-redux";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import OwnerCouponModal from "./OwnerCouponModal";
import { switchActiveShop } from "../redux/ownerSlice";
import {
  StatCard,
  EmptyState,
  OwnerHeader,
  OutletsBar,
  AllShopsSection,
  RestaurantBanner,
  MenuCategoryFilter,
  OwnerMenuItemsGrid,
  ZomatoLiveOrdersKDS,
  AllOutletsMenuOverview,
} from "./ownerDashboard/index.js";
import { FiAlertCircle, FiShoppingBag, FiLayers, FiBarChart2, FiDollarSign, FiZap } from "react-icons/fi";
import { MdSoupKitchen, MdStorefront } from "react-icons/md";
import { playNotificationSound } from "../config";

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.08, delayChildren: 0.02 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", stiffness: 260, damping: 26 },
  },
};

const Dashboard = ({ shopData, onNavigate }) => {
  const { myShops } = useSelector((state) => state.owner);
  const { myOrders } = useSelector((state) => state.user);
  const dispatch = useDispatch();

  const [hubTab, setHubTab] = useState("orders");

  const [activeTab, setActiveTab] = useState("All");
  const [availabilityFilter, setAvailabilityFilter] = useState("all");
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

  const pendingIncomingCount = useMemo(() => {
    if (!Array.isArray(myOrders) || !shopData?._id) return 0;
    let count = 0;
    myOrders.forEach((order) => {
      if (!order.shopOrders) return;
      order.shopOrders.forEach((so) => {
        const soShopId = (so.shop?._id || so.shop)?.toString();
        if (
          soShopId === shopData._id.toString() &&
          (so.status === "pending" || so.status === "placed")
        ) {
          count++;
        }
      });
    });
    return count;
  }, [myOrders, shopData?._id]);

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
      items = items.filter(
        (item) => item.category?.toLowerCase() === activeTab.toLowerCase(),
      );
    }

    if (availabilityFilter === "available") {
      items = items.filter((item) => item.isAvailable !== false);
    } else if (availabilityFilter === "unavailable") {
      items = items.filter((item) => item.isAvailable === false);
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
  }, [shopData.items, activeTab, availabilityFilter, sortBy, isAscending]);

  const stats = [
    {
      label: "NET EARNINGS",
      value: "Payouts",
      sub: "Financial Hub & Settlements →",
      onClick: () => onNavigate("/shop-earnings"),
      isSpecial: true,
    },
    {
      label: "MENU ITEMS",
      value: shopData.items?.length ?? 0,
      sub: "Active dishes listed",
    },
    {
      label: "AVG RATING",
      value: shopData.rating ? `${shopData.rating} ★` : "4.8 ★",
      sub: "Customer satisfaction",
    },
    {
      label: "ORDERS TODAY",
      value: shopData.ordersToday ?? "Live",
      sub: "Real-time kitchen orders",
    },
  ];

  return (
    <motion.div
      initial="hidden"
      animate="show"
      variants={containerVariants}
      className="w-full max-w-5xl mx-auto flex flex-col gap-6 px-4 sm:px-6 py-6 sm:py-0"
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

      <motion.div
        variants={itemVariants}
        className="bg-gradient-to-r from-orange-50/70 via-white to-amber-50/30 dark:from-zinc-900/90 dark:via-zinc-900/70 dark:to-zinc-900/90 rounded-2xl p-3 sm:p-4 border border-orange-200/70 dark:border-zinc-800 flex items-center justify-between gap-3 flex-wrap shadow-xs"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#ff4d2d]/10 text-[#ff4d2d] flex items-center justify-center text-lg font-bold shrink-0">
            👨‍🍳
          </div>
          <div className="min-w-0">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-orange-600 dark:text-orange-400 block">
              Active Kitchen Workspace:
            </span>
            <h3 className="font-extrabold text-sm sm:text-base text-gray-900 dark:text-white truncate">
              {shopData.name} ({shopData.city || "Branch"})
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap text-xs font-bold">
          <span
            className={`px-2.5 py-1 rounded-xl border ${shopData.isOpen !== false
                ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200/60 dark:border-emerald-800/40"
                : "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border-rose-200/60 dark:border-rose-800/40"
              }`}
          >
            {shopData.isOpen !== false ? "🟢 Live & Taking Orders" : "🔴 Temporarily Paused"}
          </span>
          {shopData.rushMode && (
            <span className="px-2.5 py-1 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200/60 dark:border-amber-800/40 flex items-center gap-1">
              <FiZap size={12} className="text-amber-500 animate-bounce" />
              <span>Rush Mode (+15m)</span>
            </span>
          )}
        </div>
      </motion.div>

      {pendingIncomingCount > 0 && hubTab !== "orders" && (
        <motion.div
          initial={{ y: -10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="bg-gradient-to-r from-rose-600 to-red-600 text-white rounded-2xl p-4 shadow-lg shadow-rose-600/30 flex items-center justify-between gap-4 cursor-pointer"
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
          <button className="px-4 py-2 rounded-xl bg-white text-rose-600 font-black text-xs shadow-md shrink-0 cursor-pointer">
            Open KDS →
          </button>
        </motion.div>
      )}

      <motion.div
        variants={itemVariants}
        className="bg-white dark:bg-zinc-900 rounded-2xl p-1.5 sm:p-2 border border-gray-200/80 dark:border-zinc-800 shadow-sm flex flex-wrap items-center justify-between gap-2"
      >
        <div className="flex flex-wrap items-center gap-1 sm:gap-2 w-full sm:w-auto">

          <button
            onClick={() => setHubTab("orders")}
            className={`relative flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${hubTab === "orders"
                ? "bg-[#ff4d2d] text-white shadow-md shadow-orange-500/25"
                : "text-gray-600 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800"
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
            onClick={() => setHubTab("outlets")}
            className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${hubTab === "outlets"
                ? "bg-[#ff4d2d] text-white shadow-md shadow-orange-500/25"
                : "text-gray-600 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800"
              }`}
          >
            <MdStorefront size={16} />
            <span>All Outlets & Menus ({myShops?.length || 1})</span>
          </button>

          <button
            onClick={() => setHubTab("menu")}
            className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${hubTab === "menu"
                ? "bg-[#ff4d2d] text-white shadow-md shadow-orange-500/25"
                : "text-gray-600 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800"
              }`}
          >
            <FiLayers size={15} />
            <span>Menu & Stock (86'd)</span>
          </button>

          <button
            onClick={() => setHubTab("analytics")}
            className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${hubTab === "analytics"
                ? "bg-[#ff4d2d] text-white shadow-md shadow-orange-500/25"
                : "text-gray-600 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800"
              }`}
          >
            <FiBarChart2 size={15} />
            <span>Operations & KPIs</span>
          </button>

          <button
            onClick={() => onNavigate("/shop-earnings")}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-all cursor-pointer"
          >
            <FiDollarSign size={15} />
            <span>Financials Hub →</span>
          </button>
        </div>
      </motion.div>

      {hubTab === "orders" && (
        <motion.div
          key="kds"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.2 }}
        >
          <ZomatoLiveOrdersKDS shopData={shopData} onNavigate={onNavigate} />
        </motion.div>
      )}

      {hubTab === "outlets" && (
        <motion.div
          key="outlets"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.2 }}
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
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.2 }}
          className="flex flex-col gap-6"
        >
          <RestaurantBanner shopData={shopData} onNavigate={onNavigate} />

          <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 border border-gray-200/80 dark:border-zinc-800 shadow-xs flex flex-wrap items-center justify-between gap-3 -mt-2">
            <div>
              <p className="text-[10px] tracking-wider text-orange-600 dark:text-orange-400 font-bold uppercase">
                Dish Availability Control
              </p>
              <h3 className="text-base font-extrabold text-gray-900 dark:text-white mt-0.5">
                {shopData.name} ({shopData.city || "Current Outlet"})
              </h3>
            </div>

            <div className="flex items-center gap-1.5 bg-gray-50 dark:bg-zinc-800/80 p-1.5 rounded-xl border border-gray-200/60 dark:border-zinc-700">
              <button
                type="button"
                onClick={() => setAvailabilityFilter("all")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${availabilityFilter === "all"
                    ? "bg-[#ff4d2d] text-white shadow-xs"
                    : "text-gray-600 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-white"
                  }`}
              >
                All Dishes ({availabilityCounts.total})
              </button>
              <button
                type="button"
                onClick={() => setAvailabilityFilter("available")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${availabilityFilter === "available"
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
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${availabilityFilter === "unavailable"
                    ? "bg-rose-600 text-white shadow-xs"
                    : "text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-zinc-700"
                  }`}
              >
                <span>🔴 Sold Out (86'd)</span>
                <span>({availabilityCounts.unavailable})</span>
              </button>
            </div>
          </div>

          <div className="pb-16">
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
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.2 }}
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
    <div className="w-full min-h-screen bg-[#FAF9F6] dark:bg-[black] flex flex-col items-center antialiased text-gray-800 dark:text-zinc-100 font-sans pb-16 pt-20 sm:pt-24 transition-colors duration-200">
      <Nav />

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
