import { useState, useRef, useEffect, useMemo } from "react";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";
import { FaStar } from "react-icons/fa";
import { FaCrown } from "react-icons/fa6";
import {
  FiX,
  FiArrowLeft,
  FiSearch,
  FiClock,
  FiMapPin,
  FiShare2,
  FiMenu,
  FiChevronRight,
  FiChevronDown,
  FiNavigation,
  FiCheckCircle,
  FiTag,
  FiInfo,
  FiCopy,
  FiCheck,
} from "react-icons/fi";
import { useNavigate, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { addToCart, removeFromCart, setShopSchedule, clearShopSchedule } from "../redux/cartSlice";
import { calculateShopsDeliveryMetrics } from "../utils/location";
import {
  getAvailableDates,
  getScheduleSlotsForShop,
  isScheduleSlotAvailable,
  getShopTimingInfo,
  isShopCurrentlyOpen,
} from "../utils/scheduleHelper";
import ScheduleSlotPicker from "./ScheduleSlotPicker";
import { glassToast, serverUrl } from "../config";
import { normalizeCoupons } from "../utils/dummyCoupons";
import { isUserGoldActive } from "../utils/goldMembership";

const MenuCard = () => {
  const { id, shopId } = useParams();
  const modalRef = useRef();
  const searchInputRef = useRef();
  const [expandedItem, setExpandedItem] = useState(null);
  const [selectedItem, setSelectedItem] = useState(null);
  const [isSearchActive, setIsSearchActive] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [vegOnly, setVegOnly] = useState(false);
  const [nonVegOnly, setNonVegOnly] = useState(false);
  const [activeCategory, setActiveCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [showStickySearch, setShowStickySearch] = useState(true);
  const lastScrollY = useRef(0);

  useEffect(() => {
    const handleScroll = () => {
      if (searchQuery.trim()) {
        setShowStickySearch(true);
        return;
      }
      const currentScrollY = window.scrollY;
      if (currentScrollY <= 30) {
        setShowStickySearch(true);
      } else if (currentScrollY > lastScrollY.current + 6) {
        setShowStickySearch(false);
      } else if (currentScrollY < lastScrollY.current - 6) {
        setShowStickySearch(true);
      }
      lastScrollY.current = currentScrollY;
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [searchQuery]);
  const [showSchedule, setShowSchedule] = useState(false);
  const [showDeliveryPicker, setShowDeliveryPicker] = useState(false);
  const [showFullPickerModal, setShowFullPickerModal] = useState(false);
  const [showOtherBranches, setShowOtherBranches] = useState(false);
  const scheduleRef = useRef(null);

  const availableDates = useMemo(() => getAvailableDates(), []);
  const [activeScheduleDate, setActiveScheduleDate] = useState(() => {
    return availableDates[0]?.dateStr || new Date().toISOString().split("T")[0];
  });

  const [selectedSchedule, setSelectedSchedule] = useState(() => {
    try {
      const saved = sessionStorage.getItem(`selectedSchedule_${id || shopId}`);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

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

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (scheduleRef.current && !scheduleRef.current.contains(event.target)) {
        setShowSchedule(false);
        setShowDeliveryPicker(false);
      }
    };
    if (showSchedule || showDeliveryPicker) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showSchedule, showDeliveryPicker]);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const carts = useSelector((state) => state.cart.carts);
  const { itemsInMyCity, shopInMyCity, loading, userData, platformSettings } = useSelector((state) => state.user);
  const shop = shopInMyCity?.find((item) => item._id === (id || shopId));
  const goldConfig = platformSettings?.goldConfig || { enabled: true, minOrderValue: 199, maxFreeDeliveryKm: 7 };
  const userGoldActive = goldConfig?.enabled !== false && isUserGoldActive(userData);
  const isShopGoldPartner = goldConfig?.enabled !== false && shop?.isGoldPartner !== false;

  const siblingOutlets = useMemo(() => {
    if (!shop || !Array.isArray(shopInMyCity)) return [];
    const currentName = shop.name?.toLowerCase().trim();
    const currentOwner = (shop.owner?._id || shop.owner)?.toString();
    return shopInMyCity.filter((s) => {
      if (s._id === shop._id) return false;
      const sameOwner = Boolean(currentOwner) && (s.owner?._id || s.owner)?.toString() === currentOwner;
      const sameName = Boolean(currentName) && s.name?.toLowerCase().trim() === currentName;
      return sameOwner || sameName;
    });
  }, [shop, shopInMyCity]);

  useEffect(() => {
    const targetShopId = shop?._id || id || shopId;
    if (!targetShopId) return;

    const timer = setTimeout(() => {
      if (carts[targetShopId]?.schedule) {
        setSelectedSchedule(carts[targetShopId].schedule);
        return;
      }

      try {
        const saved = sessionStorage.getItem(`selectedSchedule_${targetShopId}`);
        if (saved) {
          const parsed = JSON.parse(saved);
          setSelectedSchedule(parsed);
          dispatch(setShopSchedule({ shopId: targetShopId, schedule: parsed }));
        } else {
          setSelectedSchedule(null);
        }
      } catch (e) {
        console.error("Menu schedule parse error:", e);
        setSelectedSchedule(null);
      }
    }, 0);

    return () => clearTimeout(timer);
  }, [shop?._id, id, shopId, carts, dispatch]);

  const scheduleAvailability = useMemo(() => {
    if (!selectedSchedule) return { available: true };
    return isScheduleSlotAvailable({
      selectedSchedule,
      openTime: shop?.openTime || "09:00",
      closeTime: shop?.closeTime || "22:00",
      minLeadMinutes: 60,
    });
  }, [selectedSchedule, shop?.openTime, shop?.closeTime]);
  const rawFilteredItems = useMemo(
    () =>
      itemsInMyCity?.filter(
        (item) => (item.shop?._id || item.shop)?.toString() === shop?._id?.toString(),
      ),
    [itemsInMyCity, shop?._id],
  );
  const calculatedDistanceInfo = useMemo(() => {
    if (!shop) return { distance: "2.5 km", time: "30-40 mins" };

    const userCoords =
      selectedLocation?.latitude != null && selectedLocation?.longitude != null
        ? [Number(selectedLocation.longitude), Number(selectedLocation.latitude)]
        : Array.isArray(selectedLocation?.coordinates) && selectedLocation.coordinates.length >= 2
          ? selectedLocation.coordinates
          : userData?.location?.coordinates || null;

    const [enhancedShop] = calculateShopsDeliveryMetrics([shop], userCoords);

    return {
      distance: enhancedShop?.distance || shop?.distance || "2.5 km",
      time: enhancedShop?.deliveryTime
        ? `${enhancedShop.deliveryTime} mins`
        : "30-40 mins",
    };
  }, [selectedLocation, userData, shop]);

  const openInfo = useMemo(() => {
    return getShopTimingInfo(shop);
  }, [shop]);

  const todayIndex = (new Date().getDay() + 6) % 7;

  const weeklySchedule = useMemo(() => {
    const days = [
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
      "Sunday",
    ];
    return days.map((day, idx) => ({
      day,
      timings: `${openInfo.formattedOpen} – ${openInfo.formattedClose}`,
      isToday: idx === todayIndex,
    }));
  }, [openInfo.formattedOpen, openInfo.formattedClose, todayIndex]);

  const activeSlotData = useMemo(() => {
    return getScheduleSlotsForShop({
      openTime: shop?.openTime || "09:00",
      closeTime: shop?.closeTime || "22:00",
      targetDateStr: activeScheduleDate,
      slotInterval: 30,
      minLeadMinutes: 60,
    });
  }, [shop?.openTime, shop?.closeTime, activeScheduleDate]);

  const handleSelectScheduleSlot = (slot) => {
    const dateObj = availableDates.find((d) => d.dateStr === activeScheduleDate) || availableDates[0];
    const slotInfo = {
      dateStr: activeScheduleDate,
      dateLabel: dateObj.label === "Today" || dateObj.label === "Tomorrow" ? dateObj.label : dateObj.fullDisplay,
      timeSlot: slot.label,
      startTime: slot.startTime,
      endTime: slot.endTime,
    };
    setSelectedSchedule(slotInfo);
    const targetShopId = shop?._id || id || shopId;
    if (targetShopId) {
      sessionStorage.setItem(`selectedSchedule_${targetShopId}`, JSON.stringify(slotInfo));
      sessionStorage.setItem(`deliveryMode_${targetShopId}`, "schedule");
      dispatch(setShopSchedule({ shopId: targetShopId, schedule: slotInfo }));
    }
    setShowDeliveryPicker(false);
  };

  const handleClearSchedule = () => {
    setSelectedSchedule(null);
    const targetShopId = shop?._id || id || shopId;
    if (targetShopId) {
      sessionStorage.removeItem(`selectedSchedule_${targetShopId}`);
      sessionStorage.setItem(`deliveryMode_${targetShopId}`, "now");
      dispatch(clearShopSchedule(targetShopId));
    }
  };

  const categories = useMemo(() => {
    const cats = rawFilteredItems?.map((item) => item.category).filter(Boolean) || [];
    return ["All", ...new Set(cats)];
  }, [rawFilteredItems]);

  const displayItems = useMemo(() => {
    return rawFilteredItems?.filter((item) => {
      if (
        searchQuery.trim() &&
        !item.name?.toLowerCase().includes(searchQuery.toLowerCase().trim())
      ) {
        return false;
      }
      if (vegOnly && item.type?.toLowerCase() !== "veg") return false;
      if (nonVegOnly && item.type?.toLowerCase() === "veg") return false;
      if (activeCategory !== "All" && item.category !== activeCategory) return false;
      return true;
    });
  }, [rawFilteredItems, searchQuery, vegOnly, nonVegOnly, activeCategory]);

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return rawFilteredItems || [];
    return rawFilteredItems?.filter((item) =>
      item.name.toLowerCase().includes(searchQuery.toLowerCase()),
    );
  }, [rawFilteredItems, searchQuery]);

  const targetShopId = shop?._id || id || shopId;
  const [shopCoupons, setShopCoupons] = useState([]);
  const [copiedCouponCode, setCopiedCouponCode] = useState("");
  const [expandedCouponTerms, setExpandedCouponTerms] = useState({});
  const [showOffers, setShowOffers] = useState(false);

  useEffect(() => {
    if (!targetShopId) return;
    let ignore = false;
    const fetchShopCoupons = async () => {
      try {
        const { data } = await axios.get(`${serverUrl}/api/coupon/available`, {
          params: { shopId: targetShopId },
          withCredentials: true,
        });
        if (!ignore && data.success && Array.isArray(data.coupons)) {
          setShopCoupons(normalizeCoupons(data.coupons));
        }
      } catch {
        if (!ignore) setShopCoupons([]);
      }
    };
    fetchShopCoupons();
    const handleRefresh = () => fetchShopCoupons();
    window.addEventListener("coupons-updated", handleRefresh);
    return () => {
      ignore = true;
      window.removeEventListener("coupons-updated", handleRefresh);
    };
  }, [targetShopId]);

  const handleCopyCouponCode = (code) => {
    navigator.clipboard?.writeText(code);
    setCopiedCouponCode(code);
    glassToast(`Code "${code}" copied to clipboard!`, "success");
    setTimeout(() => setCopiedCouponCode(""), 2000);
  };

  const toggleCouponTerms = (couponId) => {
    setExpandedCouponTerms((prev) => ({ ...prev, [couponId]: !prev[couponId] }));
  };
  const cartCount = useMemo(
    () => carts[targetShopId]?.items || {},
    [carts, targetShopId],
  );
  const previousCartList = useMemo(() => Object.values(cartCount).filter(Boolean), [cartCount]);
  const totalItems = previousCartList.reduce((sum, item) => sum + (item.quantity || 0), 0);
  const totalPrice = previousCartList.reduce((sum, item) => sum + (item.price || 0) * (item.quantity || 0), 0);
  const hasPreviousCart = totalItems > 0;
  const isScheduledForLater = Boolean(selectedSchedule && scheduleAvailability.available);

  const activeCarts = useMemo(() => {
    return Object.entries(carts || {}).filter(
      ([, c]) => c?.items && Object.keys(c.items).length > 0
    );
  }, [carts]);
  const totalRestaurants = activeCarts.length;

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (modalRef.current && !modalRef.current.contains(e.target)) {
        setSelectedItem(null);
      }
    };
    if (selectedItem)
      document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [selectedItem]);

  const getItemStockInfo = (item) => {
    const hasDailyLimit =
      item?.dailyQuantity !== null && item?.dailyQuantity !== undefined;
    const remaining = hasDailyLimit
      ? Math.max(0, Number(item.remainingQuantity ?? item.dailyQuantity))
      : null;
    const isOutOfStock =
      item?.isAvailable === false || (hasDailyLimit && remaining <= 0);
    return { hasDailyLimit, remaining, isOutOfStock };
  };

  const handleAdd = (item) => {
    const { hasDailyLimit, remaining, isOutOfStock } = getItemStockInfo(item);
    if (isOutOfStock) {
      glassToast(`⚠️ "${item.name}" is currently sold out.`, "error");
      return;
    }
    const currentCartQty = cartCount[item._id]?.quantity || 0;
    if (hasDailyLimit && currentCartQty >= remaining) {
      glassToast(
        `Only ${remaining} ${remaining === 1 ? "portion" : "portions"} of "${item.name}" left today.`,
        "error"
      );
      return;
    }
    if (!openInfo.isOpen && (!selectedSchedule || !scheduleAvailability.available)) {
      glassToast(
        `⚠️ ${shop?.name || "This restaurant"} is closed. Opens next day at ${openInfo.formattedOpen}.`,
        "error"
      );
      return;
    }
    dispatch(addToCart({ item, shop: shop || item.shop }));
  };
  const handleVegToggle = () => {
    setVegOnly(!vegOnly);
    if (!vegOnly) setNonVegOnly(false);
  };

  const handleNonVegToggle = () => {
    setNonVegOnly(!nonVegOnly);
    if (!nonVegOnly) setVegOnly(false);
  };

  const handleShare = async () => {
    const shareData = {
      title: shop?.name || "Restaurant Menu",
      text: `Order delicious food from ${shop?.name || "this restaurant"} on Food Delivery!`,
      url: window.location.href,
    };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch (err) {
        if (err.name !== "AbortError") {
          await navigator.clipboard?.writeText(window.location.href);
          glassToast("Link copied to clipboard!", "success");
        }
      }
    } else {
      await navigator.clipboard?.writeText(window.location.href);
      glassToast("Link copied to clipboard!", "success");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-white dark:bg-black pb-20 p-4">
        <div className="animate-pulse space-y-4">
          <div className="w-10 h-10 bg-gray-200 dark:bg-zinc-800 rounded-full"></div>
          <div className="w-3/4 h-8 bg-gray-200 dark:bg-zinc-800 rounded-lg"></div>
          <div className="w-full h-40 bg-gray-100 dark:bg-zinc-900 rounded-lg"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-black text-slate-800 dark:text-zinc-100 pb-32 font-sans relative transition-colors duration-200">
      <header
        className={`fixed top-0 left-0 w-full z-40 bg-[#FAF9F6]/95 dark:bg-black/95 backdrop-blur-xl border-b border-gray-200/80 dark:border-zinc-800 shadow-sm transition-all duration-300 transform ${showStickySearch
          ? "translate-y-0 opacity-100 pointer-events-auto"
          : "-translate-y-full opacity-0 pointer-events-none"
          }`}
      >
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-3 sm:gap-4">
          <button
            onClick={() => navigate(-1)}
            className="w-10 h-10 bg-gray-100 dark:bg-zinc-800 hover:bg-gray-200 dark:hover:bg-zinc-700 rounded-full flex items-center justify-center text-gray-700 dark:text-zinc-200 transition-colors shrink-0 cursor-pointer"
          >
            <FiArrowLeft className="text-xl" />
          </button>
          <div className="flex-1 relative max-w-xl mx-auto">
            {!openInfo.isOpen && !isScheduledForLater ? (
              <div className="flex items-center justify-center h-11 px-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs font-bold text-rose-700 dark:text-rose-300">
                ⏰ Shop closed • Opens next day at {openInfo.formattedOpen}
              </div>
            ) : (
              <div className="relative flex items-center h-11 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 px-3.5 focus-within:border-[#ff4d2d] transition-all shadow-xs">
                <FiSearch className="text-gray-400 dark:text-zinc-500 text-base shrink-0" />
                <input
                  type="text"
                  placeholder="Search dishes in menu..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-full px-2.5 bg-transparent outline-none text-xs sm:text-sm text-gray-800 dark:text-zinc-100 placeholder:text-gray-400 dark:placeholder:text-zinc-500 font-medium"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="p-1 rounded-full text-gray-400 hover:text-gray-600 dark:hover:text-zinc-300 mr-1 cursor-pointer"
                  >
                    <FiX className="text-sm" />
                  </button>
                )}
              </div>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleShare}
              aria-label="Share restaurant"
              title="Share"
              className="w-10 h-10 bg-gray-100 dark:bg-zinc-800 hover:bg-gray-200 dark:hover:bg-zinc-700 rounded-full flex items-center justify-center text-gray-700 dark:text-zinc-200 transition-colors shrink-0 cursor-pointer"
            >
              <FiShare2 className="text-lg" />
            </button>
          </div>
        </div>
      </header>

      <div className="pt-20 max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">

        {!openInfo.isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-5 bg-gradient-to-r from-rose-600 via-red-500 to-rose-700 text-white rounded-2xl p-4 sm:p-5 shadow-lg shadow-rose-600/25 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border border-rose-400/40"
          >
            <div className="flex items-center gap-3.5">
              <span className="w-11 h-11 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center text-2xl shrink-0 animate-pulse">
                🔴
              </span>
              <div>
                <h4 className="font-black text-sm sm:text-base tracking-tight flex items-center gap-2">
                  <span>Restaurant is Currently Closed</span>
                  <span className="text-[10px] uppercase font-black px-2 py-0.5 rounded-full bg-white/20">
                    Live Status
                  </span>
                </h4>
                <p className="text-xs text-rose-100 font-medium mt-0.5 leading-relaxed">
                  {shop?.name || "This restaurant"} is closed (Outlet timings: {openInfo.formattedOpen} – {openInfo.formattedClose}). Shop closed • {openInfo.nextOpenText}.
                  {shop?.scheduleForLater
                    ? " You can still choose a delivery slot and schedule your order for tomorrow!"
                    : " Please check back during operating hours."}
                </p>
              </div>
            </div>
            <span className="px-3.5 py-1.5 rounded-xl bg-white text-rose-600 font-black text-xs uppercase tracking-wider shrink-0 shadow-md">
              Store Closed
            </span>
          </motion.div>
        )}

        {shop?.isOpen !== false && shop?.rushMode === true && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-5 bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 text-white rounded-2xl p-4 sm:p-5 shadow-lg shadow-amber-500/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border border-amber-300/40"
          >
            <div className="flex items-center gap-3.5">
              <span className="w-11 h-11 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center text-2xl shrink-0 animate-bounce">
                ⚡
              </span>
              <div>
                <h4 className="font-black text-sm sm:text-base tracking-tight flex items-center gap-2">
                  <span>Delivery Partner Busy • Order Delay Expected</span>
                  <span className="text-[10px] uppercase font-black px-2 py-0.5 rounded-full bg-white/25 tracking-wider">
                    Rush Hour
                  </span>
                </h4>
                <p className="text-xs text-amber-50 font-medium mt-0.5 leading-relaxed">
                  Delivery partners are currently busy in this area due to high demand. Your order may be delayed for some time (+15 to 20 mins). We appreciate your patience!
                </p>
              </div>
            </div>
            <span className="px-3.5 py-1.5 rounded-xl bg-white text-amber-700 font-black text-xs uppercase tracking-wider shrink-0 shadow-md flex items-center gap-1.5">
              <span>High Demand</span>
            </span>
          </motion.div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-start">
          <div className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-10 space-y-4">
            <div
              ref={scheduleRef}
              className="rounded-2xl w-full bg-white dark:bg-zinc-900/80 border border-slate-200/70 dark:border-zinc-800/80 p-3.5 sm:p-5 md:px-6 md:py-4 shadow-[0_4px_20px_rgba(0,0,0,0.03)] dark:shadow-none relative transition-all"
            >
              <div className="flex justify-between items-start gap-3 sm:gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900 dark:text-white tracking-tight leading-tight">
                      {shop?.name || "Restaurant Name"}
                    </h1>
                    {shop?.outletName && (
                      <span className="inline-flex items-center text-xs font-bold text-[#ff4d2d] bg-orange-50 dark:bg-orange-950/40 px-2.5 py-0.5 rounded-full border border-orange-200 dark:border-orange-900/60 shrink-0">
                        📍 {shop.outletName}
                      </span>
                    )}
                    {shop?.isFranchise ? (
                      <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold text-amber-700 bg-amber-50 dark:bg-amber-950/40 px-2 sm:px-2.5 py-0.5 rounded-full border border-amber-300 dark:border-amber-800/60 shrink-0">
                        ⭐ Official Franchise Partner
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold text-[#24963F] bg-green-50 dark:bg-green-950/40 px-2 sm:px-2.5 py-0.5 rounded-full border border-green-200 dark:border-green-800/60 shrink-0">
                        <FiCheckCircle className="text-xs" />
                        <span>Verified Outlet</span>
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2.5 sm:gap-x-3 gap-y-1 mt-1.5 text-gray-500 dark:text-zinc-400 text-xs sm:text-sm font-medium">
                    <div className="flex items-start gap-1.5 min-w-0">
                      <FiMapPin className="text-[#E23744] shrink-0 mt-0.5 text-xs sm:text-sm" />
                      <span className="leading-snug break-words">
                        {shop?.address ||
                          [shop?.city, shop?.state].filter(Boolean).join(", ") ||
                          "Address not available"}
                      </span>
                    </div>

                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                        (shop?.name || "") + " " + (shop?.address || shop?.city || "")
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-bold text-[#E23744] hover:text-[#d32f2f] hover:underline shrink-0"
                    >
                      <FiNavigation className="text-[10px] sm:text-[11px]" />
                      <span>Get Directions</span>
                    </a>
                  </div>
                </div>

                <div className="flex flex-col items-center bg-[#24963F] text-white rounded-xl shadow-xs overflow-hidden shrink-0">
                  <div className="px-2 sm:px-2.5 py-1 flex items-center gap-1 font-bold text-xs sm:text-sm">
                    <span>{shop?.rating || "4.2"}</span>
                    <FaStar className="text-[10px]" />
                  </div>
                  <div className="bg-white dark:bg-zinc-800 text-gray-600 dark:text-zinc-300 text-[8px] sm:text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 w-full text-center border-t border-gray-100 dark:border-zinc-700">
                    Delivery
                  </div>
                </div>
              </div>

              {siblingOutlets.length > 0 && (
                <div className="mt-3 pt-3 border-t border-gray-100 dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => setShowOtherBranches((prev) => !prev)}
                    aria-expanded={showOtherBranches}
                    className="group w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl border border-orange-200/80 dark:border-zinc-700/80 bg-orange-50/70 hover:bg-orange-100/70 dark:bg-zinc-800/70 dark:hover:bg-zinc-800 transition-all cursor-pointer shadow-xs text-left"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-orange-100 dark:bg-orange-500/15 text-[#ff4d2d] border border-orange-200/70 dark:border-orange-500/20 flex items-center justify-center shrink-0">
                        <FiMapPin className="text-xs" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-extrabold text-gray-800 dark:text-zinc-100 leading-tight">
                            Other Branches
                          </span>
                          <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-[#ff4d2d]/10 text-[#ff4d2d] dark:bg-orange-500/20 dark:text-orange-300 tabular-nums">
                            {siblingOutlets.length}
                          </span>
                        </div>
                        <p className="text-[11px] font-medium text-gray-500 dark:text-zinc-400 truncate mt-0.5">
                          {shop?.name}
                          {shop?.outletName ? ` (${shop.outletName})` : ""}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[11px] font-bold text-[#ff4d2d] hidden sm:inline">
                        {showOtherBranches ? "Hide" : "Switch"}
                      </span>
                      <FiChevronDown
                        className={`text-sm text-gray-500 dark:text-zinc-400 group-hover:text-[#ff4d2d] transition-transform duration-300 ${showOtherBranches
                          ? "rotate-180 text-[#ff4d2d]"
                          : ""
                          }`}
                      />
                    </div>
                  </button>

                  <AnimatePresence initial={false}>
                    {showOtherBranches && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2, ease: "easeInOut" }}
                        className="overflow-hidden"
                      >
                        <div className="mt-2 p-2 rounded-xl bg-slate-50/90 dark:bg-zinc-950/60 border border-slate-200/70 dark:border-zinc-800 flex flex-col gap-1.5 max-h-56 overflow-y-auto">
                          {siblingOutlets.map((outlet) => {
                            const isBranchOpen = isShopCurrentlyOpen(outlet);
                            const hasDifferentBrand = Boolean(
                              outlet.name &&
                              shop?.name &&
                              outlet.name.toLowerCase().trim() !==
                              shop.name.toLowerCase().trim()
                            );
                            const branchTitle = hasDifferentBrand
                              ? outlet.outletName
                                ? `${outlet.name} (${outlet.outletName})`
                                : outlet.name
                              : outlet.outletName
                                ? `${outlet.city ? `${outlet.city} - ` : ""}${outlet.outletName}`
                                : outlet.city || outlet.name;

                            return (
                              <button
                                key={outlet._id}
                                type="button"
                                onClick={() => {
                                  setShowOtherBranches(false);
                                  setShowSchedule(false);
                                  setShowDeliveryPicker(false);
                                  setActiveCategory("All");
                                  setSearchQuery("");
                                  navigate(`/menu/${outlet._id}`);
                                }}
                                className="w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200/70 dark:border-zinc-800 hover:border-[#ff4d2d]/60 dark:hover:border-[#ff4d2d]/60 hover:bg-orange-50/70 dark:hover:bg-orange-950/20 transition-all cursor-pointer group/branch text-left"
                              >
                                <div className="flex items-center gap-2 min-w-0 flex-1">
                                  <FiMapPin className="text-xs text-[#ff4d2d] shrink-0" />
                                  <div className="min-w-0">
                                    <p className="text-xs font-bold text-gray-800 dark:text-zinc-100 group-hover/branch:text-[#ff4d2d] truncate transition-colors">
                                      {branchTitle}
                                    </p>
                                    {outlet.address && (
                                      <p className="text-[10px] text-gray-500 dark:text-zinc-400 truncate">
                                        {outlet.address}
                                      </p>
                                    )}
                                  </div>
                                </div>

                                <div className="flex items-center gap-1.5 shrink-0">
                                  <span
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${isBranchOpen
                                      ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border-emerald-200/80 dark:border-emerald-800/60"
                                      : "bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border-rose-200/80 dark:border-rose-800/60"
                                      }`}
                                  >
                                    <span
                                      className={`w-1.5 h-1.5 rounded-full ${isBranchOpen
                                        ? "bg-emerald-500"
                                        : "bg-rose-500"
                                        }`}
                                    />
                                    <span>{isBranchOpen ? "Open" : "Closed"}</span>
                                  </span>
                                  <FiChevronRight className="text-xs text-gray-400 dark:text-zinc-500 group-hover/branch:text-[#ff4d2d] group-hover/branch:translate-x-0.5 transition-all" />
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-gray-100 dark:border-zinc-800">
                <span className="inline-flex items-center gap-1.5 bg-gray-50 dark:bg-zinc-800/80 px-2.5 py-1 rounded-lg text-gray-500 dark:text-zinc-400 text-xs font-semibold">
                  <FiMapPin className="text-[#E23744]" />
                  {calculatedDistanceInfo.distance}
                </span>
                <span className="inline-flex items-center gap-1.5 bg-gray-50 dark:bg-zinc-800/80 px-2.5 py-1 rounded-lg text-gray-500 dark:text-zinc-400 text-xs font-semibold">
                  <FiClock className="text-orange-500" />
                  {calculatedDistanceInfo.time}
                </span>
              </div>

              {isShopGoldPartner && (
                <div
                  onClick={() => navigate("/gold")}
                  className="mt-3 p-3 rounded-xl bg-gradient-to-r from-amber-50 via-yellow-50/90 to-orange-50 dark:from-zinc-950 dark:via-[#1f1607] dark:to-zinc-950 border border-amber-300 dark:border-amber-400/50 text-amber-950 dark:text-amber-200 flex items-center justify-between gap-2.5 cursor-pointer hover:brightness-98 dark:hover:brightness-110 transition shadow-sm"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-amber-400/25 dark:bg-amber-400/20 border border-amber-400/50 dark:border-amber-400/40 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                      <FaCrown size={14} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-black uppercase tracking-wider text-amber-900 dark:text-amber-300 truncate">
                        {userGoldActive ? "Gold Active • VIP Benefits" : "Vingo Gold Partner"}
                      </p>
                      <p className="text-[11px] text-amber-800/90 dark:text-zinc-300 truncate">
                        Free delivery ₹{goldConfig.minOrderValue ?? 199}+ (≤{goldConfig.maxFreeDeliveryKm ?? 7} km)
                        {Number(shop?.goldExtraDiscountPercent ?? 10) > 0
                          ? ` • Extra ${Number(shop?.goldExtraDiscountPercent ?? 10)}% OFF`
                          : ""}
                        {shop?.serviceType && shop.serviceType !== "delivery"
                          ? ` • Dine-in ${Number(shop?.goldDineOutDiscountPercent ?? 25)}% OFF`
                          : ""}
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-amber-400 text-zinc-950 text-[10px] font-black uppercase shrink-0">
                    {userGoldActive ? "Applied" : "Join"}
                  </span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 mt-2.5">
                <button
                  type="button"
                  onClick={() => setShowSchedule((prev) => !prev)}
                  className={`group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all duration-200 cursor-pointer shadow-xs hover:shadow-sm max-w-full ${openInfo.isOpen
                    ? "bg-emerald-50 hover:bg-emerald-100/70 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/60"
                    : "bg-rose-50 hover:bg-rose-100/70 dark:bg-rose-950/40 dark:hover:bg-rose-950/60 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800/60"
                    }`}
                  title="Click to view weekly operating hours"
                >
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${openInfo.isOpen
                      ? "bg-emerald-500 animate-pulse"
                      : "bg-rose-500"
                      }`}
                  />
                  <span className="font-bold truncate">
                    {openInfo.statusText}
                  </span>
                  <span className="text-gray-500 dark:text-zinc-400 font-medium truncate">
                    • {openInfo.timeText}
                  </span>
                  <FiChevronDown
                    className={`text-xs text-gray-400 group-hover:text-gray-600 dark:text-zinc-400 dark:group-hover:text-zinc-200 transition-transform duration-300 shrink-0 ${showSchedule ? "rotate-180 text-rose-500 dark:text-rose-400" : ""
                      }`}
                  />
                </button>

                {shop?.scheduleForLater !== false && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowDeliveryPicker((prev) => !prev);
                      if (showSchedule) setShowSchedule(false);
                    }}
                    className={`group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all duration-200 cursor-pointer shadow-xs hover:shadow-sm max-w-full ${selectedSchedule
                      ? !scheduleAvailability.available
                        ? "bg-rose-50 hover:bg-rose-100/70 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-800"
                        : "bg-amber-50 hover:bg-amber-100/70 dark:bg-amber-950/40 dark:hover:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800/80"
                      : "bg-orange-50 hover:bg-orange-100/70 dark:bg-orange-950/40 dark:hover:bg-orange-950/60 text-orange-600 dark:text-orange-400 border border-orange-200 dark:border-orange-800/80"
                      }`}
                    title="Click to select delivery time"
                  >
                    <span className="truncate">
                      {selectedSchedule
                        ? !scheduleAvailability.available
                          ? `⚠️ Slot Expired: ${selectedSchedule.timeSlot}`
                          : `📅 Scheduled: ${selectedSchedule.dateLabel} • ${selectedSchedule.timeSlot}`
                        : !openInfo.isOpen
                          ? `📅 Schedule for next day`
                          : `📅 Schedule for later`}
                    </span>
                    <FiChevronDown
                      className={`text-xs text-gray-400 group-hover:text-gray-600 dark:text-zinc-400 dark:group-hover:text-zinc-200 transition-transform duration-300 shrink-0 ${showDeliveryPicker ? "rotate-180 text-orange-600 dark:text-orange-400" : ""
                        }`}
                    />
                  </button>
                )}
              </div>

              <AnimatePresence>
                {showSchedule && (
                  <motion.div
                    initial={{ opacity: 0, height: 0, marginTop: 0 }}
                    animate={{ opacity: 1, height: "auto", marginTop: 16 }}
                    exit={{ opacity: 0, height: 0, marginTop: 0 }}
                    transition={{ duration: 0.25, ease: "easeInOut" }}
                    className="overflow-hidden border-t border-slate-200/80 dark:border-zinc-800 pt-3.5"
                  >
                    <div className="bg-slate-50/80 dark:bg-zinc-950/50 rounded-xl p-3.5 sm:p-4 border border-slate-200/60 dark:border-zinc-800">
                      <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-slate-200/70 dark:border-zinc-800/70">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-[#E23744] flex items-center justify-center text-xs">
                            <FiClock />
                          </div>
                          <div>
                            <h4 className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white leading-tight">
                              Weekly Operating Hours
                            </h4>
                            <p className="text-[11px] text-gray-500 dark:text-zinc-400">
                              Outlet opening and closing schedule
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowSchedule(false)}
                          className="p-1 rounded-md text-gray-400 hover:text-gray-600 dark:hover:text-zinc-200 hover:bg-slate-200/60 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                          title="Close schedule"
                        >
                          <FiX className="text-sm" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 gap-1.5">
                        {weeklySchedule.map((item) => (
                          <div
                            key={item.day}
                            className={`flex items-center justify-between py-1.5 px-2.5 rounded-lg text-xs transition-colors ${item.isToday
                              ? "bg-white dark:bg-zinc-900 font-semibold text-gray-900 dark:text-white shadow-xs border border-emerald-300 dark:border-emerald-700/60 ring-1 ring-emerald-500/20"
                              : "text-gray-600 dark:text-zinc-400 hover:bg-white/50 dark:hover:bg-zinc-900/50"
                              }`}
                          >
                            <div className="flex items-center gap-1.5">
                              <span className={item.isToday ? "font-bold text-gray-900 dark:text-white" : ""}>
                                {item.day}
                              </span>
                              {item.isToday && (
                                <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.2 rounded bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-400">
                                  Today
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2">
                              <span className="font-medium text-gray-700 dark:text-zinc-300">
                                {item.timings}
                              </span>
                              {item.isToday && (
                                <span
                                  className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${openInfo.isOpen
                                    ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400"
                                    : "bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400"
                                    }`}
                                >
                                  {openInfo.statusText}
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <AnimatePresence>
                {showDeliveryPicker && (
                  <motion.div
                    initial={{ opacity: 0, height: 0, marginTop: 0 }}
                    animate={{ opacity: 1, height: "auto", marginTop: 16 }}
                    exit={{ opacity: 0, height: 0, marginTop: 0 }}
                    transition={{ duration: 0.25, ease: "easeInOut" }}
                    className="overflow-hidden border-t border-slate-200/80 dark:border-zinc-800 pt-3.5"
                  >
                    <div className="bg-slate-50/80 dark:bg-zinc-900/80 rounded-2xl p-3 sm:p-4 border border-slate-200/80 dark:border-zinc-800 shadow-sm">
                      <div className="flex items-center justify-between pb-2 mb-2 sm:mb-2.5 border-b border-slate-200/70 dark:border-zinc-800">
                        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 pr-1">
                          <div className="w-7 h-7 rounded-lg bg-orange-50 dark:bg-orange-500/15 text-orange-600 dark:text-orange-400 border border-orange-100 dark:border-orange-500/20 flex items-center justify-center text-xs shrink-0">
                            <FiClock />
                          </div>
                          <div className="min-w-0">
                            <h4 className="text-xs sm:text-sm font-extrabold text-gray-900 dark:text-zinc-50 leading-tight truncate">
                              Select Delivery Time
                            </h4>
                            <p className="text-[10px] sm:text-[11px] text-gray-500 dark:text-zinc-400 truncate">
                              {activeScheduleDate === availableDates[0]?.dateStr
                                ? "Available starting 1 hour after current time"
                                : "Choose your preferred delivery window"}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setShowFullPickerModal(true)}
                            className="text-[10px] sm:text-[11px] font-extrabold text-orange-600 dark:text-orange-400 hover:underline px-1 py-0.5 rounded cursor-pointer whitespace-nowrap"
                          >
                            More Slots →
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowDeliveryPicker(false)}
                            className="p-1 rounded-lg text-gray-400 hover:text-gray-600 dark:text-zinc-400 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                            title="Close"
                          >
                            <FiX className="text-sm" />
                          </button>
                        </div>
                      </div>

                      <div className="flex gap-1.5 sm:gap-2 mb-2.5 sm:mb-3">
                        {availableDates.map((d) => (
                          <button
                            key={d.dateStr}
                            type="button"
                            onClick={() => setActiveScheduleDate(d.dateStr)}
                            className={`flex-1 py-2 px-1 sm:px-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex flex-col items-center border ${activeScheduleDate === d.dateStr
                              ? "bg-orange-600 text-white border-orange-600 shadow-xs"
                              : "bg-white dark:bg-zinc-800/70 text-gray-700 dark:text-zinc-200 border-slate-200/80 dark:border-zinc-700/80 hover:bg-gray-50 dark:hover:bg-zinc-800"
                              }`}
                          >
                            <span className="text-[9px] sm:text-[10px] uppercase font-bold opacity-80">{d.label}</span>
                            <span className="text-[11px] sm:text-xs font-extrabold truncate w-full text-center">{d.fullDisplay.split(",")[1]?.trim() || d.fullDisplay}</span>
                          </button>
                        ))}
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1.5 text-[10px] sm:text-[11px] gap-1 flex-wrap">
                          <span className="font-extrabold text-gray-500 dark:text-zinc-400 uppercase tracking-wider">
                            Available Windows {activeScheduleDate === availableDates[0]?.dateStr && "(Current time + 1 hr)"}
                          </span>
                          {activeScheduleDate === availableDates[0]?.dateStr && activeSlotData.earliestOneHourTime && (
                            <span className="font-bold text-orange-600 dark:text-orange-400">
                              Earliest: {activeSlotData.earliestOneHourTime}
                            </span>
                          )}
                        </div>

                        {activeSlotData.availableSlots.length === 0 ? (
                          <div className="text-center py-5 text-gray-400 dark:text-zinc-400 text-xs bg-white dark:bg-zinc-900/60 rounded-xl border border-dashed border-slate-200 dark:border-zinc-800">
                            No delivery slots remaining for today. Please select tomorrow.
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 gap-1.5 sm:gap-2 max-h-48 overflow-y-auto pr-1">
                            {activeSlotData.availableSlots.map((slot) => {
                              const isSelected =
                                selectedSchedule?.dateStr === activeScheduleDate &&
                                selectedSchedule?.timeSlot === slot.label;
                              return (
                                <button
                                  key={slot.label}
                                  type="button"
                                  onClick={() => handleSelectScheduleSlot(slot)}
                                  className={`p-2 rounded-xl border text-[11px] sm:text-xs font-bold transition-all text-left flex items-center justify-between cursor-pointer ${isSelected
                                    ? "bg-orange-50 dark:bg-orange-500/15 border-orange-500 text-orange-700 dark:text-orange-300 shadow-xs ring-1 ring-orange-400"
                                    : "bg-white dark:bg-zinc-800/60 border-slate-200/80 dark:border-zinc-700/80 text-gray-800 dark:text-zinc-200 hover:border-orange-400 dark:hover:border-zinc-500 hover:bg-gray-50/80 dark:hover:bg-zinc-800"
                                    }`}
                                >
                                  <span className="truncate">{slot.label}</span>
                                  {isSelected && (
                                    <FiCheckCircle className="text-orange-600 dark:text-orange-400 shrink-0 text-xs ml-1" />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {selectedSchedule && (
                        <div className="mt-3 pt-2.5 border-t border-slate-200/70 dark:border-zinc-800 flex flex-col gap-1.5 text-xs">
                          {!scheduleAvailability.available && (
                            <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 text-[11px] text-rose-700 dark:text-rose-300 font-semibold">
                              ⚠️ {scheduleAvailability.reason}
                            </div>
                          )}
                          <div className="flex items-center justify-between">
                            <span className="text-gray-600 dark:text-zinc-400">
                              Scheduled: <strong className={scheduleAvailability.available ? "text-gray-900 dark:text-white" : "text-rose-600 dark:text-rose-400 line-through"}>{selectedSchedule.dateLabel} • {selectedSchedule.timeSlot}</strong>
                            </span>
                            <button
                              type="button"
                              onClick={handleClearSchedule}
                              className="text-rose-600 dark:text-rose-400 hover:underline font-bold text-xs cursor-pointer"
                            >
                              Reset (Deliver Now)
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {shopCoupons.length > 0 && (
              <div className="rounded-2xl w-full bg-white dark:bg-zinc-900/80 border border-slate-200/70 dark:border-zinc-800/80 p-3.5 sm:p-4 shadow-[0_4px_20px_rgba(0,0,0,0.03)] dark:shadow-none">
                <button
                  type="button"
                  onClick={() => setShowOffers((prev) => !prev)}
                  aria-expanded={showOffers}
                  className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-[#E23744] flex items-center justify-center">
                      <FiTag size={14} />
                    </span>
                    <h3 className="text-xs sm:text-sm font-black text-gray-900 dark:text-white tracking-tight">
                      Available Offers ({shopCoupons.length})
                    </h3>
                  </div>
                  <FiChevronDown
                    size={16}
                    className={`text-gray-500 dark:text-zinc-400 transition-transform duration-200 ${showOffers ? "rotate-180 text-[#E23744] dark:text-rose-400" : ""
                      }`}
                  />
                </button>

                <AnimatePresence initial={false}>
                  {showOffers && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <div className="space-y-2.5 pt-3">
                        {shopCoupons.map((coupon) => {
                          const isTermsOpen = Boolean(expandedCouponTerms[coupon.id]);
                          const isCopied = copiedCouponCode === coupon.code;
                          return (
                            <div
                              key={coupon.id}
                              className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/60 dark:bg-zinc-950/40 p-3 space-y-2"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="px-2.5 py-0.5 rounded-lg border border-dashed border-[#E23744]/70 dark:border-rose-500/50 bg-red-50/80 dark:bg-rose-500/10 text-[#E23744] dark:text-rose-400 font-black text-[11px] font-mono uppercase tracking-wider truncate">
                                    {coupon.code}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleCopyCouponCode(coupon.code)}
                                    title="Copy coupon code"
                                    className="p-1 rounded-md text-gray-500 hover:text-[#E23744] dark:text-zinc-400 dark:hover:text-rose-300 cursor-pointer shrink-0"
                                  >
                                    {isCopied ? (
                                      <FiCheck size={12} className="text-emerald-600 dark:text-emerald-400" />
                                    ) : (
                                      <FiCopy size={12} />
                                    )}
                                  </button>
                                </div>
                                {coupon.tag && (
                                  <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 shrink-0">
                                    {coupon.tag}
                                  </span>
                                )}
                              </div>

                              <div>
                                <p className="text-xs font-extrabold text-gray-900 dark:text-zinc-100">
                                  {coupon.title}
                                </p>
                                <p className="text-[11px] text-gray-600 dark:text-zinc-400 mt-0.5">
                                  {coupon.description}
                                </p>
                              </div>

                              <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200/60 dark:border-zinc-800/80 text-[11px]">
                                <span className="text-gray-500 dark:text-zinc-400 font-medium">
                                  {coupon.expiry}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => toggleCouponTerms(coupon.id)}
                                  className="font-bold text-[#E23744] dark:text-rose-400 hover:underline flex items-center gap-1 cursor-pointer"
                                >
                                  <FiInfo size={12} />
                                  <span>{isTermsOpen ? "Hide Terms & Conditions" : "Terms & Conditions"}</span>
                                </button>
                              </div>

                              {isTermsOpen && (
                                <div className="p-2.5 rounded-lg bg-white dark:bg-zinc-900 text-[11px] text-gray-600 dark:text-zinc-300 border border-slate-200/80 dark:border-zinc-800 font-medium whitespace-pre-line leading-relaxed">
                                  {coupon.terms}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>

          <div className="lg:col-span-7 xl:col-span-8 space-y-4">
            {!openInfo.isOpen && !isScheduledForLater ? (
              hasPreviousCart ? (
                <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-rose-200/80 dark:border-rose-950/60 p-5 sm:p-8 shadow-lg shadow-rose-500/5 flex flex-col">

                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-5 border-b border-gray-100 dark:border-zinc-800 gap-4">
                    <div className="flex items-center gap-3.5 sm:gap-4">
                      <div className="w-13 h-13 sm:w-16 sm:h-16 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-500 dark:text-rose-400 flex items-center justify-center text-3xl sm:text-4xl shrink-0 border border-rose-100 dark:border-rose-900/40">
                        <FiClock />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping" />
                            <span>Shop Closed</span>
                          </span>
                          <span className="text-xs font-semibold text-gray-500 dark:text-zinc-400">
                            Closes at {openInfo.formattedClose}
                          </span>
                        </div>
                        <h2 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white mt-1">
                          {shop?.name || "This Restaurant"} is Closed
                        </h2>
                        <p className="text-xs sm:text-sm font-bold text-amber-700 dark:text-amber-400 mt-0.5 flex items-center gap-1">
                          <span>⏰</span>
                          <span>Opens next day at {openInfo.formattedOpen}</span>
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-orange-50 via-amber-50 to-orange-50 dark:from-orange-950/30 dark:via-zinc-900 dark:to-orange-950/30 border border-orange-200/90 dark:border-orange-900/50 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                    <div className="space-y-1">
                      <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wide text-orange-600 dark:text-orange-400">
                        <span>📅</span>
                        <span>Schedule for Later or Next Day Order</span>
                      </div>
                      <h3 className="text-sm sm:text-base font-extrabold text-gray-900 dark:text-white">
                        You have {totalItems} {totalItems === 1 ? "item" : "items"} in your cart from this restaurant!
                      </h3>
                      <p className="text-xs text-gray-600 dark:text-zinc-400 max-w-xl">
                        This outlet is currently closed (opens next day at {openInfo.formattedOpen}). You can schedule your order now for tomorrow or a later time during operating hours.
                      </p>
                    </div>
                  </div>

                  <div className="mt-6">
                    <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-zinc-800">
                      <h3 className="text-sm sm:text-base font-black text-gray-900 dark:text-white flex items-center gap-2">
                        <span>🛒 Previous Cart Items</span>
                        <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-300">
                          {totalItems} {totalItems === 1 ? "item" : "items"}
                        </span>
                      </h3>
                      <span className="text-xs sm:text-sm font-extrabold text-gray-900 dark:text-white">
                        Subtotal: ₹{totalPrice}
                      </span>
                    </div>

                    <div className="divide-y divide-gray-100 dark:divide-zinc-800/80">
                      {previousCartList.map((item) => (
                        <div
                          key={item._id}
                          className="py-3.5 sm:py-4 flex items-center justify-between gap-3 sm:gap-4"
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            {item.image ? (
                              <img
                                src={item.image}
                                alt={item.name}
                                className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl object-cover shrink-0 border border-gray-100 dark:border-zinc-800 bg-gray-50 dark:bg-zinc-800"
                              />
                            ) : (
                              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-gray-100 dark:bg-zinc-800 flex items-center justify-center text-xs text-gray-400 shrink-0 font-bold">
                                Dish
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 mb-0.5">
                                {item.type && (
                                  <div
                                    className={`w-3 h-3 rounded-xs border flex items-center justify-center shrink-0 ${item.type.toLowerCase() === "veg"
                                      ? "border-[#1D8F24]"
                                      : "border-[#E23744]"
                                      }`}
                                  >
                                    <div
                                      className={`w-1.5 h-1.5 rounded-full ${item.type.toLowerCase() === "veg"
                                        ? "bg-[#1D8F24]"
                                        : "bg-[#E23744]"
                                        }`}
                                    />
                                  </div>
                                )}
                                <h4 className="text-xs sm:text-sm font-bold text-gray-800 dark:text-zinc-100 truncate">
                                  {item.name}
                                </h4>
                              </div>
                              <p className="text-xs text-gray-500 dark:text-zinc-400 font-semibold">
                                ₹{item.price} each
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <div className="flex items-center h-8 w-20 sm:w-22 rounded-lg border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 overflow-hidden shadow-2xs">
                              <button
                                type="button"
                                onClick={() =>
                                  dispatch(
                                    removeFromCart({
                                      shopId: targetShopId,
                                      itemId: item._id,
                                    })
                                  )
                                }
                                className="w-1/3 h-full flex items-center justify-center text-sm font-black text-gray-500 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-700 cursor-pointer"
                              >
                                −
                              </button>
                              <span className="w-1/3 h-full flex items-center justify-center text-xs font-black text-gray-800 dark:text-white">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  const liveItem =
                                    itemsInMyCity?.find((it) => it._id === item._id) ||
                                    item;
                                  const { hasDailyLimit, remaining, isOutOfStock } =
                                    getItemStockInfo(liveItem);
                                  if (isOutOfStock) {
                                    glassToast(`⚠️ "${item.name}" is sold out.`, "error");
                                    return;
                                  }
                                  if (hasDailyLimit && Number(item.quantity || 0) >= remaining) {
                                    glassToast(
                                      `Only ${remaining} ${remaining === 1 ? "portion" : "portions"} of "${item.name}" left today.`,
                                      "error"
                                    );
                                    return;
                                  }
                                  dispatch(
                                    addToCart({
                                      item: liveItem,
                                      shop: shop || item.shop,
                                    })
                                  );
                                }}
                                className="w-1/3 h-full flex items-center justify-center text-sm font-black text-[#ff4d2d] hover:bg-orange-50 dark:hover:bg-orange-950/40 cursor-pointer"
                              >
                                +
                              </button>
                            </div>

                            <div className="text-right w-16 sm:w-20">
                              <span className="text-xs sm:text-sm font-black text-gray-900 dark:text-white">
                                ₹{(item.price || 0) * (item.quantity || 0)}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="mt-5 pt-4 border-t border-gray-100 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => navigate("/")}
                        className="text-xs font-bold text-gray-600 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-white cursor-pointer"
                      >
                        ← Explore other open restaurants
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowFullPickerModal(true)}
                        className="w-full sm:w-auto px-5 py-2.5 bg-[#ff4d2d] hover:bg-[#e04326] text-white font-extrabold rounded-xl text-xs sm:text-sm shadow transition-all cursor-pointer flex items-center justify-center gap-2"
                      >
                        <FiClock />
                        <span>Schedule for Later / Next Day Order</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-rose-200/80 dark:border-rose-950/60 p-6 sm:p-10 shadow-lg shadow-rose-500/5 text-center flex flex-col items-center">
                  <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-500 dark:text-rose-400 flex items-center justify-center text-4xl sm:text-5xl mb-5 shadow-inner border border-rose-100 dark:border-rose-900/40 animate-pulse">
                    <FiClock />
                  </div>

                  <span className="px-3.5 py-1 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-xs sm:text-sm font-extrabold uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                    <span>Shop Currently Closed</span>
                  </span>

                  <h2 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white tracking-tight mt-1">
                    {shop?.name || "This Restaurant"} is Closed
                  </h2>

                  <div className="mt-4 p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 max-w-lg w-full">
                    <p className="text-sm sm:text-base font-extrabold text-amber-900 dark:text-amber-200 flex items-center justify-center gap-2">
                      <span>⏰</span>
                      <span>Shop closed • Opens next day at {openInfo.formattedOpen}</span>
                    </p>
                    <p className="text-xs text-amber-700 dark:text-amber-400 mt-1 font-medium">
                      Operating Hours: {openInfo.formattedOpen} – {openInfo.formattedClose}
                    </p>
                  </div>

                  <p className="text-xs sm:text-sm text-gray-500 dark:text-zinc-400 mt-4 max-w-md leading-relaxed">
                    The menu is not available right now because the outlet has closed for the day (closes at {openInfo.formattedClose}). Please check back tomorrow when the shop opens at {openInfo.formattedOpen}.
                  </p>

                  <div className="mt-6 p-4 rounded-2xl bg-orange-50/80 dark:bg-zinc-800/80 border border-orange-200/80 dark:border-zinc-700 max-w-md w-full flex flex-col items-center">
                    <p className="text-xs font-bold text-gray-700 dark:text-zinc-200 mb-2">
                      📅 Need to order in advance for tomorrow?
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setShowFullPickerModal(true);
                      }}
                      className="w-full py-2.5 px-4 bg-[#ff4d2d] hover:bg-[#e04326] text-white font-bold rounded-xl text-xs sm:text-sm shadow-md shadow-orange-500/20 transition-all cursor-pointer flex items-center justify-center gap-2"
                    >
                      <FiClock />
                      <span>Schedule for Later / Next Day Order</span>
                    </button>
                  </div>

                  <div className="mt-6 flex flex-wrap gap-3 justify-center">
                    <button
                      type="button"
                      onClick={() => navigate("/")}
                      className="px-5 py-2.5 rounded-xl border border-slate-300 dark:border-zinc-700 text-gray-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 text-xs sm:text-sm font-bold transition cursor-pointer"
                    >
                      Explore Open Restaurants
                    </button>
                  </div>
                </div>
              )
            ) : (
              <>
                {!openInfo.isOpen && isScheduledForLater && (
                  <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-xs">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300 flex items-center justify-center text-lg shrink-0">
                        📅
                      </div>
                      <div>
                        <p className="text-xs sm:text-sm font-black text-amber-950 dark:text-amber-200">
                          Pre-order Scheduled: {selectedSchedule.dateLabel} • {selectedSchedule.timeSlot}
                        </p>
                        <p className="text-[11px] sm:text-xs text-amber-800 dark:text-amber-400 font-medium">
                          Shop is closed now • Opens tomorrow at {openInfo.formattedOpen}. Your order will be delivered during your scheduled slot.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setShowFullPickerModal(true)}
                        className="px-3 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-xs font-bold hover:bg-amber-100/60 cursor-pointer"
                      >
                        Change Slot
                      </button>
                      {totalItems > 0 && (
                        <button
                          type="button"
                          onClick={() => navigate(`/cart/${targetShopId}`)}
                          className="px-3.5 py-1.5 rounded-lg bg-[#ff4d2d] hover:bg-[#e04326] text-white text-xs font-bold shadow cursor-pointer"
                        >
                          View Cart (₹{totalPrice})
                        </button>
                      )}
                    </div>
                  </div>
                )}
                <div
                  className={`sticky ${showStickySearch ? "top-[64px]" : "top-0"
                    } transition-[top] duration-200 bg-[#FAF9F6]/95 dark:bg-black/95 backdrop-blur-md z-20 py-2.5 sm:py-3 border-b border-gray-200/70 dark:border-zinc-800/80 -mx-3 px-3 sm:mx-0 sm:px-0 flex items-center gap-2 sm:gap-2.5 overflow-x-auto no-scrollbar`}
                >
                  <button
                    type="button"
                    onClick={handleVegToggle}
                    className={`border rounded-xl px-3.5 py-2 flex items-center gap-2 shrink-0 transition-all cursor-pointer ${vegOnly
                      ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-700 dark:text-emerald-400 shadow-xs ring-1 ring-emerald-500/20"
                      : "bg-white dark:bg-zinc-900 border-gray-200/90 dark:border-zinc-800 text-gray-700 dark:text-zinc-300 hover:bg-gray-50 dark:hover:bg-zinc-800"
                      }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-sm border flex items-center justify-center ${vegOnly ? "border-emerald-600" : "border-gray-400 dark:border-zinc-600"
                        }`}
                    >
                      <div
                        className={`w-2 h-2 rounded-full ${vegOnly ? "bg-emerald-600" : "bg-gray-400 dark:bg-zinc-600"
                          }`}
                      ></div>
                    </div>
                    <span className="text-xs sm:text-[13px] font-bold tracking-wide">
                      Veg
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleNonVegToggle}
                    className={`border rounded-xl px-3.5 py-2 flex items-center gap-2 shrink-0 transition-all cursor-pointer ${nonVegOnly
                      ? "bg-rose-50 dark:bg-rose-950/40 border-rose-500 text-rose-700 dark:text-rose-400 shadow-xs ring-1 ring-rose-500/20"
                      : "bg-white dark:bg-zinc-900 border-gray-200/90 dark:border-zinc-800 text-gray-700 dark:text-zinc-300 hover:bg-gray-50 dark:hover:bg-zinc-800"
                      }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-sm border flex items-center justify-center ${nonVegOnly ? "border-[#E23744]" : "border-gray-400 dark:border-zinc-600"
                        }`}
                    >
                      <div
                        className={`w-2 h-2 rounded-full ${nonVegOnly ? "bg-[#E23744]" : "bg-gray-400 dark:bg-zinc-600"
                          }`}
                      ></div>
                    </div>
                    <span className="text-xs sm:text-[13px] font-bold tracking-wide">
                      Non-Veg
                    </span>
                  </button>

                  <div className="w-px h-6 bg-gray-200 dark:bg-zinc-800 shrink-0 self-center mx-1"></div>

                  {categories.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setActiveCategory(c)}
                      className={`whitespace-nowrap px-4 sm:px-5 py-2 rounded-xl text-xs sm:text-[13px] font-bold tracking-wide transition-all shrink-0 cursor-pointer border ${activeCategory === c
                        ? "bg-gray-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-gray-900 dark:border-zinc-100 shadow-sm"
                        : "bg-white dark:bg-zinc-900 text-gray-600 dark:text-zinc-400 border-gray-200/90 dark:border-zinc-800 hover:bg-gray-50 dark:hover:bg-zinc-800 hover:text-gray-900 dark:hover:text-white"
                        }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>

                <div className="">
                  <h2 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white pb-2.5 flex items-center justify-between border-b border-gray-100 dark:border-zinc-800">
                    <span>{activeCategory === "All" ? "Recommended" : activeCategory}</span>
                    <span className="text-xs sm:text-sm font-medium text-gray-400 dark:text-zinc-500">
                      {displayItems?.length || 0} items
                    </span>
                  </h2>

                  <AnimatePresence mode="popLayout">
                    {displayItems?.map((item, index) => {
                      const { hasDailyLimit, remaining, isOutOfStock } = getItemStockInfo(item);
                      const inCartQty = cartCount[item._id]?.quantity || 0;
                      const reachedMaxStock = hasDailyLimit && inCartQty >= remaining;

                      return (
                        <motion.div
                          key={item._id || index}
                          layout
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.95 }}
                          className="border-b border-gray-200/70 dark:border-zinc-800 py-5 sm:py-6 last:border-0 group"
                        >
                          <div className="flex items-start justify-between gap-4 sm:gap-8">
                            <div className="flex-1 pr-2 sm:pr-4">
                              {item.type?.toLowerCase() && (
                                <div className="mb-2">
                                  <div className={`w-4 h-4 rounded-sm border flex items-center justify-center ${item.type?.toLowerCase() === "veg" ? "border-[#1D8F24]" : "border-[#E23744]"}`}>
                                    <div className={`w-2 h-2 rounded-full ${item.type?.toLowerCase() === "veg" ? "bg-[#1D8F24]" : "bg-[#E23744]"}`} />
                                  </div>
                                </div>
                              )}
                              <h3 className="text-[17px] sm:text-[19px] font-bold text-gray-800 dark:text-zinc-100 leading-snug">
                                {item.name}
                              </h3>
                              <div className="flex flex-wrap items-center gap-2 mt-1.5">
                                <p className="text-[15px] sm:text-[16px] font-bold text-gray-900 dark:text-white">
                                  ₹{item.price}
                                </p>
                                {item.hasPackingFee && (
                                  <span className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/50 text-[10px] font-bold tabular-nums">
                                    + ₹{Number(item.packingFee) > 0 ? item.packingFee : 10} packing
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-2 mt-2.5">
                                <div className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-white text-[11px] font-bold ${item.type?.toLowerCase() === "veg" ? "bg-[#24963F]" : "bg-[#E23744]"}`}>
                                  <span>{item.rating || "4.0"}</span>
                                  <FaStar className="text-[9px]" />
                                </div>
                                <span className="text-gray-500 dark:text-zinc-400 text-xs font-semibold">
                                  ({item.totalReviews || 3} votes)
                                </span>
                                {isOutOfStock ? (
                                  <span className="px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900 text-[11px] font-bold">
                                    Out of Stock
                                  </span>
                                ) : hasDailyLimit ? (
                                  <span
                                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold border tabular-nums ${remaining <= 5
                                      ? "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800"
                                      : "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800"
                                      }`}
                                  >
                                    {remaining <= 5
                                      ? `Only ${remaining} left today`
                                      : `${remaining} left today`}
                                  </span>
                                ) : null}
                              </div>
                              <div className="mt-3.5">
                                <p className={`text-gray-500 dark:text-zinc-400 text-[13px] sm:text-[14px] leading-relaxed font-medium ${expandedItem === item._id ? "" : "line-clamp-2"}`}>
                                  {item.description}
                                </p>
                                {item.description?.length > 100 && (
                                  <button
                                    onClick={() =>
                                      setExpandedItem(
                                        expandedItem === item._id ? null : item._id,
                                      )
                                    }
                                    className="text-gray-800 dark:text-zinc-300 text-[13px] font-bold mt-1.5 hover:text-gray-600 dark:hover:text-zinc-100 transition-all cursor-pointer">
                                    {expandedItem === item._id
                                      ? "Read less"
                                      : "Read more"}
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="relative min-w-[130px] sm:min-w-[156px] flex-shrink-0 mt-2">
                              <div className="relative rounded-2xl overflow-hidden bg-gray-50 dark:bg-zinc-800 shadow-sm border border-gray-100 dark:border-zinc-800">
                                <img
                                  src={item.image}
                                  alt={item.name}
                                  onClick={() => setSelectedItem(item)}
                                  className={`w-[130px] h-[130px] sm:w-[156px] sm:h-[156px] object-cover cursor-pointer hover:scale-105 transition-transform duration-500 ${isOutOfStock ? "grayscale contrast-75 brightness-75" : ""
                                    }`} />
                                {isOutOfStock && (
                                  <div
                                    onClick={() => setSelectedItem(item)}
                                    className="absolute inset-0 bg-black/45 flex items-center justify-center cursor-pointer"
                                  >
                                    <span className="px-2.5 py-1 rounded-md bg-rose-600 text-white text-[10px] font-black uppercase tracking-wider shadow">
                                      Out of Stock
                                    </span>
                                  </div>
                                )}
                              </div>
                              <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 w-[110px] sm:w-[120px] h-10 shadow-lg rounded-xl">
                                {cartCount[item._id] ? (
                                  <div
                                    className={`flex items-center justify-between w-full h-full bg-white dark:bg-zinc-900 border ${item.type?.toLowerCase() === "veg" ? "border-[#1D8F24]" : "border-[#E23744]"
                                      } rounded-xl overflow-hidden`}
                                  >
                                    <button
                                      onClick={() =>
                                        dispatch(
                                          removeFromCart({
                                            shopId: shop?._id,
                                            itemId: item._id,
                                          }),
                                        )
                                      }
                                      className="w-1/3 h-full flex items-center justify-center text-xl font-bold text-gray-500 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800 cursor-pointer"
                                    >
                                      −
                                    </button>
                                    <span
                                      className={`w-1/3 h-full flex items-center justify-center text-[15px] font-black ${item.type?.toLowerCase() === "veg" ? "text-[#1D8F24]" : "text-[#E23744]"
                                        }`}
                                    >
                                      {cartCount[item._id].quantity}
                                    </span>
                                    <button
                                      onClick={() => handleAdd(item)}
                                      disabled={isOutOfStock || reachedMaxStock}
                                      title={
                                        isOutOfStock
                                          ? "Sold out"
                                          : reachedMaxStock
                                            ? `Only ${remaining} left today`
                                            : "Add one more"
                                      }
                                      className={`w-1/3 h-full flex items-center justify-center text-xl font-bold ${isOutOfStock || reachedMaxStock
                                        ? "text-gray-300 dark:text-zinc-600 cursor-not-allowed"
                                        : item.type?.toLowerCase() === "veg"
                                          ? "text-[#1D8F24] hover:bg-green-50 dark:hover:bg-green-950/30 cursor-pointer"
                                          : "text-[#E23744] hover:bg-red-50 dark:hover:bg-rose-950/30 cursor-pointer"
                                        }`}
                                    >
                                      +
                                    </button>
                                  </div>
                                ) : isOutOfStock ? (
                                  <button
                                    type="button"
                                    disabled
                                    className="w-full h-full bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-400 dark:text-zinc-500 rounded-xl font-black text-xs uppercase tracking-wider shadow-sm cursor-not-allowed"
                                  >
                                    Out of Stock
                                  </button>
                                ) : (
                                  <button
                                    onClick={() => handleAdd(item)}
                                    className={`w-full h-full bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 ${item.type?.toLowerCase() === "veg"
                                      ? "hover:border-[#1D8F24] dark:hover:border-[#1D8F24] text-[#1D8F24]"
                                      : "hover:border-[#E23744] dark:hover:border-[#E23744] text-[#E23744]"
                                      } rounded-xl font-black text-[15px] uppercase tracking-wider shadow-sm transition-colors cursor-pointer`}
                                  >
                                    Add
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>

                  {displayItems?.length === 0 && (
                    <div className="py-12 text-center bg-white dark:bg-zinc-900 rounded-3xl border border-dashed border-gray-200 dark:border-zinc-800 p-6 mt-4">
                      <FiSearch className="mx-auto text-3xl text-gray-300 dark:text-zinc-600 mb-2" />
                      <p className="font-bold text-gray-800 dark:text-zinc-200 text-sm">
                        No dishes found {searchQuery ? `matching "${searchQuery}"` : "in this category"}
                      </p>
                      <p className="text-xs text-gray-400 dark:text-zinc-500 mt-1">
                        Try searching for another dish or clear filters
                      </p>
                      {(searchQuery || activeCategory !== "All" || vegOnly || nonVegOnly) && (
                        <button
                          onClick={() => {
                            setSearchQuery("");
                            setActiveCategory("All");
                            setVegOnly(false);
                            setNonVegOnly(false);
                          }}
                          className="mt-3 px-4 py-2 bg-orange-50 dark:bg-orange-950/40 text-[#ff4d2d] rounded-xl text-xs font-bold hover:bg-orange-100 transition cursor-pointer"
                        >
                          Clear Search &amp; Filters
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {isSearchActive && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="fixed inset-0 z-50 bg-white dark:bg-zinc-950 flex flex-col">
            <div className="flex items-center gap-5 sm:px-12 lg:px-50 py-4 border-b border-gray-100 dark:border-zinc-800 shadow-sm">
              <button
                onClick={() => {
                  setIsSearchActive(false);
                  setSearchQuery("");
                }}
                className="w-10 h-10 flex items-center justify-center rounded-full bg-gray-100 hover:bg-gray-200 dark:bg-zinc-700 dark:hover:bg-zinc-800 text-gray-700 dark:text-zinc-200 cursor-pointer"
              >
                <FiArrowLeft className="text-xl" />
              </button>
              <div className="flex-1 relative">
                <input
                  ref={searchInputRef}
                  autoFocus
                  type="text"
                  placeholder="Search for dishes..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-transparent text-gray-900 dark:text-white text-[17px] outline-none font-medium placeholder-gray-400 dark:placeholder-zinc-500"
                />
              </div>
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="text-gray-400 dark:text-zinc-400 p-2"
                >
                  <FiX className="text-xl" />
                </button>
              )}
            </div>
            <div className="flex-1 overflow-y-auto bg-white dark:bg-zinc-950 px-4 py-2 pb-24">
              {searchResults?.length > 0 ? (
                searchResults.map((item) => {
                  const { hasDailyLimit, remaining, isOutOfStock } = getItemStockInfo(item);
                  const inCartQty = cartCount[item._id]?.quantity || 0;
                  const reachedMaxStock = hasDailyLimit && inCartQty >= remaining;
                  return (
                    <div
                      key={item._id}
                      className="flex items-center justify-between gap-4 sm:px-12 lg:px-50 py-6 border-b border-gray-100 dark:border-zinc-800 bg-white dark:bg-zinc-950">
                      <div className="flex-1 pr-2">
                        {item.type?.toLowerCase() && (
                          <div className="mb-2">
                            <div className={`w-4 h-4 rounded-sm border flex items-center justify-center ${item.type?.toLowerCase() === "veg" ? "border-[#1D8F24]" : "border-[#E23744]"}`}>
                              <div className={`w-2 h-2 rounded-full ${item.type?.toLowerCase() === "veg" ? "bg-[#1D8F24]" : "bg-[#E23744]"}`}>
                              </div>
                            </div>
                          </div>
                        )}

                        <h4 className="font-bold text-gray-800 dark:text-zinc-100 text-[17px] leading-snug">
                          {item.name}
                        </h4>
                        <div className="flex flex-wrap items-center gap-2 mt-1.5">
                          <p className="text-gray-900 dark:text-white font-bold text-[15px]">
                            ₹{item.price}
                          </p>
                          {isOutOfStock ? (
                            <span className="px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900 text-[11px] font-bold">
                              Out of Stock
                            </span>
                          ) : hasDailyLimit ? (
                            <span className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800 text-[11px] font-bold tabular-nums">
                              {remaining} left today
                            </span>
                          ) : null}
                        </div>

                        {item.description && (
                          <p className="text-gray-500 dark:text-zinc-400 text-[13px] mt-2 line-clamp-2 font-medium">
                            {item.description}
                          </p>
                        )}
                      </div>

                      <div className="relative min-w-[130px] shrink-0 mt-1">
                        <div className="relative rounded-2xl overflow-hidden bg-gray-50 dark:bg-zinc-800 border border-gray-100 dark:border-zinc-800">
                          {item.image ? (
                            <img
                              src={item.image}
                              alt={item.name}
                              className={`w-[130px] h-[130px] object-cover ${isOutOfStock ? "grayscale contrast-75 brightness-75" : ""}`}
                            />
                          ) : (
                            <div className="w-[130px] h-[130px] bg-gray-100 dark:bg-zinc-800 flex items-center justify-center text-gray-400 text-xs">
                              No Image
                            </div>
                          )}
                        </div>

                        <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 w-[110px] h-10 shadow-lg rounded-xl">
                          {cartCount[item._id] ? (
                            <div
                              className={`flex items-center justify-between w-full h-full bg-white dark:bg-zinc-900 border ${item.type?.toLowerCase() === "veg" ? "border-[#1D8F24]" : "border-[#E23744]"
                                } rounded-xl overflow-hidden`}
                            >
                              <button
                                onClick={() =>
                                  dispatch(
                                    removeFromCart({
                                      shopId: shop?._id,
                                      itemId: item._id,
                                    }),
                                  )
                                }
                                className="w-1/3 h-full flex items-center justify-center text-xl font-bold text-gray-500 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800 cursor-pointer"
                              >
                                −
                              </button>
                              <span
                                className={`w-1/3 h-full flex items-center justify-center text-[15px] font-black ${item.type?.toLowerCase() === "veg" ? "text-[#1D8F24]" : "text-[#E23744]"
                                  }`}
                              >
                                {cartCount[item._id].quantity}
                              </span>
                              <button
                                onClick={() => handleAdd(item)}
                                disabled={isOutOfStock || reachedMaxStock}
                                className={`w-1/3 h-full flex items-center justify-center text-xl font-bold ${isOutOfStock || reachedMaxStock
                                  ? "text-gray-300 dark:text-zinc-600 cursor-not-allowed"
                                  : item.type?.toLowerCase() === "veg"
                                    ? "text-[#1D8F24] hover:bg-green-50 dark:hover:bg-green-950/30 cursor-pointer"
                                    : "text-[#E23744] hover:bg-red-50 dark:hover:bg-rose-950/30 cursor-pointer"
                                  }`}
                              >
                                +
                              </button>
                            </div>
                          ) : isOutOfStock ? (
                            <button
                              type="button"
                              disabled
                              className="w-full h-full bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-400 dark:text-zinc-500 rounded-xl font-black text-xs uppercase tracking-wider shadow-sm cursor-not-allowed"
                            >
                              Out of Stock
                            </button>
                          ) : (
                            <button
                              onClick={() => handleAdd(item)}
                              className={`w-full h-full bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 ${item.type?.toLowerCase() === "veg"
                                ? "hover:border-[#1D8F24] dark:hover:border-[#1D8F24] text-[#1D8F24]"
                                : "hover:border-[#E23744] dark:hover:border-[#E23744] text-[#E23744]"
                                } rounded-xl font-black text-[15px] uppercase tracking-wider shadow-sm transition-colors cursor-pointer`}
                            >
                              Add
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="mt-12 text-center text-gray-500 dark:text-zinc-400 font-medium">
                  No matches found for "{searchQuery}"
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        onClick={() => setIsMenuOpen(true)}
        className={`fixed right-5 z-30 bg-black/90 dark:bg-zinc-800/90 text-white border border-transparent dark:border-zinc-700 shadow-2xl rounded-full px-5 py-3.5 flex items-center gap-2.5 font-bold transition-all duration-300 hover:scale-105 ${totalItems > 0 ? "bottom-24" : "bottom-8"}`}>
        <FiMenu className="text-lg" />
        <span className="text-[13px] tracking-wide uppercase">Menu</span>
      </motion.button>

      <AnimatePresence>
        {isMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMenuOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs z-40 cursor-pointer" />
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 220 }}
              className="fixed top-0 right-0 bottom-0 w-full sm:w-[380px] max-w-[85vw] h-full bg-white dark:bg-zinc-900 shadow-2xl z-50 flex flex-col border-l border-gray-100 dark:border-zinc-800">
              <div className="flex justify-between items-center p-5 border-b border-gray-100 dark:border-zinc-800">
                <div>
                  <h3 className="text-xl font-extrabold text-gray-900 dark:text-white">Menu</h3>
                  <p className="text-xs text-gray-500 dark:text-zinc-400 mt-0.5">
                    {categories.length - 1} categories available
                  </p>
                </div>
                <button
                  onClick={() => setIsMenuOpen(false)}
                  className="bg-gray-100 dark:bg-zinc-800 hover:bg-gray-200 dark:hover:bg-zinc-700 p-2 rounded-full text-gray-600 dark:text-zinc-300 transition-colors cursor-pointer">
                  <FiX className="text-lg" />
                </button>
              </div>
              <div className="overflow-y-auto flex-1 p-3 sm:p-4 space-y-1 custom-scrollbar">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => {
                      setActiveCategory(cat);
                      setIsMenuOpen(false);
                      window.scrollTo({ top: 300, behavior: "smooth" });
                    }}
                    className={`w-full flex items-center justify-between px-4 py-3.5 rounded-xl text-left transition-all cursor-pointer ${activeCategory === cat ? "bg-rose-50 dark:bg-rose-950/40 text-[#E23744] font-bold shadow-xs" : "text-gray-700 dark:text-zinc-300 hover:bg-gray-50 dark:hover:bg-zinc-800/60 font-medium"}`}>
                    <span className="text-[15px]">
                      {cat === "All" ? "Recommended" : cat}
                    </span>
                    {activeCategory === cat ? (
                      <span className="w-2 h-2 rounded-full bg-[#E23744]" />
                    ) : (
                      <FiChevronRight className="text-gray-400 dark:text-zinc-500 text-base" />
                    )}
                  </button>
                ))}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedItem && (() => {
          const modalItem =
            itemsInMyCity?.find((it) => it._id === selectedItem._id) || selectedItem;
          const { hasDailyLimit, remaining, isOutOfStock } = getItemStockInfo(modalItem);
          const inCartQty = cartCount[modalItem._id]?.quantity || 0;
          const reachedMaxStock = hasDailyLimit && inCartQty >= remaining;
          return (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
              <motion.div
                ref={modalRef}
                initial={{ scale: 0.95, y: 20 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.95, y: 20 }}
                className="bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-2xl overflow-hidden max-w-md w-full relative max-h-[90vh] flex flex-col shadow-2xl">
                <button
                  onClick={() => setSelectedItem(null)}
                  className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70 cursor-pointer">
                  <FiX className="text-xl" />
                </button>
                <div className="h-[250px] sm:h-[300px] relative shrink-0">
                  <img
                    src={modalItem.image}
                    alt={modalItem.name}
                    className={`w-full h-full object-cover ${isOutOfStock ? "grayscale contrast-75 brightness-75" : ""}`}
                  />

                  <div className="absolute bottom-3 right-3 w-6 h-6 rounded-sm bg-white/80 backdrop-blur-xl shadow-lg flex items-center justify-center">
                    <div
                      className={`w-3 h-3 rounded-full ${modalItem.type?.toLowerCase() === "veg"
                        ? "bg-[#1D8F24]"
                        : "bg-[#E23744]"
                        }`}
                    />
                  </div>
                </div>
                <div className="overflow-y-auto custom-scrollbar flex-1 p-5">
                  <h2 className="text-2xl font-bold text-gray-900 dark:text-white leading-tight">
                    {modalItem.name}
                  </h2>
                  <div className="flex flex-wrap items-center gap-2 mt-1.5">
                    <p className="text-lg font-bold text-gray-900 dark:text-white">
                      ₹{modalItem.price}
                    </p>
                    {modalItem.hasPackingFee && (
                      <span className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/50 text-xs font-bold tabular-nums">
                        + ₹{Number(modalItem.packingFee) > 0 ? modalItem.packingFee : 10} packing
                      </span>
                    )}
                    {isOutOfStock ? (
                      <span className="px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900 text-xs font-bold">
                        Out of Stock
                      </span>
                    ) : hasDailyLimit ? (
                      <span className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800 text-xs font-bold tabular-nums">
                        {remaining} left today
                      </span>
                    ) : null}
                  </div>
                  <p className="text-gray-500 dark:text-zinc-400 text-sm mt-4 leading-relaxed font-medium">
                    {modalItem.description}
                  </p>
                  <div className="mt-8">
                    {cartCount[modalItem._id] ? (
                      <div
                        className={`flex items-center justify-between w-full h-12 bg-white dark:bg-zinc-800 border ${modalItem.type?.toLowerCase() === "veg" ? "border-[#1D8F24]" : "border-[#E23744]"
                          } shadow-sm rounded-xl overflow-hidden`}
                      >
                        <button
                          onClick={() =>
                            dispatch(
                              removeFromCart({
                                shopId: shop?._id,
                                itemId: modalItem._id,
                              }),
                            )
                          }
                          className="w-1/3 h-full flex items-center justify-center text-2xl font-bold text-gray-600 dark:text-zinc-300 hover:bg-gray-50 dark:hover:bg-zinc-700 cursor-pointer"
                        >
                          −
                        </button>
                        <span
                          className={`w-1/3 h-full flex items-center justify-center text-lg font-black ${modalItem.type?.toLowerCase() === "veg" ? "text-[#1D8F24]" : "text-[#E23744]"
                            }`}
                        >
                          {cartCount[modalItem._id].quantity}
                        </span>
                        <button
                          onClick={() => handleAdd(modalItem)}
                          disabled={isOutOfStock || reachedMaxStock}
                          className={`w-1/3 h-full flex items-center justify-center text-2xl font-bold ${isOutOfStock || reachedMaxStock
                            ? "text-gray-300 dark:text-zinc-600 cursor-not-allowed"
                            : modalItem.type?.toLowerCase() === "veg"
                              ? "text-[#1D8F24] hover:bg-green-50 dark:hover:bg-green-950/30 cursor-pointer"
                              : "text-[#E23744] hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                            }`}
                        >
                          +
                        </button>
                      </div>
                    ) : isOutOfStock ? (
                      <button
                        type="button"
                        disabled
                        className="w-full py-3.5 rounded-xl bg-slate-200 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400 font-black text-[15px] uppercase tracking-wide cursor-not-allowed"
                      >
                        Out of Stock Today
                      </button>
                    ) : (
                      <button
                        onClick={() => handleAdd(modalItem)}
                        className={`w-full py-3.5 rounded-xl ${modalItem.type?.toLowerCase() === "veg"
                          ? "bg-[#1D8F24] hover:bg-[#18751e]"
                          : "bg-[#E23744] hover:bg-[#d62e3b]"
                          } text-white font-black text-[15px] uppercase tracking-wide cursor-pointer`}
                      >
                        Add Item
                      </button>
                    )}
                  </div>
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      <AnimatePresence>
        {totalItems > 0 && (
          <motion.div
            initial={{ y: 150, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 150, opacity: 0 }}
            transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
            className="fixed bottom-3 sm:bottom-5 inset-x-0 mx-auto w-[94%] sm:w-[92%] max-w-2xl z-30">
            <div
              onClick={() => navigate(totalRestaurants > 1 ? "/multi-cart" : `/cart/${targetShopId}`)}
              className="group bg-gradient-to-r from-[#1d8236] to-[#24963F] text-white rounded-2xl shadow-xl shadow-green-950/25 border border-white/20 px-3.5 py-2.5 sm:px-5 sm:py-3.5 flex items-center justify-between gap-2.5 sm:gap-4 transition-all cursor-pointer active:scale-[0.99]"
            >
              <div className="flex flex-col min-w-0 pr-1 sm:pr-2">
                <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                  <span className="text-[11px] sm:text-xs font-bold text-white/90 uppercase tracking-wider whitespace-nowrap">
                    {totalItems} {totalItems > 1 ? "Items" : "Item"}
                  </span>
                  <span className="text-white/40 font-bold">•</span>
                  <span className="font-extrabold text-sm sm:text-lg leading-tight whitespace-nowrap">
                    ₹{totalPrice.toLocaleString("en-IN")}
                  </span>
                  {totalRestaurants > 1 && (
                    <span className="bg-amber-400 text-amber-950 text-[9px] sm:text-[10px] font-black px-1.5 sm:px-2 py-0.5 rounded-full uppercase tracking-wider">
                      {totalRestaurants} Shops
                    </span>
                  )}
                </div>
                {selectedSchedule ? (
                  <div className="mt-0.5 flex items-center min-w-0">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-semibold border truncate max-w-[170px] sm:max-w-md ${scheduleAvailability.available
                        ? "bg-black/20 text-emerald-100 border-white/20"
                        : "bg-rose-950/90 text-rose-100 border-rose-400/50 font-bold"
                        }`}>
                      <span className="truncate">
                        {scheduleAvailability.available
                          ? `📅 ${selectedSchedule.dateLabel} (${selectedSchedule.timeSlot})`
                          : `⚠️ Slot Expired (${selectedSchedule.timeSlot})`}
                      </span>
                    </span>
                  </div>
                ) : !openInfo.isOpen ? (
                  <div className="mt-0.5 flex items-center min-w-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowFullPickerModal(true);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-bold bg-amber-400 text-amber-950 hover:bg-amber-300 truncate max-w-[170px] sm:max-w-md cursor-pointer"
                    >
                      <FiClock className="text-xs" />
                      <span className="truncate">Shop closed • Schedule next day</span>
                    </button>
                  </div>
                ) : null}
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                {totalRestaurants > 1 ? (
                  <>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/cart/${targetShopId}`);
                      }}
                      className="text-[11px] sm:text-xs font-bold bg-white/15 hover:bg-white/25 active:bg-white/30 text-white px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl transition-all cursor-pointer whitespace-nowrap active:scale-95 border border-white/20"
                    >
                      This Cart
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate("/multi-cart");
                      }}
                      className="flex items-center gap-1 sm:gap-1.5 text-xs sm:text-sm font-black uppercase tracking-wider bg-white text-[#1d8236] hover:bg-emerald-50 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl shadow-md transition-all cursor-pointer whitespace-nowrap active:scale-95"
                    >
                      <span>Check Out All ({totalRestaurants})</span>
                      <FiChevronRight className="text-sm sm:text-base" />
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!openInfo.isOpen && !isScheduledForLater) {
                        setShowFullPickerModal(true);
                      } else {
                        navigate(`/cart/${targetShopId}`);
                      }
                    }}
                    className={`flex items-center gap-1 sm:gap-1.5 text-xs sm:text-sm font-black uppercase tracking-wider px-3.5 sm:px-4.5 py-2 sm:py-2.5 rounded-xl shadow-md transition-all cursor-pointer whitespace-nowrap active:scale-95 ${!openInfo.isOpen && !isScheduledForLater
                      ? "bg-amber-400 text-amber-950 hover:bg-amber-300"
                      : "bg-emerald-500/15 backdrop-blur-xl border border-emerald-100/30 hover:bg-emerald-100/10 text-white"
                      }`}
                  >
                    <span>
                      {!openInfo.isOpen && !isScheduledForLater
                        ? "Schedule Order"
                        : "Continue"}
                    </span>
                    <FiChevronRight className="text-base sm:text-lg" />
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {totalItems === 0 && totalRestaurants > 0 && (
          <motion.div
            initial={{ y: 150, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 150, opacity: 0 }}
            transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
            className="fixed bottom-3 sm:bottom-5 inset-x-0 mx-auto w-[94%] sm:w-[92%] max-w-2xl z-30"
          >
            <div
              onClick={() => navigate(totalRestaurants > 1 ? "/multi-cart" : `/cart/${activeCarts[0][0]}`)}
              className="bg-neutral-900/95 dark:bg-zinc-900/95 backdrop-blur-xl text-white rounded-2xl shadow-xl shadow-black/40 border border-neutral-700/60 p-3 sm:px-5 sm:py-3.5 flex justify-between items-center cursor-pointer active:scale-[0.99] transition-all"
            >
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 pr-2">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-emerald-500 text-white flex items-center justify-center font-bold text-base sm:text-lg shrink-0 shadow-inner">
                  🛍️
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs sm:text-sm font-bold text-white flex items-center gap-2 truncate">
                    {totalRestaurants > 1
                      ? `Items from ${totalRestaurants} Restaurants in Cart`
                      : `Items from ${activeCarts[0][1]?.shop?.name || "Restaurant"} in Cart`}
                  </h4>
                  <p className="text-[10px] sm:text-[11px] text-neutral-400 font-medium truncate">
                    {totalRestaurants > 1
                      ? "Ready to checkout your combined food orders"
                      : "Ready to checkout your order"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 bg-[#24963F] hover:bg-[#1f8236] text-white px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-black uppercase tracking-wider shadow-md transition-all shrink-0">
                <span>{totalRestaurants > 1 ? "Check Out All" : "Continue"}</span>
                <FiChevronRight size={16} />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <ScheduleSlotPicker
        open={showFullPickerModal}
        onClose={() => setShowFullPickerModal(false)}
        shop={shop}
        selectedDate={selectedSchedule?.dateStr || activeScheduleDate}
        selectedSlot={selectedSchedule ? { label: selectedSchedule.timeSlot } : null}
        onSelectSlot={(slotInfo) => {
          setSelectedSchedule(slotInfo);
          const targetShopId = shop?._id || id || shopId;
          if (targetShopId) {
            sessionStorage.setItem(`selectedSchedule_${targetShopId}`, JSON.stringify(slotInfo));
            sessionStorage.setItem(`deliveryMode_${targetShopId}`, "schedule");
            dispatch(setShopSchedule({ shopId: targetShopId, schedule: slotInfo }));
          }
        }}
      />
    </div>
  );
};

export default MenuCard;
