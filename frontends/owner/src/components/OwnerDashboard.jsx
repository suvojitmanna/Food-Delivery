import { useState, useMemo, useEffect, useCallback } from "react";
import { useSelector, useDispatch } from "react-redux";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate, useSearchParams } from "react-router-dom";
import OwnerCouponModal from "./OwnerCouponModal";
import { switchActiveShop } from "../redux/ownerSlice";
import {
  StatCard,
  EmptyState,
  RestaurantBanner,
  MenuCategoryFilter,
  OwnerMenuItemsGrid,
  VingoLiveOrdersKDS,
  AllOutletsMenuOverview,
} from "./ownerDashboard/index.js";
import {
  FiLayers,
  FiDollarSign,
  FiStar,
  FiShoppingBag,
  FiClock,
  FiTag,
} from "react-icons/fi";
import { FaStore, FaCrown } from "react-icons/fa6";
import { playNotificationSound } from "../config";
import ShopOpenCloseToggle from "./common/ShopOpenCloseToggle";
import ShopCodToggle from "./common/ShopCodToggle";
import ShopGoldSettingsModal from "./common/ShopGoldSettingsModal";
import { getOwnerShopStatusMeta } from "../utils/shopStatus";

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
  const [showGoldModal, setShowGoldModal] = useState(false);
  const [selectedGoldShop, setSelectedGoldShop] = useState(null);
  const [, setScheduleTick] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setScheduleTick((t) => t + 1);
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  const availabilityCounts = useMemo(() => {
    const items = shopData.items || [];
    const available = items.filter((i) => i.isAvailable !== false).length;
    const unavailable = items.filter((i) => i.isAvailable === false).length;
    return { total: items.length, available, unavailable };
  }, [shopData.items]);

  const shopId = shopData?._id;
  const statusMeta = getOwnerShopStatusMeta(shopData);
  const isShopVerified = statusMeta.isVerified;
  const isShopOpen = statusMeta.isCurrentlyOpen;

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
      className="w-full max-w-7xl mx-auto flex flex-col gap-5 px-4 sm:px-6 lg:px-8"
    >

      {!isShopVerified && (
        <motion.div
          variants={itemVariants}
          className={`rounded-2xl p-4 sm:p-5 border flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs ${shopData.onboardingStatus === "rejected"
            ? "bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/50 text-rose-900 dark:text-rose-200"
            : "bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/50 text-amber-900 dark:text-amber-200"
            }`}
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${shopData.onboardingStatus === "rejected"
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
        className="bg-white dark:bg-zinc-900 rounded-2xl p-3.5 sm:p-4 border border-slate-200/80 dark:border-zinc-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative w-11 h-11 rounded-xl overflow-hidden bg-slate-100 dark:bg-zinc-800 border border-slate-200/70 dark:border-zinc-700 shrink-0 flex items-center justify-center">
            {shopData.image ? (
              <img
                src={shopData.image}
                alt={shopData.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <FaStore size={16} className="text-[#ff4d2d]" />
            )}
            <span
              className={`absolute bottom-0.5 right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white dark:border-zinc-900 ${!isShopVerified
                  ? "bg-amber-500"
                  : isShopOpen
                    ? "bg-emerald-500"
                    : "bg-rose-500"
                }`}
            />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white truncate">
                {shopData.name}
              </h2>
              <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase bg-orange-50 dark:bg-orange-950/60 text-[#ff4d2d] border border-orange-200/70 dark:border-orange-900/40 shrink-0">
                {shopData.outletName || shopData.city || "Main Outlet"}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${!isShopVerified
                    ? "bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300"
                    : isShopOpen
                      ? "bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300"
                      : "bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300"
                  }`}
              >
                {!isShopVerified
                  ? shopData.onboardingStatus === "rejected"
                    ? "Rejected"
                    : "Pending Verification"
                  : isShopOpen
                    ? "Shop is Open"
                    : "Shop is Closed"}
              </span>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
              <FiClock size={11} className="text-[#ff4d2d] shrink-0" />
              <span className="tabular-nums font-semibold">
                {statusMeta.hoursRange}
              </span>
              <span>•</span>
              <span>{statusMeta.detailLabel}</span>
              {statusMeta.isClosedBySchedule && (
                <button
                  type="button"
                  onClick={() =>
                    onNavigate(`/create-edit-shop?mode=edit&shopId=${shopData._id}`)
                  }
                  className="text-[#ff4d2d] font-extrabold hover:underline cursor-pointer"
                >
                  Edit Hours →
                </button>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setSelectedGoldShop(shopData);
              setShowGoldModal(true);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold border transition cursor-pointer ${shopData?.isGoldPartner !== false
                ? "bg-gradient-to-r from-amber-100 via-yellow-50 to-amber-100 dark:from-zinc-950 dark:to-amber-950 text-amber-900 dark:text-amber-300 border-amber-300 dark:border-amber-400/60 hover:border-amber-400"
                : "bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border-zinc-300 dark:border-zinc-700"
              }`}
          >
            <FaCrown size={12} className="text-amber-500 dark:text-amber-400" />
            <span>
              {shopData?.isGoldPartner !== false
                ? `Gold (${shopData?.goldExtraDiscountPercent ?? 10}% Off)`
                : "Gold: OFF"}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedCouponShop(shopData);
              setShowCouponModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold bg-orange-50 dark:bg-orange-950/40 text-[#ff4d2d] border border-orange-200/80 dark:border-orange-900/50 hover:bg-orange-100 dark:hover:bg-orange-950/70 transition cursor-pointer"
          >
            <FiTag size={13} />
            <span>Offers & Coupons</span>
          </button>
          <ShopCodToggle shop={shopData} />
          <ShopOpenCloseToggle
            shop={shopData}
            variant="segmented"
            onUnverifiedClick={() =>
              onNavigate(`/create-edit-shop?mode=edit&shopId=${shopData._id}`)
            }
          />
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

      <AnimatePresence mode="wait">
        {hubTab === "orders" && (
          <motion.div
            key="kds"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
          >
            <VingoLiveOrdersKDS shopData={shopData} />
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
              onOpenGoldModal={(shop) => {
                setSelectedGoldShop(shop);
                setShowGoldModal(true);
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

            <div className="pb-10">
              <MenuCategoryFilter
                activeTab={activeTab}
                setActiveTab={setActiveTab}
                sortBy={sortBy}
                setSortBy={setSortBy}
                isAscending={isAscending}
                toggleSortDirection={toggleSortDirection}
                shopData={shopData}
                menuSearch={menuSearch}
                setMenuSearch={setMenuSearch}
                availabilityFilter={availabilityFilter}
                setAvailabilityFilter={setAvailabilityFilter}
                availabilityCounts={availabilityCounts}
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
      {showGoldModal && (
        <ShopGoldSettingsModal
          key={(selectedGoldShop || shopData)?._id}
          shop={selectedGoldShop || shopData}
          isOpen={showGoldModal}
          onClose={() => {
            setShowGoldModal(false);
            setSelectedGoldShop(null);
          }}
        />
      )}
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
