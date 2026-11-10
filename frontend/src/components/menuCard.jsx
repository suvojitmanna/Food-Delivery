import { useState, useRef, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FaStar } from "react-icons/fa";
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
} from "react-icons/fi";
import { useNavigate, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { addToCart, removeFromCart } from "../redux/cartSlice";
import { calculateShopsDeliveryMetrics } from "../../utils/location";
import {
  parseTimeToMinutes,
  formatMinutesTo12h,
  getAvailableDates,
  getScheduleSlotsForShop,
} from "../utils/scheduleHelper";
import ScheduleSlotPicker from "./ScheduleSlotPicker";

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
  const [showSchedule, setShowSchedule] = useState(false);
  const [showDeliveryPicker, setShowDeliveryPicker] = useState(false);
  const [showFullPickerModal, setShowFullPickerModal] = useState(false);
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
  const { itemsInMyCity, shopInMyCity, loading, userData } = useSelector((state) => state.user);
  const shop = shopInMyCity?.find((item) => item._id === (id || shopId));
  const rawFilteredItems = itemsInMyCity?.filter(
    (item) => item.shop && item.shop._id.toString() === shop?._id?.toString(),
  );
  const calculatedDistanceInfo = useMemo(() => {
    if (!shop) return { distance: "2.5 km", time: "30-40 mins" };
    const userCoords = userData?.location?.coordinates || [
      userData?.location?.lng || userData?.location?.longitude,
      userData?.location?.lat || userData?.location?.latitude,
    ];
    const shopForUtility = {
      ...shop,
      location: {
        ...shop.location,
        latitude: shop?.location?.latitude || shop?.location?.lat || shop?.location?.coordinates?.[1],
        longitude: shop?.location?.longitude || shop?.location?.lng || shop?.location?.coordinates?.[0],
      },
    };
    const [enhancedShop] = calculateShopsDeliveryMetrics([shopForUtility], userCoords);

    return {
      distance: enhancedShop?.distance || shop?.distance || "2.5 km",
      time: enhancedShop?.deliveryTime
        ? `${enhancedShop.deliveryTime} mins`
        : "30-40 mins",
    };
  }, [userData, shop]);

  const openInfo = useMemo(() => {
    const openTimeRaw = shop?.openTime || "09:00";
    const closeTimeRaw = shop?.closeTime || "22:00";
    const openMins = parseTimeToMinutes(openTimeRaw);
    const closeMins = parseTimeToMinutes(closeTimeRaw);

    const formattedOpen = formatMinutesTo12h(openMins).replace(/^0/, "");
    const formattedClose = formatMinutesTo12h(closeMins).replace(/^0/, "");

    const now = new Date();
    const currentMins = now.getHours() * 60 + now.getMinutes();

    if (shop?.isOpen === false) {
      return {
        isOpen: false,
        statusText: "Closed",
        timeText: `Opens at ${formattedOpen}`,
        formattedOpen,
        formattedClose,
      };
    }

    let isCurrentlyOpen;
    let timeText;

    if (openMins < closeMins) {
      if (currentMins >= openMins && currentMins < closeMins) {
        isCurrentlyOpen = true;
        timeText = `Closes at ${formattedClose}`;
      } else if (currentMins < openMins) {
        isCurrentlyOpen = false;
        timeText = `Opens at ${formattedOpen}`;
      } else {
        isCurrentlyOpen = false;
        timeText = `Opens tomorrow at ${formattedOpen}`;
      }
    } else {
      if (currentMins >= openMins || currentMins < closeMins) {
        isCurrentlyOpen = true;
        timeText = `Closes at ${formattedClose}`;
      } else {
        isCurrentlyOpen = false;
        timeText = `Opens today at ${formattedOpen}`;
      }
    }

    return {
      isOpen: isCurrentlyOpen,
      statusText: isCurrentlyOpen ? "Open now" : "Closed",
      timeText,
      formattedOpen,
      formattedClose,
    };
  }, [shop?.openTime, shop?.closeTime, shop?.isOpen]);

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
    if (shop?._id) {
      sessionStorage.setItem(`selectedSchedule_${shop._id}`, JSON.stringify(slotInfo));
      sessionStorage.setItem(`deliveryMode_${shop._id}`, "schedule");
    }
    setShowDeliveryPicker(false);
  };

  const handleClearSchedule = () => {
    setSelectedSchedule(null);
    if (shop?._id) {
      sessionStorage.removeItem(`selectedSchedule_${shop._id}`);
      sessionStorage.setItem(`deliveryMode_${shop._id}`, "now");
    }
  };

  const categories = useMemo(() => {
    const cats = rawFilteredItems?.map((item) => item.category).filter(Boolean) || [];
    return ["All", ...new Set(cats)];
  }, [rawFilteredItems]);

  const displayItems = useMemo(() => {
    return rawFilteredItems?.filter((item) => {
      if (vegOnly && item.type?.toLowerCase() !== "veg") return false;
      if (nonVegOnly && item.type?.toLowerCase() === "veg") return false;
      if (activeCategory !== "All" && item.category !== activeCategory) return false;
      return true;
    });
  }, [rawFilteredItems, vegOnly, nonVegOnly, activeCategory]);

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return rawFilteredItems || [];
    return rawFilteredItems?.filter((item) =>
      item.name.toLowerCase().includes(searchQuery.toLowerCase()),
    );
  }, [rawFilteredItems, searchQuery]);

  const currentShopCart = carts[shop?._id] || { items: {} };
  const cartCount = currentShopCart.items;
  const totalItems = Object.values(cartCount).reduce((sum, item) => sum + item.quantity, 0);
  const totalPrice = Object.values(cartCount).reduce((sum, item) => sum + item.price * item.quantity, 0);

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

  const handleAdd = (item) => dispatch(addToCart(item));
  const handleVegToggle = () => {
    setVegOnly(!vegOnly);
    if (!vegOnly) setNonVegOnly(false);
  };

  const handleNonVegToggle = () => {
    setNonVegOnly(!nonVegOnly);
    if (!nonVegOnly) setVegOnly(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-white dark:bg-[#0c0c0e] pb-20 p-4">
        <div className="animate-pulse space-y-4">
          <div className="w-10 h-10 bg-gray-200 dark:bg-zinc-800 rounded-full"></div>
          <div className="w-3/4 h-8 bg-gray-200 dark:bg-zinc-800 rounded-lg"></div>
          <div className="w-full h-40 bg-gray-100 dark:bg-zinc-850 rounded-lg"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#0c0c0e] text-slate-800 dark:text-zinc-100 pb-32 font-sans relative transition-colors duration-200">
      <div className="sticky top-0 bg-[#FAF9F6]/95 dark:bg-[#0c0c0e]/95 backdrop-blur-md z-30 border-b border-gray-100 dark:border-zinc-800">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <button
            onClick={() => navigate(-1)}
            className="w-10 h-10 bg-gray-100 dark:bg-zinc-800 hover:bg-gray-200 dark:hover:bg-zinc-700 rounded-full flex items-center justify-center text-gray-700 dark:text-zinc-200 transition-colors shrink-0 cursor-pointer"
          >
            <FiArrowLeft className="text-xl" />
          </button>
          <div
            className="flex-1 relative group cursor-text"
            onClick={() => setIsSearchActive(true)}
          >
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-zinc-500" />
            <div className="w-full bg-gray-100 dark:bg-zinc-800/80 text-gray-500 dark:text-zinc-400 text-sm font-medium rounded-xl py-2.5 pl-10 pr-4 outline-none">
              Search for dishes...
            </div>
          </div>
          <button className="w-10 h-10 bg-gray-100 dark:bg-zinc-800 hover:bg-gray-200 dark:hover:bg-zinc-700 rounded-full flex items-center justify-center text-gray-700 dark:text-zinc-200 transition-colors shrink-0">
            <FiShare2 className="text-lg" />
          </button>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 md:px-8 pt-0">
        <div
          ref={scheduleRef}
          className="rounded-2xl w-full bg-white dark:bg-zinc-900/80 border border-slate-200/70 dark:border-zinc-800/80 p-5 sm:p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)] dark:shadow-none relative transition-all"
        >
          <div className="flex justify-between items-start gap-3 sm:gap-4">
            <div className="flex-1 min-w-0 pr-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white tracking-tight leading-tight">
                  {shop?.name || "Restaurant Name"}
                </h1>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#24963F] bg-green-50 dark:bg-green-950/40 px-2.5 py-0.5 rounded-full border border-green-200 dark:border-green-800/60 shrink-0">
                  <FiCheckCircle className="text-xs" />
                  <span>Verified Outlet</span>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-1.5 text-gray-500 dark:text-zinc-400 text-sm font-medium">
                <div className="flex items-start gap-1.5 min-w-0">
                  <FiMapPin className="text-[#E23744] shrink-0 mt-0.5 text-sm" />
                  <span className="leading-snug">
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
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#E23744] hover:text-[#d32f2f] hover:underline shrink-0"
                >
                  <FiNavigation className="text-[11px]" />
                  <span>Get Directions</span>
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-2 mt-3 pb-0.5">
                <button
                  type="button"
                  onClick={() => setShowSchedule((prev) => !prev)}
                  className={`group inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs sm:text-[13px] font-semibold border transition-all duration-200 cursor-pointer shadow-xs hover:shadow-sm ${openInfo.isOpen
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
                  <span className="font-bold">
                    {openInfo.statusText}
                  </span>
                  <span className="text-gray-500 dark:text-zinc-400 font-medium">
                    • {openInfo.timeText}
                  </span>
                  <FiChevronDown
                    className={`text-sm text-gray-400 group-hover:text-gray-600 dark:text-zinc-400 dark:group-hover:text-zinc-200 transition-transform duration-300 ${showSchedule ? "rotate-180 text-rose-500 dark:text-rose-400" : ""
                      }`}
                  />
                </button>

                {shop?.scheduleForLater && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowDeliveryPicker((prev) => !prev);
                      if (showSchedule) setShowSchedule(false);
                    }}
                    className={`group inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs sm:text-[13px] font-semibold border transition-all duration-200 cursor-pointer shadow-xs hover:shadow-sm ${selectedSchedule
                        ? "bg-amber-50 hover:bg-amber-100/70 dark:bg-amber-950/40 dark:hover:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800/80"
                        : "bg-orange-50 hover:bg-orange-100/70 dark:bg-orange-950/40 dark:hover:bg-orange-950/60 text-orange-600 dark:text-orange-400 border border-orange-200 dark:border-orange-800/80"
                      }`}
                    title="Click to select delivery time"
                  >
                    <span>
                      {selectedSchedule
                        ? `📅 Scheduled: ${selectedSchedule.dateLabel} • ${selectedSchedule.timeSlot}`
                        : `📅 Schedule for later`}
                    </span>
                    <FiChevronDown
                      className={`text-sm text-gray-400 group-hover:text-gray-600 dark:text-zinc-400 dark:group-hover:text-zinc-200 transition-transform duration-300 ${showDeliveryPicker ? "rotate-180 text-orange-600 dark:text-orange-400" : ""
                        }`}
                    />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:gap-4 mt-2.5 text-gray-500 dark:text-zinc-400 text-xs sm:text-sm font-medium">
                <span className="inline-flex items-center gap-1.5 bg-gray-50 dark:bg-zinc-800/80 px-2.5 py-1 rounded-lg">
                  <FiMapPin className="text-[#E23744]" />
                  {calculatedDistanceInfo.distance}
                </span>
                <span className="inline-flex items-center gap-1.5 bg-gray-50 dark:bg-zinc-800/80 px-2.5 py-1 rounded-lg">
                  <FiClock className="text-orange-500" />
                  {calculatedDistanceInfo.time}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <div className="flex flex-col items-center bg-[#24963F] text-white rounded-xl shadow-xs overflow-hidden">
                <div className="px-3 py-1 flex items-center gap-1 font-bold text-sm sm:text-base">
                  <span>{shop?.rating || "4.2"}</span>
                  <FaStar className="text-[11px]" />
                </div>
                <div className="bg-white dark:bg-zinc-800 text-gray-600 dark:text-zinc-300 text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 w-full text-center border-t border-gray-100 dark:border-zinc-700">
                  Delivery
                </div>
              </div>
            </div>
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

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5">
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
                <div className="bg-slate-50/80 dark:bg-zinc-950/50 rounded-xl p-3.5 sm:p-4 border border-slate-200/60 dark:border-zinc-800">
                  <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-slate-200/70 dark:border-zinc-800/70">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-lg bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 flex items-center justify-center text-xs">
                        <FiClock />
                      </div>
                      <div>
                        <h4 className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white leading-tight">
                          Select Delivery Time
                        </h4>
                        <p className="text-[11px] text-gray-500 dark:text-zinc-400">
                          {activeScheduleDate === availableDates[0]?.dateStr
                            ? "Available starting 1 hour after current time"
                            : "Choose your preferred delivery window"}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowFullPickerModal(true)}
                        className="text-[11px] font-bold text-orange-600 dark:text-orange-400 hover:underline px-1.5 py-0.5 rounded cursor-pointer"
                      >
                        All Categories
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowDeliveryPicker(false)}
                        className="p-1 rounded-md text-gray-400 hover:text-gray-600 dark:hover:text-zinc-200 hover:bg-slate-200/60 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                        title="Close"
                      >
                        <FiX className="text-sm" />
                      </button>
                    </div>
                  </div>

                  <div className="flex gap-2 mb-3">
                    {availableDates.map((d) => (
                      <button
                        key={d.dateStr}
                        type="button"
                        onClick={() => setActiveScheduleDate(d.dateStr)}
                        className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex flex-col items-center border ${activeScheduleDate === d.dateStr
                            ? "bg-orange-600 text-white border-orange-600 shadow-xs"
                            : "bg-white dark:bg-zinc-900 text-gray-700 dark:text-zinc-300 border-slate-200/80 dark:border-zinc-800 hover:bg-gray-50 dark:hover:bg-zinc-800"
                          }`}
                      >
                        <span className="text-[10px] uppercase font-bold opacity-80">{d.label}</span>
                        <span className="text-xs font-extrabold">{d.fullDisplay.split(",")[1]?.trim() || d.fullDisplay}</span>
                      </button>
                    ))}
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5 text-[11px]">
                      <span className="font-bold text-gray-500 dark:text-zinc-400 uppercase tracking-wider">
                        Available Windows {activeScheduleDate === availableDates[0]?.dateStr && "(Current time + 1 hr)"}
                      </span>
                      {activeScheduleDate === availableDates[0]?.dateStr && activeSlotData.earliestOneHourTime && (
                        <span className="font-semibold text-orange-600 dark:text-orange-400">
                          Earliest: {activeSlotData.earliestOneHourTime}
                        </span>
                      )}
                    </div>

                    {activeSlotData.availableSlots.length === 0 ? (
                      <div className="text-center py-5 text-gray-400 dark:text-zinc-500 text-xs bg-white dark:bg-zinc-900/60 rounded-lg border border-dashed border-slate-200 dark:border-zinc-800">
                        No delivery slots remaining for today. Please select tomorrow.
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-1">
                        {activeSlotData.availableSlots.map((slot) => {
                          const isSelected =
                            selectedSchedule?.dateStr === activeScheduleDate &&
                            selectedSchedule?.timeSlot === slot.label;
                          return (
                            <button
                              key={slot.label}
                              type="button"
                              onClick={() => handleSelectScheduleSlot(slot)}
                              className={`p-2 rounded-lg border text-xs font-bold transition-all text-left flex items-center justify-between cursor-pointer ${isSelected
                                  ? "bg-orange-50 dark:bg-orange-950/40 border-orange-500 text-orange-700 dark:text-orange-300 shadow-xs ring-1 ring-orange-400"
                                  : "bg-white dark:bg-zinc-900 border-slate-200/80 dark:border-zinc-800 text-gray-800 dark:text-zinc-200 hover:border-orange-300"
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
                    <div className="mt-3 pt-2.5 border-t border-slate-200/70 dark:border-zinc-800 flex items-center justify-between text-xs">
                      <span className="text-gray-600 dark:text-zinc-400">
                        Scheduled: <strong className="text-gray-900 dark:text-white">{selectedSchedule.dateLabel} • {selectedSchedule.timeSlot}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={handleClearSchedule}
                        className="text-rose-600 dark:text-rose-400 hover:underline font-bold text-xs cursor-pointer"
                      >
                        Reset (Deliver Now)
                      </button>
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="sticky top-[65px] bg-[#FAF9F6]/95 dark:bg-[#0c0c0e]/95 backdrop-blur-md z-20 py-4 flex gap-3 overflow-x-auto scrollbar-none -mx-4 px-4 sm:mx-0 sm:px-0 mask-gradient">
          <button
            onClick={handleVegToggle}
            className={`border rounded-xl px-3 py-2 flex items-center gap-2 shrink-0 transition-colors ${vegOnly ? "bg-green-50 dark:bg-green-950/40 border-green-500" : "bg-white dark:bg-zinc-900 border-gray-200 dark:border-zinc-800"}`}
          >
            <div
              className={`w-4 h-4 rounded-sm border flex items-center justify-center ${vegOnly ? "border-green-600" : "border-gray-400 dark:border-zinc-600"}`}
            >
              <div
                className={`w-2 h-2 rounded-full ${vegOnly ? "bg-green-600" : "bg-gray-400 dark:bg-zinc-600"}`}
              ></div>
            </div>
            <span className="text-[13px] font-bold text-gray-700 dark:text-zinc-300 tracking-wide">
              Veg
            </span>
          </button>

          <button
            onClick={handleNonVegToggle}
            className={`border rounded-xl px-3 py-2 flex items-center gap-2 shrink-0 transition-colors ${nonVegOnly ? "bg-red-50 dark:bg-red-950/40 border-red-500" : "bg-white dark:bg-zinc-900 border-gray-200 dark:border-zinc-800"}`}
          >
            <div
              className={`w-4 h-4 rounded-sm border flex items-center justify-center ${nonVegOnly ? "border-[#E23744]" : "border-gray-400 dark:border-zinc-600"}`}
            >
              <div
                className={`w-2 h-2 rounded-full ${nonVegOnly ? "bg-[#E23744]" : "bg-gray-400 dark:bg-zinc-600"}`}
              ></div>
            </div>
            <span className="text-[13px] font-bold text-gray-700 dark:text-zinc-300 tracking-wide">
              Non-Veg
            </span>
          </button>

          <div className="w-[1px] h-8 bg-gray-200 dark:bg-zinc-800 shrink-0 self-center mx-1"></div>
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => setActiveCategory(c)}
              className={`whitespace-nowrap px-5 py-2 rounded-xl text-[13px] font-bold tracking-wide transition-all shrink-0 border ${activeCategory === c
                ? "bg-gray-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-gray-900 dark:border-zinc-100 shadow-md"
                : "bg-white dark:bg-zinc-900 text-gray-600 dark:text-zinc-400 border-gray-200 dark:border-zinc-800 hover:bg-gray-50 dark:hover:bg-zinc-800"
                }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="-mt-1">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2 pb-2 flex items-center justify-between border-b border-gray-100 dark:border-zinc-800 border-dashed">
            {activeCategory === "All" ? "Recommended" : activeCategory}
            <span className="text-sm font-medium text-gray-400 dark:text-zinc-500">
              {displayItems?.length || 0} items
            </span>
          </h2>

          <AnimatePresence mode="popLayout">
            {displayItems?.map((item, index) => (
              <motion.div
                key={item._id || index}
                layout
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="border-b border-gray-200/70 dark:border-zinc-800 py-6 sm:py-2 last:border-0 group"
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
                    <p className="text-[15px] sm:text-[16px] font-bold text-gray-900 dark:text-white mt-1.5">
                      ₹{item.price}
                    </p>
                    <div className="flex items-center gap-2 mt-2.5">
                      <div className="flex items-center gap-1 px-1.5 py-0.5 rounded text-white text-[11px] font-bold bg-[#24963F]">
                        <span>{item.rating || "4.0"}</span>
                        <FaStar className="text-[9px]" />
                      </div>
                      <span className="text-gray-500 dark:text-zinc-400 text-xs font-semibold">
                        ({item.totalReviews || 3} votes)
                      </span>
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
                        className="w-[130px] h-[130px] sm:w-[156px] sm:h-[156px] object-cover cursor-pointer hover:scale-105 transition-transform duration-500" />
                    </div>
                    <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 w-[110px] sm:w-[120px] h-10 shadow-lg rounded-xl">
                      {cartCount[item._id] ? (
                        <div className="flex items-center justify-between w-full h-full bg-white dark:bg-zinc-900 border border-[#E23744] rounded-xl overflow-hidden">
                          <button
                            onClick={() =>
                              dispatch(
                                removeFromCart({
                                  shopId: shop?._id,
                                  itemId: item._id,
                                }),
                              )
                            }
                            className="w-1/3 h-full flex items-center justify-center text-xl font-bold text-gray-500 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800">
                            {" "}−{" "}
                          </button>
                          <span className="w-1/3 h-full flex items-center justify-center text-[15px] font-bold text-[#E23744]">
                            {cartCount[item._id].quantity}
                          </span>
                          <button
                            onClick={() => handleAdd(item)}
                            className="w-1/3 h-full flex items-center justify-center text-xl font-bold text-[#E23744] hover:bg-green-50 dark:hover:bg-zinc-800" >
                            {" "}+{" "}
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => handleAdd(item)}
                          className="w-full h-full bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 hover:border-[#E23744] dark:hover:border-[#E23744] rounded-xl text-[#E23744] font-bold text-[15px] uppercase tracking-wider shadow-sm transition-colors"
                        >
                          Add
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>

      <AnimatePresence>
        {isSearchActive && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="fixed inset-0 z-50 bg-white dark:bg-zinc-950 flex flex-col">
            <div className="flex items-center gap-3 px-4 py-4 border-b border-gray-100 dark:border-zinc-800 shadow-sm">
              <button
                onClick={() => {
                  setIsSearchActive(false);
                  setSearchQuery("");
                }}
                className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-zinc-800 text-gray-700 dark:text-zinc-200"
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
                searchResults.map((item) => (
                  <div
                    key={item._id}
                    className="flex items-start justify-between gap-4 py-6 border-b border-gray-100 dark:border-zinc-850 bg-white dark:bg-zinc-950">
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
                      <p className="text-gray-900 dark:text-white font-bold text-[15px] mt-1.5">
                        ₹{item.price}
                      </p>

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
                            className="w-[130px] h-[130px] object-cover"
                          />
                        ) : (
                          <div className="w-[130px] h-[130px] bg-gray-100 dark:bg-zinc-800 flex items-center justify-center text-gray-400 text-xs">
                            No Image
                          </div>
                        )}
                      </div>

                      <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 w-[110px] h-10 shadow-lg rounded-xl">
                        {cartCount[item._id] ? (
                          <div className="flex items-center justify-between w-full h-full bg-white dark:bg-zinc-900 border border-[#E23744] rounded-xl overflow-hidden">
                            <button
                              onClick={() =>
                                dispatch(
                                  removeFromCart({
                                    shopId: shop?._id,
                                    itemId: item._id,
                                  }),
                                )
                              }
                              className="w-1/3 h-full flex items-center justify-center text-xl font-bold text-gray-500 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800">
                              −
                            </button>
                            <span className="w-1/3 h-full flex items-center justify-center text-[15px] font-bold text-[#E23744]">
                              {cartCount[item._id].quantity}
                            </span>
                            <button
                              onClick={() => handleAdd(item)}
                              className="w-1/3 h-full flex items-center justify-center text-xl font-bold text-[#E23744] hover:bg-green-50 dark:hover:bg-zinc-800">
                              +
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => handleAdd(item)}
                            className="w-full h-full bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 hover:border-[#E23744] rounded-xl text-[#E23744] font-bold text-[15px] uppercase tracking-wider shadow-sm transition-colors">
                            Add
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))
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
              className="fixed inset-0 bg-black/50 z-40" />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="fixed bottom-0 left-0 right-0 bg-white dark:bg-zinc-900 rounded-t-3xl z-50 p-5 max-h-[60vh] flex flex-col border-t border-gray-100 dark:border-zinc-800">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-extrabold text-gray-900 dark:text-white">Menu</h3>
                <button
                  onClick={() => setIsMenuOpen(false)}
                  className="bg-gray-100 dark:bg-zinc-800 p-2 rounded-full text-gray-600 dark:text-zinc-300">
                  <FiX />
                </button>
              </div>
              <div className="overflow-y-auto flex-1">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => {
                      setActiveCategory(cat);
                      setIsMenuOpen(false);
                      window.scrollTo({ top: 300, behavior: "smooth" });
                    }}
                    className={`w-full flex items-center justify-between py-4 border-b border-gray-100 dark:border-zinc-800 text-left ${activeCategory === cat ? "text-[#E23744] font-bold" : "text-gray-700 dark:text-zinc-300 font-medium"}`}>
                    <span className="text-[16px]">
                      {cat === "All" ? "Recommended" : cat}
                    </span>
                    {activeCategory === cat && (
                      <FiChevronRight className="text-lg" />
                    )}
                  </button>
                ))}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedItem && (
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
                  src={selectedItem.image}
                  alt={selectedItem.name}
                  className="w-full h-full object-cover"
                />

                <div className="absolute bottom-3 right-3 w-6 h-6 rounded-sm bg-white/80 backdrop-blur-xl shadow-lg flex items-center justify-center">
                  <div
                    className={`w-3 h-3 rounded-full ${selectedItem.type?.toLowerCase() === "veg"
                      ? "bg-[#1D8F24]"
                      : "bg-[#E23744]"
                      }`}
                  />
                </div>
              </div>
              <div className="overflow-y-auto custom-scrollbar flex-1 p-5">
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white leading-tight">
                  {selectedItem.name}
                </h2>
                <p className="text-lg font-bold text-gray-900 dark:text-white mt-1">
                  ₹{selectedItem.price}
                </p>
                <p className="text-gray-500 dark:text-zinc-400 text-sm mt-4 leading-relaxed font-medium">
                  {selectedItem.description}
                </p>
                <div className="mt-8">
                  {cartCount[selectedItem._id] ? (
                    <div className="flex items-center justify-between w-full h-12 bg-white dark:bg-zinc-800 border border-[#E23744] shadow-sm rounded-xl overflow-hidden">
                      <button
                        onClick={() =>
                          dispatch(
                            removeFromCart({
                              shopId: shop?._id,
                              itemId: selectedItem._id,
                            }),
                          )
                        }
                        className="w-1/3 h-full flex items-center justify-center text-2xl font-bold text-gray-600 dark:text-zinc-300 hover:bg-gray-50 dark:hover:bg-zinc-700">
                        {" "}−{" "}
                      </button>
                      <span className="w-1/3 h-full flex items-center justify-center text-lg font-bold text-[#E23744]">
                        {cartCount[selectedItem._id].quantity}
                      </span>
                      <button
                        onClick={() => handleAdd(selectedItem)}
                        className="w-1/3 h-full flex items-center justify-center text-2xl font-bold text-[#E23744] hover:bg-green-50 dark:hover:bg-zinc-700"
                      >
                        {" "}+{" "}
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => handleAdd(selectedItem)}
                      className="w-full py-3.5 rounded-xl bg-[#E23744] hover:bg-[#d62e3b] text-white font-bold text-[15px] uppercase tracking-wide"
                    >
                      Add Item
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {totalItems > 0 && (
          <motion.div
            initial={{ y: 150, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 150, opacity: 0 }}
            transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
            className="fixed bottom-4 left-1/2 -translate-x-1/2 w-[92%] sm:w-[95%] max-w-3xl z-30">
            <div
              onClick={() => navigate(`/cart/${shop?._id}`)}
              className="bg-green-700 text-white rounded-xl shadow-xl shadow-green-900/20 px-4 py-3.5 flex justify-between items-center cursor-pointer hover:bg-green-800 active:scale-[0.98] transition-all">
              <div className="flex flex-col">
                <span className="text-[12px] font-semibold text-white/90 uppercase tracking-wider mb-0.5">
                  {totalItems} Item{totalItems > 1 ? "s" : ""} added
                </span>
                <span className="font-bold text-[17px] leading-none">
                  ₹{totalPrice.toLocaleString("en-IN")}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[15px] font-bold tracking-wide">
                View Cart <span className="text-xl leading-none">›</span>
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
          if (shop?._id) {
            sessionStorage.setItem(`selectedSchedule_${shop._id}`, JSON.stringify(slotInfo));
            sessionStorage.setItem(`deliveryMode_${shop._id}`, "schedule");
          }
        }}
      />
    </div>
  );
};

export default MenuCard;
