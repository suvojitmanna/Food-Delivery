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
} from "react-icons/fi";
import {
  MdOutlineDeliveryDining,
  MdOutlineDinnerDining,
  MdOutlineLocalBar,
} from "react-icons/md";
import { motion, AnimatePresence } from "framer-motion";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { calculateShopsDeliveryMetrics } from "../../utils/location.js";

const cardVariants = {
  hidden: { opacity: 0, y: 20 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", stiffness: 120, damping: 16 },
  },
};

const UserDashboard = () => {
  const navigate = useNavigate();
  const inspirationRef = useRef(null);
  const brandsRef = useRef(null);
  const dropdownRef = useRef(null);

  const userState = useSelector((state) => state.user);
  const { userData } = useSelector((state) => state.user);

  const [activeTab, setActiveTab] = useState("delivery");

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

  const filteredShops = useMemo(() => {
    let result = [...(shops || [])];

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
  }, [shops, selectedCategory, rating4Plus, pureVeg, fastDelivery, selectedSort]);

  const scrollInspiration = (direction) => {
    if (inspirationRef.current) {
      inspirationRef.current.scrollBy({
        left: direction === "left" ? -300 : 300,
        behavior: "smooth",
      });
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
    setSelectedCategory("All");
    setRating4Plus(false);
    setPureVeg(false);
    setFastDelivery(false);
    setHasOffers(false);
    setSelectedSort("Relevance");
  };

  const hasActiveFilters =
    selectedCategory !== "All" ||
    rating4Plus ||
    pureVeg ||
    fastDelivery ||
    hasOffers ||
    selectedSort !== "Relevance";

  return (
    <div className="w-full min-h-screen bg-white flex flex-col items-center antialiased text-slate-800 font-sans pb-24 overflow-x-hidden">
      <Nav />

      <div className="w-full border-b border-gray-200 bg-white sticky top-20 z-40">
        <div className="max-w-7xl mx-auto px-4 md:px-8 flex items-center gap-6 sm:gap-12 overflow-x-auto scrollbar-none">

          <button
            onClick={() => setActiveTab("delivery")}
            className={`flex items-center gap-3 py-4 border-b-2 transition-all cursor-pointer whitespace-nowrap group ${activeTab === "delivery"
                ? "border-[#E23744] text-[#E23744]"
                : "border-transparent text-gray-500 hover:text-gray-900"
              }`}
          >
            <div
              className={`w-12 h-12 rounded-full flex items-center justify-center transition-all ${activeTab === "delivery"
                  ? "bg-[#FCEEC0] text-[#E23744]"
                  : "bg-gray-100 text-gray-500 group-hover:bg-gray-200"
                }`}
            >
              <MdOutlineDeliveryDining size={28} />
            </div>
            <div className="text-left">
              <span className="block text-base sm:text-lg font-bold leading-none">
                Delivery
              </span>
              <span className="text-[11px] text-gray-400 font-medium hidden sm:block mt-1">
                Food delivered at your doorstep
              </span>
            </div>
          </button>

          <button
            onClick={() => setActiveTab("dining")}
            className={`flex items-center gap-3 py-4 border-b-2 transition-all cursor-pointer whitespace-nowrap group ${activeTab === "dining"
                ? "border-[#E23744] text-[#E23744]"
                : "border-transparent text-gray-500 hover:text-gray-900"
              }`}
          >
            <div
              className={`w-12 h-12 rounded-full flex items-center justify-center transition-all ${activeTab === "dining"
                  ? "bg-[#E5F3F3] text-[#008080]"
                  : "bg-gray-100 text-gray-500 group-hover:bg-gray-200"
                }`}
            >
              <MdOutlineDinnerDining size={26} />
            </div>
            <div className="text-left">
              <span className="block text-base sm:text-lg font-bold leading-none">
                Dining Out
              </span>
              <span className="text-[11px] text-gray-400 font-medium hidden sm:block mt-1">
                Explore top curated restaurants
              </span>
            </div>
          </button>

          <button
            onClick={() => setActiveTab("nightlife")}
            className={`flex items-center gap-3 py-4 border-b-2 transition-all cursor-pointer whitespace-nowrap group ${activeTab === "nightlife"
                ? "border-[#E23744] text-[#E23744]"
                : "border-transparent text-gray-500 hover:text-gray-900"
              }`}
          >
            <div
              className={`w-12 h-12 rounded-full flex items-center justify-center transition-all ${activeTab === "nightlife"
                  ? "bg-[#EDE8F5] text-[#6C5CE7]"
                  : "bg-gray-100 text-gray-500 group-hover:bg-gray-200"
                }`}
            >
              <MdOutlineLocalBar size={24} />
            </div>
            <div className="text-left">
              <span className="block text-base sm:text-lg font-bold leading-none">
                Nightlife
              </span>
              <span className="text-[11px] text-gray-400 font-medium hidden sm:block mt-1">
                Clubs, pubs & evening spots
              </span>
            </div>
          </button>
        </div>
      </div>

      <main className="w-full max-w-7xl flex flex-col gap-10 px-4 md:px-8 pt-6">

        {activeTab === "delivery" && (
          <>

            <div className="flex items-center gap-3 overflow-x-auto pb-2 scrollbar-none sticky top-38 bg-white z-30 py-3 border-b border-gray-100">

              <div className="relative" ref={dropdownRef}>
                <button
                  onClick={() => setShowSortDropdown(!showSortDropdown)}
                  className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm ${selectedSort !== "Relevance"
                      ? "border-[#E23744] bg-[#FFF5F6] text-[#E23744]"
                      : "border-gray-300 text-gray-700 bg-white hover:bg-gray-50"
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
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 8 }}
                      className="absolute left-0 mt-2 w-52 bg-white border border-gray-200 rounded-xl shadow-xl z-50 py-2"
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
                          className={`w-full px-4 py-2 text-left text-xs font-medium flex items-center justify-between hover:bg-gray-50 transition-colors ${selectedSort === opt
                              ? "text-[#E23744] font-bold bg-[#FFF5F6]"
                              : "text-gray-700"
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
                className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm whitespace-nowrap ${rating4Plus
                    ? "border-[#E23744] bg-[#FFF5F6] text-[#E23744]"
                    : "border-gray-300 text-gray-700 bg-white hover:bg-gray-50"
                  }`}
              >
                <FiStar className="text-amber-500 fill-amber-500 text-xs" />
                <span>Rating: 4.0+</span>
              </button>

              <button
                onClick={() => setPureVeg(!pureVeg)}
                className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm whitespace-nowrap ${pureVeg
                    ? "border-green-600 bg-green-50 text-green-700"
                    : "border-gray-300 text-gray-700 bg-white hover:bg-gray-50"
                  }`}
              >
                <span className="w-2.5 h-2.5 rounded-full border border-green-600 bg-green-600" />
                <span>Pure Veg</span>
              </button>

              <button
                onClick={() => setFastDelivery(!fastDelivery)}
                className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm whitespace-nowrap ${fastDelivery
                    ? "border-[#E23744] bg-[#FFF5F6] text-[#E23744]"
                    : "border-gray-300 text-gray-700 bg-white hover:bg-gray-50"
                  }`}
              >
                <FiZap className="text-amber-500 fill-amber-500 text-xs" />
                <span>Fast Delivery</span>
              </button>

              <button
                onClick={() => setHasOffers(!hasOffers)}
                className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm whitespace-nowrap ${hasOffers
                    ? "border-[#E23744] bg-[#FFF5F6] text-[#E23744]"
                    : "border-gray-300 text-gray-700 bg-white hover:bg-gray-50"
                  }`}
              >
                <FiPercent className="text-blue-500 text-xs" />
                <span>Great Offers</span>
              </button>

              {hasActiveFilters && (
                <button
                  onClick={clearAllFilters}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-gray-500 hover:text-[#E23744] hover:bg-red-50 flex items-center gap-1 transition-all"
                >
                  <FiX size={14} />
                  <span>Clear All</span>
                </button>
              )}
            </div>

            <section className="w-full bg-[#f8f8f8] rounded-3xl p-6 sm:p-8">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
                    Inspiration for your first order
                  </h2>
                  <p className="text-xs sm:text-sm text-gray-500 mt-1">
                    Top categories handpicked for {city}
                  </p>
                </div>
                <div className="hidden sm:flex gap-2">
                  <button
                    onClick={() => scrollInspiration("left")}
                    className="w-9 h-9 rounded-full bg-white shadow-md border border-gray-200 flex items-center justify-center text-gray-700 hover:text-[#E23744] cursor-pointer"
                  >
                    <FiChevronLeft size={18} />
                  </button>
                  <button
                    onClick={() => scrollInspiration("right")}
                    className="w-9 h-9 rounded-full bg-white shadow-md border border-gray-200 flex items-center justify-center text-gray-700 hover:text-[#E23744] cursor-pointer"
                  >
                    <FiChevronRight size={18} />
                  </button>
                </div>
              </div>

              <div
                ref={inspirationRef}
                className="flex items-center gap-6 sm:gap-8 overflow-x-auto scrollbar-none pb-2 scroll-smooth"
              >
                {category.map((item) => {
                  const isSelected = selectedCategory === item.category;
                  return (
                    <button
                      key={item.category}
                      onClick={() =>
                        setSelectedCategory(isSelected ? "All" : item.category)
                      }
                      className="flex flex-col items-center gap-2.5 flex-shrink-0 group cursor-pointer"
                    >
                      <div
                        className={`w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden p-1 border-2 transition-all duration-300 shadow-sm ${isSelected
                            ? "border-[#E23744] scale-105 shadow-md"
                            : "border-transparent group-hover:border-gray-300"
                          }`}
                      >
                        <img
                          src={item.image}
                          alt={item.category}
                          className="w-full h-full object-cover rounded-full group-hover:scale-108 transition-transform duration-300"
                        />
                      </div>
                      <span
                        className={`text-sm font-semibold transition-colors ${isSelected
                            ? "text-[#E23744] font-bold"
                            : "text-gray-700 group-hover:text-gray-900"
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
                <div className="flex items-center justify-between mb-5">
                  <h2 className="text-xl sm:text-2xl font-extrabold text-gray-900 tracking-tight">
                    Top restaurant chains in {city}
                  </h2>
                  <div className="hidden sm:flex gap-2">
                    <button
                      onClick={() => scrollBrands("left")}
                      className="w-8 h-8 rounded-full bg-white shadow-md border border-gray-200 flex items-center justify-center text-gray-700 hover:text-[#E23744] cursor-pointer"
                    >
                      <FiChevronLeft size={16} />
                    </button>
                    <button
                      onClick={() => scrollBrands("right")}
                      className="w-8 h-8 rounded-full bg-white shadow-md border border-gray-200 flex items-center justify-center text-gray-700 hover:text-[#E23744] cursor-pointer"
                    >
                      <FiChevronRight size={16} />
                    </button>
                  </div>
                </div>

                <div
                  ref={brandsRef}
                  className="flex items-center gap-4 sm:gap-6 overflow-x-auto scrollbar-none pb-2 scroll-smooth"
                >
                  {shops.slice(0, 8).map((shop) => (
                    <div
                      key={shop._id}
                      onClick={() => navigate(`/menu/${shop._id}`)}
                      className="flex-shrink-0 w-36 sm:w-44 bg-white rounded-2xl border border-gray-100 p-3 shadow-sm hover:shadow-md transition-all cursor-pointer flex flex-col items-center text-center group"
                    >
                      <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden border border-gray-100 mb-2 shadow-inner">
                        <img
                          src={shop.image}
                          alt={shop.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                      </div>
                      <h4 className="font-bold text-sm text-gray-800 truncate w-full">
                        {shop.name}
                      </h4>
                      <p className="text-[11px] font-semibold text-green-600 mt-0.5">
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
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
                    Delivery Restaurants in {city}
                  </h2>
                  <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                    Showing {filteredShops.length} restaurants offering online delivery
                  </p>
                </div>
              </div>

              {filteredShops.length === 0 ? (
                <div className="w-full py-16 flex flex-col items-center justify-center text-center bg-gray-50 rounded-3xl border border-dashed border-gray-200">
                  <div className="w-16 h-16 rounded-full bg-red-50 text-[#E23744] flex items-center justify-center text-3xl mb-3">
                    🍽️
                  </div>
                  <h3 className="text-lg font-bold text-gray-800">
                    No restaurants match your filters
                  </h3>
                  <p className="text-xs text-gray-500 mt-1 max-w-sm">
                    Try clearing some filters or searching for another cuisine in {city}.
                  </p>
                  <button
                    onClick={clearAllFilters}
                    className="mt-4 px-5 py-2.5 bg-[#E23744] text-white text-xs font-bold rounded-xl shadow-md hover:bg-[#cb202d] transition-all"
                  >
                    Reset All Filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
                  {filteredShops.map((shop) => (
                    <motion.div
                      key={shop._id}
                      variants={cardVariants}
                      whileHover={{ y: -6 }}
                      onClick={() => navigate(`/menu/${shop._id}`)}
                      className="bg-white rounded-2xl overflow-hidden border border-transparent hover:border-gray-200 hover:shadow-xl transition-all duration-300 cursor-pointer p-3 group"
                    >

                      <div className="relative aspect-[16/10] rounded-xl overflow-hidden bg-gray-100">
                        <img
                          src={shop.image}
                          alt={shop.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />

                        <button
                          onClick={(e) => toggleFavorite(shop._id, e)}
                          className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 backdrop-blur-md flex items-center justify-center shadow-md text-gray-600 hover:text-[#E23744] transition-colors"
                        >
                          <FiHeart
                            className={`text-sm ${favorites[shop._id]
                                ? "fill-[#E23744] text-[#E23744]"
                                : ""
                              }`}
                          />
                        </button>

                        <div className="absolute bottom-2.5 left-2.5 bg-[#256FEF] text-white text-[11px] font-black px-2.5 py-1 rounded-md shadow-md uppercase tracking-wider">
                          50% OFF up to ₹100
                        </div>

                        <div className="absolute bottom-2.5 right-2.5 bg-white/90 backdrop-blur-md text-gray-800 text-[11px] font-bold px-2 py-0.5 rounded-md shadow-sm">
                          {shop.deliveryTime || 30} mins • {shop.distance || "2.5 km"}
                        </div>
                      </div>

                      <div className="pt-3 pb-1">

                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-bold text-base text-gray-900 truncate">
                            {shop.name}
                          </h3>
                          <div className="bg-[#24963F] text-white text-xs font-bold px-2 py-0.5 rounded-md flex items-center gap-1 shrink-0 shadow-sm">
                            <span>{shop.rating || 4.2}</span>
                            <FiStar size={10} className="fill-white" />
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-xs text-gray-500 mt-1">
                          <p className="truncate max-w-[65%]">
                            {Array.isArray(shop.categories)
                              ? shop.categories.slice(0, 3).join(", ")
                              : shop.description || "North Indian, Chinese"}
                          </p>
                          <span className="font-medium shrink-0">
                            ₹{shop.priceForTwo || 300} for two
                          </span>
                        </div>

                        <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-500">
                          <div className="flex items-center gap-1.5 text-gray-600 font-medium">
                            <span className="text-xs">🛵</span>
                            <span>Free delivery above ₹199</span>
                          </div>
                          <span className="text-[#E23744] font-bold hover:underline">
                            View Menu →
                          </span>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {activeTab === "dining" && (
          <section className="w-full flex flex-col gap-8 py-4">
            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
                Trending Dining Out Spots in {city}
              </h2>
              <p className="text-sm text-gray-500 mt-1">
                Explore curated tables, ambient cafés, and fine-dining experiences
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[
                {
                  title: "Top Trending Spots",
                  places: "24 Places",
                  image: category[1]?.image,
                  badge: "TRENDING",
                },
                {
                  title: "Romantic Dining",
                  places: "18 Places",
                  image: category[2]?.image,
                  badge: "POPULAR",
                },
                {
                  title: "Rooftop Cafés",
                  places: "15 Places",
                  image: category[3]?.image,
                  badge: "SCENIC",
                },
                {
                  title: "Best Buffets",
                  places: "12 Places",
                  image: category[4]?.image,
                  badge: "ALL-YOU-CAN-EAT",
                },
              ].map((col, idx) => (
                <div
                  key={idx}
                  className="relative aspect-[4/5] rounded-2xl overflow-hidden group cursor-pointer shadow-md hover:shadow-xl transition-all"
                >
                  <img
                    src={col.image}
                    alt={col.title}
                    className="w-full h-full object-cover group-hover:scale-108 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                  <span className="absolute top-3 left-3 bg-black/60 backdrop-blur-md text-white text-[10px] font-bold px-2 py-0.5 rounded uppercase">
                    {col.badge}
                  </span>
                  <div className="absolute bottom-4 left-4 right-4 text-white">
                    <h4 className="font-bold text-lg leading-tight">{col.title}</h4>
                    <p className="text-xs text-gray-300 mt-1">{col.places} →</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8 mt-4">
              {shops.map((shop) => (
                <div
                  key={shop._id}
                  onClick={() => navigate(`/menu/${shop._id}`)}
                  className="bg-white rounded-2xl border border-gray-100 hover:shadow-lg transition-all p-3 cursor-pointer"
                >
                  <div className="aspect-[16/10] rounded-xl overflow-hidden bg-gray-100 relative">
                    <img
                      src={shop.image}
                      alt={shop.name}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute bottom-2.5 left-2.5 bg-black/70 backdrop-blur-sm text-white text-xs font-semibold px-2 py-0.5 rounded">
                      Table Booking Available
                    </div>
                  </div>
                  <div className="pt-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-gray-900">{shop.name}</h3>
                      <span className="bg-[#24963F] text-white text-xs font-bold px-2 py-0.5 rounded">
                        ★ {shop.rating || 4.2}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                      {shop.city || city} • ₹400 for two
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {activeTab === "nightlife" && (
          <section className="w-full flex flex-col gap-8 py-4">
            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
                Nightlife & Microbreweries in {city}
              </h2>
              <p className="text-sm text-gray-500 mt-1">
                Pubs, lounges, cocktail bars & live performances
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
              {shops.slice(0, 6).map((shop) => (
                <div
                  key={shop._id}
                  onClick={() => navigate(`/menu/${shop._id}`)}
                  className="bg-white rounded-2xl border border-gray-100 hover:shadow-lg transition-all p-3 cursor-pointer"
                >
                  <div className="aspect-[16/10] rounded-xl overflow-hidden bg-gray-100 relative">
                    <img
                      src={shop.image}
                      alt={shop.name}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-2.5 right-2.5 bg-[#6C5CE7] text-white text-[10px] font-bold px-2 py-0.5 rounded uppercase">
                      Lounge & Bar
                    </div>
                    <div className="absolute bottom-2.5 left-2.5 bg-black/70 backdrop-blur-sm text-white text-xs font-semibold px-2 py-0.5 rounded">
                      Open till 2:00 AM
                    </div>
                  </div>
                  <div className="pt-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-gray-900">{shop.name}</h3>
                      <span className="bg-[#24963F] text-white text-xs font-bold px-2 py-0.5 rounded">
                        ★ {shop.rating || 4.3}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                      Finger Food, Cocktails • ₹1,200 for two
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
};

export default UserDashboard;
