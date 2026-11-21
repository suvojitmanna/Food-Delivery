import { useState, useMemo } from "react";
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
  RestaurantBanner,
  MenuCategoryFilter,
  OwnerMenuItemsGrid,
} from "./ownerDashboard/index.js";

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
  const dispatch = useDispatch();
  const [activeTab, setActiveTab] = useState("All");
  const [sortBy, setSortBy] = useState("newest");
  const [isAscending, setIsAscending] = useState(false);
  const [showCouponModal, setShowCouponModal] = useState(false);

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
  }, [shopData.items, activeTab, sortBy, isAscending]);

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
      value: shopData.rating ?? "—",
      sub: "Customer satisfaction",
    },
    {
      label: "ORDERS TODAY",
      value: shopData.ordersToday ?? "—",
      sub: "Live updating count",
    },
  ];

  return (
    <motion.div
      initial="hidden"
      animate="show"
      variants={containerVariants}
      className="w-full max-w-5xl mx-auto flex flex-col gap-8 px-4 sm:px-6 py-8 sm:py-0"
    >
      <OwnerHeader
        shopName={shopData.name}
        onNavigate={onNavigate}
        onOpenCouponModal={() => setShowCouponModal(true)}
      />

      <OutletsBar
        myShops={myShops}
        shopData={shopData}
        onSwitchShop={(id) => dispatch(switchActiveShop(id))}
        onNavigate={onNavigate}
      />

      <motion.div
        variants={itemVariants}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 -mt-3"
      >
        {stats.map((s) => (
          <StatCard key={s.label} {...s} />
        ))}
      </motion.div>

      <RestaurantBanner
        shopData={shopData}
        onNavigate={onNavigate}
      />

      <motion.div variants={itemVariants} className="pb-16">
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
      </motion.div>

      <OwnerCouponModal
        isOpen={showCouponModal}
        onClose={() => setShowCouponModal(false)}
        shopData={shopData}
      />
    </motion.div>
  );
};

const OwnerDashboard = () => {
  const { myShopData } = useSelector((state) => state.owner);
  const navigate = useNavigate();

  return (
    <div className="w-full min-h-screen bg-[#FAF9F6] dark:bg-[#0c0c0e] flex flex-col items-center antialiased text-gray-800 dark:text-zinc-100 font-sans pb-16 pt-20 sm:pt-24 transition-colors duration-200">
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
