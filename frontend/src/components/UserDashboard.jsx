import { useRef, useState, useEffect, useMemo } from "react";
import Nav from "./Nav";
import { category } from "../category";
import {
  FiChevronLeft,
  FiChevronRight,
  FiStar,
  FiFilter,
  FiZap,
  FiChevronDown,
  FiCheck,
  FiX,
  FiHeart,
  FiPercent,
  FiClock,
} from "react-icons/fi";
import { motion, AnimatePresence } from "framer-motion";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { calculateShopsDeliveryMetrics } from "../../utils/location.js";

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.04 },
  },
};

const cardVariants = {
  hidden: { opacity: 0, y: 16 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", stiffness: 130, damping: 18 },
  },
};

const UserDashboard = () => {
  const navigate = useNavigate();
  const inspirationRef = useRef(null);
  const brandsRef = useRef(null);
  const dropdownRef = useRef(null);

  const userState = useSelector((state) => state.user);
  const { userData } = useSelector((state) => state.user);

  const [dashboardSearch, setDashboardSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [rating4Plus, setRating4Plus] = useState(false);
  const [pureVeg, setPureVeg] = useState(false);
  const [fastDelivery, setFastDelivery] = useState(false);
  const [hasOffers, setHasOffers] = useState(false);
  const [selectedSort, setSelectedSort] = useState("Relevance");
  const [showSortDropdown, setShowSortDropdown] = useState(false);

  const [favorites, setFavorites] = useState(() => {
    try {
      const saved = localStorage.getItem("userFavorites");
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const toggleFavorite = (shopId, e) => {
    e.stopPropagation();
    const updated = { ...favorites, [shopId]: !favorites[shopId] };
    setFavorites(updated);
    try {
      localStorage.setItem("userFavorites", JSON.stringify(updated));
    } catch (err) {
      console.warn("Could not save favorites", err);
    }
  };

  const [selectedLocation, setSelectedLocation] = useState(() => {
    try {
      const saved = localStorage.getItem("selectedLocation");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const handleLocationChanged = (event) => {
      setSelectedLocation(event.detail);
    };
    window.addEventListener("locationChanged", handleLocationChanged);
    return () => {
      window.removeEventListener("locationChanged", handleLocationChanged);
    };
  }, []);

  const location = selectedLocation || userState?.city;
  const city =
    location?.city ||
    location?.town ||
    location?.village ||
    location?.municipality ||
    location?.county ||
    location?.state_district ||
    location?.state ||
    "your city";

  const rawShops = userState?.shopInMyCity;
  const userCoordinates = userData?.location?.coordinates;

  const shops = useMemo(() => {
    return calculateShopsDeliveryMetrics(rawShops || [], userCoordinates);
  }, [rawShops, userCoordinates]);

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    if (hour < 22) return "Good evening";
    return "Night cravings?";
  }, []);

  const filteredShops = useMemo(() => {
    let result = [...(shops || [])];

    if (dashboardSearch.trim()) {
      const q = dashboardSearch.trim().toLowerCase();
      result = result.filter(
        (shop) =>
          shop.name?.toLowerCase().includes(q) ||
          shop.address?.toLowerCase().includes(q) ||
          shop.city?.toLowerCase().includes(q) ||
          (shop.categories || []).some((c) => c.toLowerCase().includes(q)) ||
          (shop.items || []).some(
            (item) =>
              item.name?.toLowerCase().includes(q) ||
              item.category?.toLowerCase().includes(q)
          )
      );
    }

    if (selectedCategory !== "All") {
      result = result.filter((shop) =>
        (shop.items || []).some(
          (item) =>
            item.category?.trim().toLowerCase() ===
            selectedCategory.trim().toLowerCase()
        )
      );
    }

    if (rating4Plus) {
      result = result.filter((shop) => (shop.rating || 4.2) >= 4.0);
    }

    if (pureVeg) {
      result = result.filter(
        (shop) =>
          shop.isVeg ||
          (shop.items || []).some((item) => item.type?.toLowerCase() === "veg")
      );
    }

    if (fastDelivery) {
      result = result.filter((shop) => (shop.deliveryTime || 30) <= 30);
    }

    switch (selectedSort) {
      case "Rating":
        result.sort((a, b) => (b.rating || 4.2) - (a.rating || 4.2));
        break;
      case "Fast Delivery":
        result.sort((a, b) => (a.deliveryTime || 30) - (b.deliveryTime || 30));
        break;
      case "Cost: Low to High":
        result.sort((a, b) => (a.priceForTwo || 300) - (b.priceForTwo || 300));
        break;
      case "Cost: High to Low":
        result.sort((a, b) => (b.priceForTwo || 300) - (a.priceForTwo || 300));
        break;
      default:
        break;
    }

    return result;
  }, [
    shops,
    dashboardSearch,
    selectedCategory,
    rating4Plus,
    pureVeg,
    fastDelivery,
    selectedSort,
  ]);

  const [canScrollInspirationLeft, setCanScrollInspirationLeft] = useState(false);
  const [canScrollInspirationRight, setCanScrollInspirationRight] = useState(true);

  const checkInspirationScroll = () => {
    if (inspirationRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = inspirationRef.current;
      setCanScrollInspirationLeft(scrollLeft > 10);
      setCanScrollInspirationRight(scrollLeft < scrollWidth - clientWidth - 10);
    }
  };

  useEffect(() => {
    const el = inspirationRef.current;
    if (el) {
      el.addEventListener("scroll", checkInspirationScroll);
      checkInspirationScroll();
      return () => el.removeEventListener("scroll", checkInspirationScroll);
    }
  }, []);

  const scrollInspiration = (direction) => {
    if (inspirationRef.current) {
      inspirationRef.current.scrollBy({
        left: direction === "left" ? -340 : 340,
        behavior: "smooth",
      });
      setTimeout(checkInspirationScroll, 350);
    }
  };

  const scrollBrands = (direction) => {
    if (brandsRef.current) {
      brandsRef.current.scrollBy({
        left: direction === "left" ? -300 : 300,
        behavior: "smooth",
      });
    }
  };

  useEffect(() => {
    const handleClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowSortDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const clearAllFilters = () => {
    setDashboardSearch("");
    setSelectedCategory("All");
    setRating4Plus(false);
    setPureVeg(false);
    setFastDelivery(false);
    setHasOffers(false);
    setSelectedSort("Relevance");
  };

  const hasActiveFilters =
    Boolean(dashboardSearch) ||
    selectedCategory !== "All" ||
    rating4Plus ||
    pureVeg ||
    fastDelivery ||
    hasOffers ||
    selectedSort !== "Relevance";

  return (
    <div className="w-full min-h-screen bg-[#FAF9F6] dark:bg-[#0c0c0e] flex flex-col items-center antialiased text-slate-800 dark:text-zinc-100 font-sans overflow-x-hidden transition-colors duration-200">
      <Nav />
      <main className="w-full max-w-7xl flex flex-col gap-8 px-4 sm:px-6 lg:px-8 pt-20 sm:pt-15 mb-5">
        <div className="relative overflow-hidden rounded-[32px] bg-gradient-to-br from-white via-orange-50/40 to-amber-50/30 dark:from-zinc-900 dark:via-zinc-900/90 dark:to-orange-950/20 border border-orange-100/70 dark:border-zinc-800/80 p-6 sm:p-8 shadow-[0_8px_30px_rgb(0,0,0,0.03)]">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className=" max-w-xl flex-1 ">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#ff4d2d]/10 dark:bg-[#ff4d2d]/20 text-[#ff4d2d] text-xs font-bold">
                <span className="w-2 h-2 rounded-full bg-[#ff4d2d] animate-pulse"></span>
                <span>
                  {greeting}, {userData?.fullName?.split(" ")[0] || "Foodie"}
                </span>
              </div>
              <h1 className="text-2xl sm:text-4xl font-black text-gray-900 dark:text-white tracking-tight leading-tight">
                Craving delicious food in{" "}
                <span className="bg-gradient-to-r from-[#ff4d2d] to-amber-500 bg-clip-text text-transparent capitalize">
                  {city}
                </span>
                ?
              </h1>
              <p className="text-xs sm:text-sm text-gray-500 dark:text-zinc-400 font-medium">
                Order from premier partner kitchens, prepared fresh and delivered fast.
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-2 text-[11px] font-bold text-gray-600 dark:text-zinc-300">
                <span className="px-2.5 py-1 rounded-xl bg-white dark:bg-zinc-800/80 border border-gray-200/60 dark:border-zinc-700/60 flex items-center gap-1.5 shadow-xs">
                  ⚡ 30-min Express
                </span>
                <span className="px-2.5 py-1 rounded-xl bg-white dark:bg-zinc-800/80 border border-gray-200/60 dark:border-zinc-700/60 flex items-center gap-1.5 shadow-xs">
                  🏷️ Up to 60% OFF
                </span>
                <span className="px-2.5 py-1 rounded-xl bg-white dark:bg-zinc-800/80 border border-gray-200/60 dark:border-zinc-700/60 flex items-center gap-1.5 shadow-xs">
                  🛡️ Verified Kitchens
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 overflow-x-auto scrollbar-none sticky top-15 sm:top-16 bg-[#FAF9F6]/95 dark:bg-[#0c0c0e]/95 backdrop-blur-xl z-30">
          <div className="relative shrink-0" ref={dropdownRef}>
            <button
              onClick={() => setShowSortDropdown(!showSortDropdown)}
              className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-xs ${selectedSort !== "Relevance"
                ? "border-[#ff4d2d] bg-[#ff4d2d]/10 text-[#ff4d2d]"
                : "border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-zinc-300 bg-white dark:bg-zinc-900 hover:border-gray-300"
                }`}
            >
              <FiFilter className="text-sm" />
              <span>{selectedSort}</span>
              <FiChevronDown
                className={`transition-transform duration-200 ${showSortDropdown ? "rotate-180" : ""
                  }`}
              />
            </button>

            <AnimatePresence>
              {showSortDropdown && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.96 }}
                  transition={{ duration: 0.15 }}
                  className="absolute left-0 mt-2 w-52 bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-2xl shadow-xl z-50 py-2 overflow-hidden"
                >
                  {[
                    "Relevance",
                    "Rating",
                    "Fast Delivery",
                    "Cost: Low to High",
                    "Cost: High to Low",
                  ].map((opt) => (
                    <button
                      key={opt}
                      onClick={() => {
                        setSelectedSort(opt);
                        setShowSortDropdown(false);
                      }}
                      className={`w-full px-4 py-2.5 text-left text-xs font-bold flex items-center justify-between hover:bg-gray-50 dark:hover:bg-zinc-800/60 transition-colors cursor-pointer ${selectedSort === opt
                        ? "text-[#ff4d2d] bg-orange-50/60 dark:bg-orange-950/30"
                        : "text-gray-700 dark:text-zinc-300"
                        }`}
                    >
                      <span>{opt}</span>
                      {selectedSort === opt && <FiCheck className="text-sm" />}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <button
            onClick={() => setRating4Plus(!rating4Plus)}
            className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-xs whitespace-nowrap shrink-0 ${rating4Plus
              ? "border-[#ff4d2d] bg-[#ff4d2d]/10 text-[#ff4d2d]"
              : "border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-zinc-300 bg-white dark:bg-zinc-900 hover:border-gray-300"
              }`}
          >
            <FiStar className="text-amber-500 fill-amber-500 text-xs" />
            <span>Rating 4.0+</span>
          </button>

          <button
            onClick={() => setPureVeg(!pureVeg)}
            className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-xs whitespace-nowrap shrink-0 ${pureVeg
              ? "border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400"
              : "border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-zinc-300 bg-white dark:bg-zinc-900 hover:border-gray-300"
              }`}
          >
            <span className="w-2 h-2 rounded-full border border-emerald-600 bg-emerald-600" />
            <span>Pure Veg</span>
          </button>

          <button
            onClick={() => setFastDelivery(!fastDelivery)}
            className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-xs whitespace-nowrap shrink-0 ${fastDelivery
              ? "border-[#ff4d2d] bg-[#ff4d2d]/10 text-[#ff4d2d]"
              : "border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-zinc-300 bg-white dark:bg-zinc-900 hover:border-gray-300"
              }`}
          >
            <FiZap className="text-amber-500 fill-amber-500 text-xs" />
            <span>Fast Delivery</span>
          </button>

          <button
            onClick={() => setHasOffers(!hasOffers)}
            className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-xs whitespace-nowrap shrink-0 ${hasOffers
              ? "border-[#ff4d2d] bg-[#ff4d2d]/10 text-[#ff4d2d]"
              : "border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-zinc-300 bg-white dark:bg-zinc-900 hover:border-gray-300"
              }`}
          >
            <FiPercent className="text-blue-500 text-xs" />
            <span>Great Offers</span>
          </button>

          {hasActiveFilters && (
            <button
              onClick={clearAllFilters}
              className="px-3 py-2 rounded-xl text-xs font-bold text-rose-600 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 flex items-center gap-1.5 transition-all cursor-pointer shrink-0"
            >
              <FiX size={14} />
              <span>Clear All</span>
            </button>
          )}

          <div className="ml-auto hidden md:flex items-center text-xs font-bold text-gray-400 shrink-0">
            <span>{filteredShops.length} restaurants</span>
          </div>
        </div>

        <section className="w-full bg-gradient-to-b from-[#F8F9FA] via-[#FCFCFC] to-white dark:from-zinc-900/80 dark:via-zinc-900/40 dark:to-[#0c0c0e] border border-gray-100 dark:border-zinc-800/80 rounded-[32px] p-6 sm:px-8 sm:py-5  shadow-[0_4px_24px_rgba(0,0,0,0.02)] relative overflow-hidden">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white tracking-tight">
                Inspiration for your first order
              </h2>
              <p className="text-xs sm:text-sm text-gray-500 dark:text-zinc-400 mt-0.5 font-medium">
                Top categories handpicked for{" "}
                <span className="capitalize font-bold text-gray-800 dark:text-zinc-200">
                  {city}
                </span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                disabled={!canScrollInspirationLeft}
                onClick={() => scrollInspiration("left")}
                aria-label="Previous categories"
                className={`w-9 h-9 rounded-full bg-white dark:bg-zinc-800 shadow-sm border border-gray-200 dark:border-zinc-700 flex items-center justify-center transition-all ${canScrollInspirationLeft
                  ? "text-gray-700 dark:text-zinc-200 hover:text-[#ff4d2d] hover:border-[#ff4d2d] cursor-pointer"
                  : "text-gray-300 dark:text-zinc-700 cursor-not-allowed opacity-40"
                  }`}
              >
                <FiChevronLeft size={18} />
              </button>
              <button
                disabled={!canScrollInspirationRight}
                onClick={() => scrollInspiration("right")}
                aria-label="Next categories"
                className={`w-9 h-9 rounded-full bg-white dark:bg-zinc-800 shadow-sm border border-gray-200 dark:border-zinc-700 flex items-center justify-center transition-all ${canScrollInspirationRight
                  ? "text-gray-700 dark:text-zinc-200 hover:text-[#ff4d2d] hover:border-[#ff4d2d] cursor-pointer"
                  : "text-gray-300 dark:text-zinc-700 cursor-not-allowed opacity-40"
                  }`}
              >
                <FiChevronRight size={18} />
              </button>
            </div>
          </div>

          <div
            ref={inspirationRef}
            className="flex items-center gap-6 sm:gap-8 overflow-x-auto scrollbar-none pt-2.5 scroll-smooth -mx-2 px-2"
          >
            {category.map((item) => {
              const isSelected = selectedCategory === item.category;
              return (
                <button
                  key={item.category}
                  onClick={() =>
                    setSelectedCategory(isSelected ? "All" : item.category)
                  }
                  className="flex flex-col items-center gap-2.5 flex-shrink-0 group cursor-pointer focus:outline-none"
                >
                  <div
                    className={`relative w-22 h-22 sm:w-28 sm:h-28 rounded-full overflow-hidden transition-all duration-300 shadow-sm ${isSelected
                      ? "ring-4 ring-[#ff4d2d] ring-offset-2 dark:ring-offset-zinc-900 scale-105 shadow-md shadow-[#ff4d2d]/20"
                      : "ring-1 ring-black/5 dark:ring-white/10 group-hover:shadow-md group-hover:scale-105"
                      }`}
                  >
                    <img
                      src={item.image}
                      alt={item.category}
                      className="w-full h-full object-cover rounded-full group-hover:scale-110 transition-transform duration-500 ease-out"
                    />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/5 rounded-full transition-colors" />
                  </div>
                  <span
                    className={`text-xs sm:text-sm transition-colors duration-200 text-center ${isSelected
                      ? "text-[#ff4d2d] font-bold"
                      : "text-gray-800 dark:text-zinc-300 group-hover:text-gray-950 dark:group-hover:text-white font-semibold"
                      }`}
                  >
                    {item.category}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {shops.length > 0 && (
          <section className="w-full">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white tracking-tight">
                  Top restaurant chains in {city}
                </h2>
                <p className="text-xs text-gray-500 dark:text-zinc-400 mt-0.5 font-medium">
                  Popular food chains trusted by thousands
                </p>
              </div>
              <div className="hidden sm:flex gap-2">
                <button
                  onClick={() => scrollBrands("left")}
                  aria-label="Previous brands"
                  className="w-8 h-8 rounded-full bg-white dark:bg-zinc-900 shadow-sm border border-gray-200 dark:border-zinc-800 flex items-center justify-center text-gray-700 dark:text-zinc-300 hover:text-[#ff4d2d] cursor-pointer transition-colors"
                >
                  <FiChevronLeft size={16} />
                </button>
                <button
                  onClick={() => scrollBrands("right")}
                  aria-label="Next brands"
                  className="w-8 h-8 rounded-full bg-white dark:bg-zinc-900 shadow-sm border border-gray-200 dark:border-zinc-800 flex items-center justify-center text-gray-700 dark:text-zinc-300 hover:text-[#ff4d2d] cursor-pointer transition-colors"
                >
                  <FiChevronRight size={16} />
                </button>
              </div>
            </div>

            <div
              ref={brandsRef}
              className="flex items-center gap-4 sm:gap-5 overflow-x-auto scrollbar-none scroll-smooth"
            >
              {shops.slice(0, 8).map((shop) => (
                <div
                  key={shop._id}
                  onClick={() => navigate(`/menu/${shop._id}`)}
                  className="flex-shrink-0 w-36 sm:w-44 bg-white dark:bg-zinc-900 rounded-3xl border border-gray-100 dark:border-zinc-800/80 p-3.5 shadow-sm hover:shadow-md hover:border-orange-200 dark:hover:border-zinc-700 transition-all cursor-pointer flex flex-col items-center text-center group"
                >
                  <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden border border-gray-100 dark:border-zinc-800 mb-2.5 shadow-inner">
                    <img
                      src={shop.image}
                      alt={shop.name}
                      className="w-full h-full object-cover group-hover:scale-108 transition-transform duration-300"
                    />
                  </div>
                  <h4 className="font-bold text-sm text-gray-800 dark:text-zinc-100 truncate w-full group-hover:text-[#ff4d2d] transition-colors">
                    {shop.name}
                  </h4>
                  <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                    {shop.deliveryTime || 30} mins
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="w-full">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
            <div>
              <h2 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white tracking-tight">
                Delivery Restaurants in {city}
              </h2>
              <p className="text-xs sm:text-sm text-gray-500 dark:text-zinc-400 mt-0.5 font-medium">
                Showing {filteredShops.length} restaurants ready to deliver
              </p>
            </div>
          </div>

          {filteredShops.length === 0 ? (
            <div className="w-full py-16 flex flex-col items-center justify-center text-center bg-gray-50 dark:bg-zinc-900/60 rounded-[32px] border border-dashed border-gray-200 dark:border-zinc-800 p-6">
              <div className="w-16 h-16 rounded-full bg-orange-50 dark:bg-orange-950/40 text-[#ff4d2d] flex items-center justify-center text-3xl mb-3 shadow-xs">
                🍽️
              </div>
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                No restaurants match your filters
              </h3>
              <p className="text-xs text-gray-500 dark:text-zinc-400 mt-1 max-w-sm">
                Try clearing some filters or search for another dish in {city}.
              </p>
              <button
                onClick={clearAllFilters}
                className="mt-4 px-5 py-2.5 bg-gradient-to-r from-[#ff4d2d] to-amber-500 text-white text-xs font-bold rounded-xl shadow-md hover:opacity-95 transition-all cursor-pointer"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <motion.div
              variants={containerVariants}
              initial="hidden"
              animate="show"
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7"
            >
              {filteredShops.map((shop) => (
                <motion.div
                  key={shop._id}
                  variants={cardVariants}
                  whileHover={{ y: -6 }}
                  onClick={() => navigate(`/menu/${shop._id}`)}
                  className="bg-white dark:bg-zinc-900/90 rounded-[28px] overflow-hidden border border-gray-100/90 dark:border-zinc-800/80 hover:border-orange-200 dark:hover:border-zinc-700 shadow-[0_4px_20px_rgba(0,0,0,0.03)] hover:shadow-[0_14px_36px_rgba(0,0,0,0.08)] dark:hover:shadow-[0_14px_36px_rgba(0,0,0,0.5)] transition-all duration-300 cursor-pointer p-3 sm:p-3.5 group flex flex-col justify-between"
                >
                  <div>
                    <div className="relative aspect-[16/10] rounded-2xl overflow-hidden bg-gray-100 dark:bg-zinc-800">
                      <img
                        src={shop.image}
                        alt={shop.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />

                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/10 opacity-60 group-hover:opacity-40 transition-opacity" />

                      <button
                        onClick={(e) => toggleFavorite(shop._id, e)}
                        className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 dark:bg-zinc-900/90 backdrop-blur-md flex items-center justify-center shadow-md text-gray-600 dark:text-zinc-300 hover:text-[#ff4d2d] transition-transform active:scale-90 cursor-pointer"
                        aria-label="Toggle favorite"
                      >
                        <FiHeart
                          className={`text-sm ${favorites[shop._id]
                            ? "fill-[#ff4d2d] text-[#ff4d2d]"
                            : ""
                            }`}
                        />
                      </button>

                      <div className="absolute bottom-2.5 left-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-[10px] font-black px-2.5 py-1 rounded-lg shadow-md uppercase tracking-wider flex items-center gap-1">
                        <FiPercent size={11} />
                        <span>50% OFF up to ₹100</span>
                      </div>

                      <div className="absolute bottom-2.5 right-2.5 bg-black/70 backdrop-blur-md text-white text-[10px] font-bold px-2 py-0.5 rounded-lg shadow-sm flex items-center gap-1">
                        <FiClock size={10} />
                        <span>{shop.deliveryTime || 30} mins</span>
                        <span>•</span>
                        <span>{shop.distance || "2.5 km"}</span>
                      </div>

                      {shop.isVeg && (
                        <div className="absolute top-3 left-3 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md px-2 py-0.5 rounded-full text-[10px] font-black text-emerald-600 flex items-center gap-1 shadow-sm">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                          <span>PURE VEG</span>
                        </div>
                      )}
                    </div>

                    <div className="pt-3 pb-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-black text-base sm:text-lg text-gray-900 dark:text-white truncate tracking-tight group-hover:text-[#ff4d2d] transition-colors">
                          {shop.name}
                        </h3>
                        <div className="bg-emerald-600 text-white text-xs font-black px-2 py-0.5 rounded-lg flex items-center gap-1 shrink-0 shadow-xs">
                          <span>{shop.rating || 4.2}</span>
                          <FiStar size={10} className="fill-white" />
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs text-gray-500 dark:text-zinc-400 mt-1">
                        <p className="truncate max-w-[65%] font-medium">
                          {Array.isArray(shop.categories) &&
                            shop.categories.length > 0
                            ? shop.categories.slice(0, 3).join(", ")
                            : shop.address ||
                            [shop.city, shop.state]
                              .filter(Boolean)
                              .join(", ") ||
                            "North Indian, Fast Food"}
                        </p>
                        <span className="font-semibold text-gray-700 dark:text-zinc-300 shrink-0">
                          ₹{shop.priceForTwo || 300} for two
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-gray-100 dark:border-zinc-800 flex items-center justify-between text-[11px] text-gray-500 dark:text-zinc-400">
                    <div className="flex items-center gap-1.5 text-gray-600 dark:text-zinc-400 font-medium">
                      <span className="text-xs">🛵</span>
                      <span>Free delivery above ₹199</span>
                    </div>
                    <span className="text-[#ff4d2d] font-bold flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                      <span>View Menu</span>
                      <FiChevronRight size={12} />
                    </span>
                  </div>
                </motion.div>
              ))}
            </motion.div>
          )}
        </section>
      </main>
    </div>
  );
};

export default UserDashboard;
