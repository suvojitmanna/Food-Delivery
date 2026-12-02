import { useMemo, useState, useEffect, useRef } from "react";
import { useSelector } from "react-redux";
import { motion, AnimatePresence } from "framer-motion";
import { FaStar, FaHeart, FaSearch, FaCrown } from "react-icons/fa";
import {
  FiFilter,
  FiGrid,
  FiTrendingUp,
  FiZap,
  FiAward,
  FiMic,
  FiX,
  FiArrowLeft,
  FiMapPin,
  FiArrowRight,
} from "react-icons/fi";
import ShopOfferBadge from "./ShopOfferBadge";
import { MdOutlineDirectionsBike } from "react-icons/md";
import { useNavigate } from "react-router-dom";
import { calculateShopsDeliveryMetrics } from "../utils/location";
import { isShopCurrentlyOpen, getShopTimingInfo } from "../utils/scheduleHelper";
import Nav from "./Nav";

const FILTER_OPTIONS = [
  "All",
  "Top Rated",
  "Fast Delivery",
  "Trending",
  "Luxury Dining",
  "Budget Friendly",
];

const CATEGORY_STRIP = [
  { icon: <FiAward />, title: "Top Rated", desc: "Premium restaurants" },
  { icon: <FiZap />, title: "Fast Delivery", desc: "Quickest delivery spots" },
  { icon: <FiTrendingUp />, title: "Trending", desc: "Most popular this week" },
  { icon: <FiFilter />, title: "Curated", desc: "Handpicked experiences" },
];

const AllRestaurantCard = () => {
  const navigate = useNavigate();
  const userState = useSelector((state) => state.user);
  const { userData, platformSettings } = useSelector((state) => state.user);
  const goldEnabled = platformSettings?.goldConfig?.enabled !== false;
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

  const municipality = selectedLocation?.city || userState?.city?.municipality || "your city";
  const rawShops = useMemo(() => userState?.shopInMyCity || [], [userState?.shopInMyCity]);
  const userCoordinates = useMemo(() => {
    if (selectedLocation?.latitude != null && selectedLocation?.longitude != null) {
      return [Number(selectedLocation.longitude), Number(selectedLocation.latitude)];
    }
    if (Array.isArray(selectedLocation?.coordinates) && selectedLocation.coordinates.length >= 2) {
      return selectedLocation.coordinates;
    }
    return userData?.location?.coordinates || null;
  }, [selectedLocation, userData]);

  const shops = useMemo(() => {
    return calculateShopsDeliveryMetrics(rawShops, userCoordinates);
  }, [rawShops, userCoordinates]);
  const [search, setSearch] = useState("");
  const [showStickySearch, setShowStickySearch] = useState(false);
  const lastScrollY = useRef(0);

  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      if (currentScrollY > 200) {
        if (currentScrollY > lastScrollY.current + 6) {
          setShowStickySearch(false);
        } else if (currentScrollY < lastScrollY.current - 6) {
          setShowStickySearch(true);
        }
      } else {
        setShowStickySearch(false);
      }
      lastScrollY.current = currentScrollY;
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);
  const [activeFilter, setActiveFilter] = useState("All");
  const [isListening, setIsListening] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const filterScrollRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [scrollLeft, setScrollLeft] = useState(0);
  const [favorites, setFavorites] = useState(() => {
    try {
      const savedFavs = localStorage.getItem("userFavorites");
      return savedFavs ? JSON.parse(savedFavs) : {};
    } catch (error) {
      console.error("Error reading favorites from local storage", error);
      return {};
    }
  });

  const recognitionRef = useRef(null);
  useEffect(() => {
    const timer = setTimeout(
      () => setIsLoading(false),
      shops.length > 0 ? 100 : 2000
    );
    return () => clearTimeout(timer);
  }, [shops.length]);

  useEffect(() => {
    try {
      localStorage.setItem("userFavorites", JSON.stringify(favorites));
    } catch (error) {
      console.error("Error saving favorites to local storage", error);
    }
  }, [favorites]);

  const toggleFavorite = (id) => {
    setFavorites((prev) => ({ ...prev, [id]: !prev[id] }));
  };
  useEffect(() => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = "en-US";

      recognition.onstart = () => setIsListening(true);

      recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        setSearch(transcript.replace(/[.]$/, ""));
      };
      recognition.onend = () => setIsListening(false);
      recognition.onerror = (event) => {
        console.error("Speech recognition error:", event.error);
        setIsListening(false);
      };

      recognitionRef.current = recognition;
    }
  }, []);

  const toggleListening = () => {
    if (!recognitionRef.current) {
      alert("Voice search is not supported in this browser.");
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
    } else {
      setSearch("");
      recognitionRef.current.start();
    }
  };

  const handleMouseDown = (e) => {
    setIsDragging(true);
    setStartX(e.pageX - filterScrollRef.current.offsetLeft);
    setScrollLeft(filterScrollRef.current.scrollLeft);
  };
  const handleMouseLeave = () => setIsDragging(false);
  const handleMouseUp = () => setIsDragging(false);
  const handleMouseMove = (e) => {
    if (!isDragging) return;
    e.preventDefault();
    const x = e.pageX - filterScrollRef.current.offsetLeft;
    const walk = (x - startX) * 2;
    filterScrollRef.current.scrollLeft = scrollLeft - walk;
  };
  const filteredRestaurants = useMemo(() => {
    let data = [...shops];
    const isSearching = Boolean(search.trim());

    if (!isSearching) {
      data = data.filter((shop) => isShopCurrentlyOpen(shop));
    }

    if (isSearching) {
      data = data.filter((shop) =>
        shop.name?.toLowerCase().includes(search.toLowerCase()),
      );
    }

    switch (activeFilter) {
      case "Top Rated":
        return data.sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0));
      case "Fast Delivery":
        return data.sort(
          (a, b) => (a.deliveryTime || 30) - (b.deliveryTime || 30),
        );
      case "Trending":
        return [...data].reverse();
      case "Luxury Dining":
        return data.filter((shop) => (Number(shop.rating) || 0) >= 4.5);
      case "Budget Friendly":
        return data.filter(
          (shop) =>
            shop.priceRange === "Budget" || shop.priceRange === "Affordable",
        );
      default:
        return data;
    }
  }, [shops, search, activeFilter]);

  return (
    <div className="min-h-screen bg-[#faf9f6] dark:bg-[black] antialiased text-gray-800 dark:text-zinc-200 transition-colors duration-200 pb-20">
      <Nav />
      <div
        className={`fixed top-16 left-0 w-full z-40 px-3.5 sm:px-6 lg:px-8 transition-all duration-300 transform ${showStickySearch
            ? "translate-y-0 opacity-100 pointer-events-auto"
            : "-translate-y-24 opacity-0 pointer-events-none"
          }`}
      >
        <div className="max-w-xl mx-auto bg-white/95 dark:bg-zinc-900/95 backdrop-blur-xl rounded-2xl shadow-xl border border-gray-200/80 dark:border-zinc-800 p-2">
          <div className="relative flex items-center h-11 rounded-xl bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 px-3 focus-within:border-[#E23744]">
            <FaSearch className="text-zinc-400 text-sm shrink-0" />
            <input
              type="text"
              placeholder="Search restaurants, cuisines or dishes..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-full px-2.5 bg-transparent outline-none text-xs sm:text-sm text-zinc-900 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 font-medium"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="p-1 rounded-full text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 mr-1 cursor-pointer"
              >
                <FiX className="text-sm" />
              </button>
            )}
            <button
              type="button"
              onClick={toggleListening}
              className={`p-1.5 rounded-lg transition cursor-pointer ${isListening ? "bg-red-100 text-[#E23744]" : "text-zinc-400 hover:text-[#E23744]"
                }`}
            >
              <FiMic className={`text-sm ${isListening ? "animate-pulse" : ""}`} />
            </button>
          </div>
        </div>
      </div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 sm:pt-28">
        <div className="relative overflow-hidden rounded-[32px] bg-gradient-to-br from-zinc-950 via-zinc-900 to-black p-8 md:p-14 text-white mb-10 shadow-2xl border border-zinc-800">
          <div className="flex items-center gap-3 sm:gap-4 relative z-20">
            <button
              onClick={() => navigate(-1)}
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/10 backdrop-blur-md shadow-lg flex shrink-0 items-center justify-center text-white transition-all duration-300 hover:scale-105 active:scale-95 cursor-pointer"
            >
              <FiArrowLeft className="text-lg sm:text-xl" />
            </button>

            <span className="px-4 py-1.5 sm:py-2 rounded-full bg-[#E23744]/20 border border-[#E23744]/40 text-[9px] sm:text-[10px] tracking-[0.2em] uppercase font-bold text-[#FF5A60] backdrop-blur-md whitespace-nowrap shadow-sm">
              Vingo Food Discovery
            </span>
          </div>

          <div className="absolute top-0 right-0 w-80 h-80 bg-[#E23744]/15 blur-[120px] rounded-full pointer-events-none" />

          <div className="relative z-10 flex flex-col gap-6 max-w-4xl mt-8 md:mt-10">
            <h1 className="text-4xl md:text-6xl font-black tracking-tight leading-[1.1]">
              Explore the best <br className="hidden sm:inline" />
              restaurants in{" "}
              <span className="text-[#FF5A60]">{municipality}</span>
            </h1>

            <p className="text-zinc-300 max-w-xl text-base md:text-lg leading-relaxed font-normal">
              Discover premium dining experiences, lightning-fast delivery,
              trending cafés, and handpicked local favorites.
            </p>

            <div className="relative w-full max-w-xl mt-2 group flex items-center">
              <FaSearch className="absolute left-5 text-zinc-400 transition-colors group-focus-within:text-[#E23744] z-10" />
              <input
                type="text"
                placeholder="Search restaurants, cuisines or dishes..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full h-14 rounded-2xl bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white pl-14 pr-16 outline-none transition-all duration-300 focus:ring-4 focus:ring-[#E23744]/20 shadow-lg font-medium placeholder:text-zinc-400 dark:placeholder:text-zinc-500 border border-transparent dark:border-zinc-700"
              />
              <button
                onClick={toggleListening}
                className={`absolute right-3 p-2.5 rounded-xl transition-all duration-300 flex items-center justify-center z-10 cursor-pointer ${isListening
                  ? "bg-red-100 dark:bg-red-950/60 text-[#E23744]"
                  : "text-zinc-400 hover:text-[#E23744] hover:bg-zinc-100 dark:hover:bg-zinc-700"
                  }`}
              >
                <FiMic
                  className={`text-lg ${isListening ? "animate-pulse scale-110" : ""}`}
                />
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 flex-wrap mb-8">
          <div
            ref={filterScrollRef}
            onMouseDown={handleMouseDown}
            onMouseLeave={handleMouseLeave}
            onMouseUp={handleMouseUp}
            onMouseMove={handleMouseMove}
            className={`flex gap-2.5 overflow-x-auto pb-2 -mb-2 scrollbar-none snap-x mask-gradient transition-all ${isDragging ? "cursor-grabbing select-none" : "cursor-grab"
              }`}
          >
            {FILTER_OPTIONS.map((filter, index) => (
              <button
                key={index}
                onClick={() => {
                  if (!isDragging) setActiveFilter(filter);
                }}
                className={`whitespace-nowrap px-5 py-3 rounded-xl text-xs font-bold uppercase tracking-wider transition-all duration-300 snap-center cursor-pointer ${isDragging ? "pointer-events-none" : ""
                  }
              ${activeFilter === filter
                    ? "bg-[#E23744] text-white shadow-lg shadow-[#E23744]/25"
                    : "bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border border-zinc-200/60 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800"
                  }`}
              >
                {filter}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
            <FiGrid className="text-sm" />
            <span>
              {isLoading ? "..." : filteredRestaurants.length} Restaurants Found
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-14">
          {CATEGORY_STRIP.map((item, idx) => (
            <div
              key={idx}
              className="bg-white dark:bg-zinc-900 rounded-2xl p-5 border border-zinc-100 dark:border-zinc-800 shadow-sm hover:shadow-md transition-shadow duration-300 flex flex-col sm:flex-row sm:items-center gap-4"
            >
              <div className="w-12 h-12 rounded-xl bg-red-50 dark:bg-red-950/40 text-[#E23744] flex items-center justify-center text-lg shrink-0">
                {item.icon}
              </div>
              <div>
                <h3 className="font-bold text-zinc-900 dark:text-white text-sm">{item.title}</h3>
                <p className="text-xs text-zinc-400 dark:text-zinc-500 mt-0.5">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 ">
          <AnimatePresence mode="popLayout">
            {isLoading
              ? Array.from({ length: 8 }).map((_, idx) => (
                <SkeletonCard key={`skeleton-${idx}`} />
              ))
              : filteredRestaurants.map((shop, index) => (
                <RestaurantCard
                  key={shop._id || index}
                  shop={shop}
                  index={index}
                  municipality={municipality}
                  goldEnabled={goldEnabled}
                  isFavorite={!!favorites[shop._id || index]}
                  onToggleFavorite={() => toggleFavorite(shop._id || index)}
                />
              ))}
          </AnimatePresence>
        </div>

        {!isLoading && filteredRestaurants.length === 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center justify-center py-20 text-center max-w-sm mx-auto"
          >
            <div className="w-16 h-16 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-400 dark:text-zinc-500 mb-4 text-xl">
              <FiFilter />
            </div>
            <h2 className="text-xl font-bold text-zinc-900 dark:text-white">
              No restaurants match
            </h2>
            <p className="text-zinc-400 dark:text-zinc-500 text-sm mt-1">
              We couldn't find anything matching your filters. Try adjusting your
              search query or criteria.
            </p>
          </motion.div>
        )}
      </div>
    </div>
  );
};

const SkeletonCard = () => {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.3 }}
      className="bg-white dark:bg-zinc-900 rounded-3xl overflow-hidden border border-zinc-100 dark:border-zinc-800 shadow-sm flex flex-col h-full animate-pulse"
    >
      <div className="h-52 bg-zinc-200 dark:bg-zinc-800 shrink-0 w-full"></div>
      <div className="p-4 flex flex-col flex-grow justify-between gap-3">
        <div className="flex flex-col gap-2.5 border-b border-zinc-100 dark:border-zinc-800 pb-3">
          <div className="flex gap-2">
            <div className="h-5 w-16 bg-zinc-200 dark:bg-zinc-800 rounded-lg"></div>
            <div className="h-5 w-16 bg-zinc-200 dark:bg-zinc-800 rounded-lg"></div>
          </div>
          <div className="h-4 w-full bg-zinc-200 dark:bg-zinc-800 rounded mt-2"></div>
          <div className="h-4 w-2/3 bg-zinc-200 dark:bg-zinc-800 rounded"></div>
        </div>
        <div className="flex items-center justify-between pt-1">
          <div className="flex flex-col gap-2">
            <div className="h-3 w-16 bg-zinc-200 dark:bg-zinc-800 rounded"></div>
            <div className="h-3 w-12 bg-zinc-200 dark:bg-zinc-800 rounded"></div>
          </div>
          <div className="h-9 w-24 bg-zinc-200 dark:bg-zinc-800 rounded-xl"></div>
        </div>
      </div>
    </motion.div>
  );
};

const RestaurantCard = ({
  shop,
  municipality,
  goldEnabled = true,
  isFavorite,
  onToggleFavorite,
}) => {
  const navigate = useNavigate();

  const distanceNumber = parseFloat(shop.distance);
  const isZeroDistance = shop.distance && distanceNumber === 0;
  const timing = getShopTimingInfo(shop);
  const isOffline = !timing.isCurrentlyOpen;
  const isRushMode = shop.rushMode === true && !isOffline;
  const prepTime = shop.preparationTime || 15;
  const baseDeliveryTime = (shop.deliveryTime || 30) + (isRushMode ? 15 : 0);

  const displayTime = isZeroDistance
    ? prepTime + baseDeliveryTime
    : baseDeliveryTime;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={{
        opacity: { duration: 0.2 },
        layout: { type: "spring", stiffness: 500, damping: 40 },
      }}
      whileHover={{ y: isOffline ? 0 : -6 }}
      className={`group bg-white dark:bg-zinc-900 rounded-3xl overflow-hidden border ${isOffline
          ? "border-rose-200 dark:border-rose-950/40 opacity-90"
          : "border-zinc-100 dark:border-zinc-800 hover:border-orange-300 dark:hover:border-zinc-700"
        } shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col h-full`}
    >
      <div
        className="relative h-52 overflow-hidden bg-zinc-100 dark:bg-zinc-800 shrink-0 cursor-pointer"
        onClick={() => navigate(`/menu/${shop._id}`)}
      >
        {shop.image ? (
          <img
            src={shop.image}
            alt={shop.name}
            loading="lazy"
            className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out ${isOffline ? "grayscale contrast-75 brightness-75" : ""
              }`}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-zinc-800 to-zinc-900 text-zinc-400 text-3xl font-black">
            {(shop.name?.[0] || "R").toUpperCase()}
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

        {isOffline && (
          <div className="absolute inset-0 bg-black/70 backdrop-blur-[2px] flex flex-col items-center justify-center p-3 text-center z-10">
            <span className="px-3 py-1 rounded-full bg-rose-600 text-white text-xs font-black uppercase tracking-wider shadow-lg flex items-center gap-1.5 animate-pulse">
              <span className="w-2 h-2 rounded-full bg-white"></span>
              <span>CLOSED</span>
            </span>
            <span className="text-xs text-rose-200 mt-1.5 font-bold">
              {timing.nextOpenText || "Opens next day"}
            </span>
            <span className="text-[10px] text-zinc-300 mt-0.5 font-medium">
              Timing: {timing.formattedOpen} – {timing.formattedClose}
            </span>
          </div>
        )}

        <button
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onToggleFavorite();
          }}
          className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md flex items-center justify-center shadow-sm active:scale-90 transition-transform cursor-pointer z-20"
        >
          <FaHeart
            className={`text-sm transition-colors ${isFavorite ? "text-[#E23744]" : "text-zinc-500 hover:text-red-400"}`}
          />
        </button>

        <div className="absolute top-4 left-4 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md px-2.5 py-1.5 rounded-xl flex items-center gap-1.5 shadow-sm border border-black/5 dark:border-white/10 z-20">
          <FaStar className="text-amber-500 text-xs" />
          <span className="font-bold text-xs text-zinc-800 dark:text-zinc-100">
            {shop.rating ? Number(shop.rating).toFixed(1) : "New"}
          </span>
          {shop.totalReviews > 0 && (
            <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-medium border-l border-zinc-300 dark:border-zinc-700 pl-1.5">
              {shop.totalReviews >= 1000
                ? `${(shop.totalReviews / 1000).toFixed(1).replace(/\.0$/, "")}k`
                : shop.totalReviews}
            </span>
          )}
        </div>

        <div className="absolute bottom-4 left-4 right-4 text-white z-10">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[9px] uppercase tracking-wider text-[#FF5A60] font-bold">
              {shop.city || municipality}
            </span>
            {shop.outletName && (
              <>
                <span className="text-[9px] text-white/50">•</span>
                <span className="text-[9px] font-bold text-orange-200 uppercase tracking-wider">
                  {shop.outletName}
                </span>
              </>
            )}
            {shop.isFranchise && (
              <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-wider text-amber-300 bg-black/50 backdrop-blur-xs px-2 py-0.5 rounded-full border border-amber-400/40 shadow-xs">
                ⭐ Official Franchise
              </span>
            )}
            {goldEnabled && shop.isGoldPartner !== false && (
              <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-wider text-amber-950 dark:text-amber-300 bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-300 dark:bg-none dark:bg-zinc-950/90 backdrop-blur-xs px-2 py-0.5 rounded-full border border-amber-400 dark:border-amber-400/60 shadow-xs">
                <FaCrown size={9} className="text-amber-900 dark:text-amber-400" />
                GOLD{Number(shop.goldExtraDiscountPercent ?? 10) > 0 ? ` • ${Number(shop.goldExtraDiscountPercent ?? 10)}% OFF` : ""}
              </span>
            )}
          </div>
          <h2 className="text-xl font-bold tracking-tight mt-0.5 line-clamp-1 flex items-center gap-2">
            <span>{shop.name}</span>
            {shop.outletName && (
              <span className="text-xs font-medium text-zinc-300 font-sans truncate">
                ({shop.outletName})
              </span>
            )}
            {isOffline && (
              <span className="text-[10px] px-2 py-0.5 rounded-md bg-rose-600 text-white font-extrabold uppercase shrink-0">
                Offline
              </span>
            )}
            {isRushMode && (
              <span className="text-[10px] px-2 py-0.5 rounded-md bg-amber-500 text-white font-extrabold uppercase shrink-0 animate-pulse">
                ⚡ Busy
              </span>
            )}
          </h2>
        </div>
      </div>

      <div className="p-4 flex flex-col flex-grow justify-between gap-3">
        <div className="flex flex-col gap-2.5 border-b border-zinc-100 dark:border-zinc-800 pb-3">
          {Array.isArray(shop.categories) && shop.categories.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {shop.categories.slice(0, 3).map((cat, i) => (
                <span
                  key={i}
                  className="px-2.5 py-0.5 rounded-lg bg-zinc-50 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 text-[11px] font-medium border border-zinc-100 dark:border-zinc-700"
                >
                  {cat}
                </span>
              ))}
            </div>
          )}

          <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed line-clamp-1 font-medium">
            {shop.address || [shop.city, shop.state].filter(Boolean).join(", ")}
          </p>

          {!isOffline && shop.bestOffer && (
            <ShopOfferBadge bestOffer={shop.bestOffer} />
          )}
        </div>

        <div className="flex items-center justify-between pt-1">
          <div className="flex flex-col gap-1.5">
            {shop.distance && (
              <div className="flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400">
                <FiMapPin className="text-[#E23744] text-xs" />
                <span className="text-[11px] font-medium">
                  {shop.distance} away
                </span>
              </div>
            )}
            <div className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-300">
              <MdOutlineDirectionsBike className={`text-xs ${isRushMode ? "text-amber-500" : "text-green-600 dark:text-green-400"}`} />
              <span className="text-xs font-semibold">{displayTime} mins</span>
              {isRushMode && (
                <span className="text-[10px] font-black text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 px-1.5 py-0.5 rounded border border-amber-200 dark:border-amber-800">
                  ⚡ Rush
                </span>
              )}
            </div>
          </div>

          <button
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold transition-all duration-300 shadow-md group/btn cursor-pointer ${isOffline
                ? "bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900 shadow-none hover:bg-rose-100"
                : "bg-[#E23744] hover:bg-[#d02835] text-white shadow-[#E23744]/20"
              }`}
            onClick={() => navigate(`/menu/${shop._id}`)}
          >
            {isOffline ? "Closed • View" : "View Menu"}
            <FiArrowRight className="transition-transform duration-300 group-hover/btn:translate-x-1" />
          </button>
        </div>
      </div>
    </motion.div>
  );
};

export default AllRestaurantCard;
