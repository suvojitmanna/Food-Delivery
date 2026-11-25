import axios from "axios";
import { useEffect, useRef, useState, useMemo, useCallback } from "react";
import { FaLocationDot, FaXmark, FaGear, FaChevronDown, FaCrown, FaStore } from "react-icons/fa6";
import { IoIosSearch } from "react-icons/io";
import { MdLogout, MdOutlineDeliveryDining, MdOutlineAccountBalanceWallet, MdStorefront, MdSoupKitchen } from "react-icons/md";
import { motion, AnimatePresence } from "framer-motion";
import { useDispatch, useSelector } from "react-redux";
import { serverUrl, glassToast } from "../config";
import { setUserData, toggleTheme } from "../redux/userSlice";
import { switchActiveShop } from "../redux/ownerSlice";
import { FaUserCircle } from "react-icons/fa";
import { TbReceipt2 } from "react-icons/tb";
import {
  FiMic,
  FiSun,
  FiMoon,
  FiDollarSign,
  FiTag,
  FiCrosshair,
  FiCheck,
  FiMail,
  FiPhone,
  FiShield,
  FiX,
  FiExternalLink,
  FiMenu,
  FiLayers,
  FiBarChart2,
  FiSliders,
  FiPlusCircle,
} from "react-icons/fi";
import { useNavigate, useLocation } from "react-router-dom";
import { RiEBikeLine } from "react-icons/ri";
import { detectCurrentGPSLocation } from "../utils/location";
import { getShopTimingInfo } from "../utils/scheduleHelper";
import EmailOtpVerifier from "./common/EmailOtpVerifier";

const LocationMenu = ({
  menuRef,
  onQuickGPS,
  isGpsLoading,
  onChooseOnMap,
  selectedLocation,
}) => (
  <motion.div
    ref={menuRef}
    initial={{ opacity: 0, y: 8, scale: 0.96 }}
    animate={{ opacity: 1, y: 0, scale: 1 }}
    exit={{ opacity: 0, y: 8, scale: 0.96 }}
    transition={{ duration: 0.15 }}
    className="absolute top-12 left-0 w-72 max-w-[calc(100vw-32px)] bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl border border-slate-200/80 dark:border-zinc-800 p-2.5 z-50 space-y-1.5 text-left"
  >
    <p className="px-2 pt-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
      Delivery Location
    </p>

    <button
      type="button"
      onClick={onQuickGPS}
      disabled={isGpsLoading}
      className="w-full flex items-center gap-2.5 p-2 rounded-xl hover:bg-orange-50 dark:hover:bg-zinc-800 text-left transition group cursor-pointer"
    >
      <div className="w-8 h-8 rounded-full bg-orange-100 dark:bg-orange-950/60 text-[#ff4d2d] flex items-center justify-center shrink-0">
        <FiCrosshair
          className={`text-sm ${isGpsLoading ? "animate-spin" : "group-hover:scale-110 transition-transform"
            }`}
        />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-bold text-[#ff4d2d]">
          {isGpsLoading ? "Detecting location..." : "Use current GPS location"}
        </p>
        <p className="text-[10px] text-slate-400 dark:text-zinc-500 truncate">
          Auto-detect live coordinates
        </p>
      </div>
    </button>

    <button
      type="button"
      onClick={onChooseOnMap}
      className="w-full flex items-center gap-2.5 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-zinc-800 text-left transition group cursor-pointer"
    >
      <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 flex items-center justify-center shrink-0">
        <FaLocationDot className="text-xs group-hover:scale-110 transition-transform" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-bold text-slate-800 dark:text-zinc-100">
          Choose on map
        </p>
        <p className="text-[10px] text-slate-400 dark:text-zinc-500 truncate">
          Search or pin exact address
        </p>
      </div>
    </button>

    {selectedLocation && (
      <div className="mt-1 pt-2 border-t border-slate-100 dark:border-zinc-800/80 px-2">
        <p className="text-[10px] text-slate-400 dark:text-zinc-500 uppercase font-semibold">
          Current:
        </p>
        <p className="text-xs font-medium text-slate-700 dark:text-zinc-300 truncate">
          {selectedLocation.address ||
            selectedLocation.buildingName ||
            selectedLocation.city}
        </p>
      </div>
    )}
  </motion.div>
);

const Nav = ({
  insideOwnerLayout = false,
  onOpenMobileSidebar,
  accountModalOpen,
  onAccountModalChange,
}) => {
  const { userData, city, myOrders, theme } = useSelector((state) => state.user);
  const { myShopData, myShops } = useSelector((state) => state.owner);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  const [showInfo, setShowInfo] = useState(false);
  const [internalAccountModal, setInternalAccountModal] = useState(false);
  const showAccountModal =
    typeof accountModalOpen === "boolean" ? accountModalOpen : internalAccountModal;
  const setShowAccountModal = useCallback(
    (next) => {
      if (onAccountModalChange) {
        onAccountModalChange(
          typeof next === "function" ? next(showAccountModal) : next
        );
      } else {
        setInternalAccountModal(next);
      }
    },
    [onAccountModalChange, showAccountModal]
  );
  const [showChangeEmailBox, setShowChangeEmailBox] = useState(false);
  const [newAccountEmail, setNewAccountEmail] = useState("");
  const [showExtraEmailBox, setShowExtraEmailBox] = useState(false);
  const [newExtraAccountEmail, setNewExtraAccountEmail] = useState("");
  const [showOutletDropdown, setShowOutletDropdown] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [showResponsiveSearch, setShowResponsiveSearch] = useState(true);
  const lastScrollY = useRef(0);
  const [search, setSearch] = useState("");

  useEffect(() => {
    const handleScroll = () => {
      const isFocused =
        desktopSearchRef.current === document.activeElement ||
        mobileSearchRef.current === document.activeElement;

      if (isFocused || Boolean(search.trim())) {
        setShowResponsiveSearch(true);
        return;
      }

      const currentScrollY = window.scrollY;
      if (currentScrollY <= 30) {
        setShowResponsiveSearch(true);
      } else if (currentScrollY > lastScrollY.current + 6) {
        setShowResponsiveSearch(false);
      } else if (currentScrollY < lastScrollY.current - 6) {
        setShowResponsiveSearch(true);
      }
      lastScrollY.current = currentScrollY;
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [search]);

  const [searchResults, setSearchResults] = useState({
    restaurants: [],
    items: [],
    categories: [],
  });
  const [searchLoading, setSearchLoading] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState(() => {
    const saved = localStorage.getItem("selectedLocation");
    return saved ? JSON.parse(saved) : null;
  });
  const [showLocationMenu, setShowLocationMenu] = useState(false);
  const [isGpsLoading, setIsGpsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const hasVoiceSupport =
    typeof window !== "undefined" &&
    !!(window.SpeechRecognition || window.webkitSpeechRecognition);

  const dropdownRef = useRef();
  const outletDropdownRef = useRef();
  const recognitionRef = useRef(null);
  const desktopSearchRef = useRef(null);
  const mobileSearchRef = useRef(null);
  const searchPanelRef = useRef(null);
  const mobileSearchPanelRef = useRef(null);
  const searchToggleRef = useRef(null);
  const locationMenuRef = useRef(null);
  const locationBtnRef = useRef(null);
  const mobileLocationMenuRef = useRef(null);
  const mobileLocationBtnRef = useRef(null);

  const handleQuickGPSDetect = async (e) => {
    e?.stopPropagation?.();
    setIsGpsLoading(true);
    try {
      const geoKey = import.meta.env.VITE_GEO_API_KEY;
      await detectCurrentGPSLocation(geoKey);
      setShowLocationMenu(false);
    } catch (err) {
      alert(err.message || "Failed to detect current location.");
    } finally {
      setIsGpsLoading(false);
    }
  };

  useEffect(() => {
    const handleClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowInfo(false);
      }
      if (outletDropdownRef.current && !outletDropdownRef.current.contains(e.target)) {
        setShowOutletDropdown(false);
      }

      const inDesktopLoc =
        (locationMenuRef.current && locationMenuRef.current.contains(e.target)) ||
        (locationBtnRef.current && locationBtnRef.current.contains(e.target));
      const inMobileLoc =
        (mobileLocationMenuRef.current && mobileLocationMenuRef.current.contains(e.target)) ||
        (mobileLocationBtnRef.current && mobileLocationBtnRef.current.contains(e.target));

      if (!inDesktopLoc && !inMobileLoc) {
        setShowLocationMenu(false);
      }

      const inDesktopSearch =
        searchPanelRef.current && searchPanelRef.current.contains(e.target);
      const inMobileSearch =
        mobileSearchPanelRef.current && mobileSearchPanelRef.current.contains(e.target);
      const inSearchToggle =
        searchToggleRef.current && searchToggleRef.current.contains(e.target);

      if (!inDesktopSearch && !inMobileSearch && !inSearchToggle) {
        setShowSearch(false);
        setSearch("");
        setSearchResults({
          restaurants: [],
          items: [],
          categories: [],
        });
      }
    };

    document.addEventListener("mousedown", handleClick);
    return () => { document.removeEventListener("mousedown", handleClick); };
  }, []);

  useEffect(() => {
    const loadLocation = () => {
      try {
        const saved = localStorage.getItem("selectedLocation");
        if (saved) {
          const loc = JSON.parse(saved);
          setSelectedLocation(loc);
        }
      } catch (error) {
        console.error("Failed to load location:", error);
      }
    };

    const handleLocationChanged = (event) => {
      setSelectedLocation(event.detail);
    };
    window.addEventListener("locationChanged", handleLocationChanged);
    window.addEventListener("focus", loadLocation);
    loadLocation();
    return () => {
      window.removeEventListener("locationChanged", handleLocationChanged);
      window.removeEventListener("focus", loadLocation);
    };
  }, []);

  useEffect(() => {
    const query = search.trim();
    if (!query) {
      const resetTimer = setTimeout(() => {
        setSearchResults({
          restaurants: [],
          items: [],
          categories: [],
        });
      }, 0);
      return () => clearTimeout(resetTimer);
    }

    const timer = setTimeout(async () => {
      try {
        setSearchLoading(true);
        let lat;
        let lng;
        if (
          Array.isArray(selectedLocation?.coordinates) &&
          selectedLocation.coordinates.length >= 2
        ) {
          lng = Number(selectedLocation.coordinates[0]);
          lat = Number(selectedLocation.coordinates[1]);
        } else if (
          Array.isArray(selectedLocation?.location?.coordinates) &&
          selectedLocation.location.coordinates.length >= 2
        ) {
          lng = Number(selectedLocation.location.coordinates[0]);
          lat = Number(selectedLocation.location.coordinates[1]);
        } else if (
          selectedLocation?.latitude != null &&
          selectedLocation?.longitude != null
        ) {
          lat = Number(selectedLocation.latitude);
          lng = Number(selectedLocation.longitude);
        } else if (
          selectedLocation?.lat != null &&
          selectedLocation?.lng != null
        ) {
          lat = Number(selectedLocation.lat);
          lng = Number(selectedLocation.lng);
        } else if (
          selectedLocation?.location?.latitude != null &&
          selectedLocation?.location?.longitude != null
        ) {
          lat = Number(selectedLocation.location.latitude);
          lng = Number(selectedLocation.location.longitude);
        } else if (
          selectedLocation?.location?.lat != null &&
          selectedLocation?.location?.lng != null
        ) {
          lat = Number(selectedLocation.location.lat);
          lng = Number(selectedLocation.location.lng);
        }

        const selectedCity =
          selectedLocation?.city || selectedLocation?.cityName;
        if (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) {
          setSearchResults({
            restaurants: [],
            items: [],
            categories: [],
          });
          return;
        }
        const { data } = await axios.get(`${serverUrl}/api/item/search`, {
          params: {
            q: query,
            city: selectedCity,
            lat,
            lng,
          },
          withCredentials: true,
        });
        if (data.success) {
          setSearchResults({
            restaurants: data.restaurants || [],
            items: data.items || [],
            categories: data.categories || [],
          });
        }
      } catch (error) {
        console.error("Search error:", error);
      } finally {
        setSearchLoading(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [search, selectedLocation]);

  useEffect(() => {
    if (showSearch) {
      const timer = setTimeout(() => {
        mobileSearchRef.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [showSearch]);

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
    if (!recognitionRef.current) return;
    if (isListening) {
      recognitionRef.current.stop();
    } else {
      setSearch("");
      recognitionRef.current.start();
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && search.trim()) {
      setShowSearch(false);
    }
  };

  const handleLogout = async () => {
    try {
      await axios.get(`${serverUrl}/api/auth/signout`, {
        withCredentials: true,
      });
      dispatch(setUserData(null));
      navigate("/signin");
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const getInitials = useCallback((name) => {
    if (!name) return "GU";
    return name
      .split(" ")
      .map((word) => word[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
  }, []);

  const locationString = useMemo(() => {
    if (selectedLocation) {
      const cityName = selectedLocation.city || selectedLocation.cityName || selectedLocation.areaName;
      const area = selectedLocation.areaName && selectedLocation.areaName !== cityName ? selectedLocation.areaName : selectedLocation.buildingName;
      if (cityName && area && area !== "Current Location") {
        return `${cityName}, ${area}`;
      }
      if (cityName) return cityName;
      if (selectedLocation.address) return selectedLocation.address;
    }

    if (city) {
      const cityName = city.city || city.town || city.village || city.municipality || city.county;
      const subArea = city.suburb || city.district || city.neighbourhood || city.state_district;

      if (cityName && subArea && cityName !== subArea) {
        return `${cityName}, ${subArea}`;
      }
      if (cityName) return cityName;
      if (city.formatted) return city.formatted;
      if (city.address_line1 || city.address_line2) {
        return [city.address_line1, city.address_line2].filter(Boolean).join(", ");
      }
    }

    return "Set Location";
  }, [selectedLocation, city]);

  const activeOrders = useMemo(() => {
    return (
      myOrders?.filter((order) =>
        order.shopOrders?.some(
          (shopOrder) => shopOrder.status?.toLowerCase() !== "delivered",
        ),
      ) || []
    );
  }, [myOrders]);

  const ownerPendingOrders = useMemo(() => {
    return (
      myOrders?.filter(
        (order) =>
          order.status?.toLowerCase() === "pending" ||
          order.shopOrders?.some(
            (shopOrder) =>
              shopOrder.status?.toLowerCase() === "pending" ||
              shopOrder.status?.toLowerCase() === "placed",
          ),
      ) || []
    );
  }, [myOrders]);

  const activeDeliveries = useMemo(() => {
    return (
      myOrders?.filter(
        (order) => order.status?.toLowerCase() !== "delivered",
      ) || []
    );
  }, [myOrders]);

  const searchResultsDropdown = (
    <AnimatePresence>
      {search.trim() && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          className="absolute top-14 left-0 w-full bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl border border-slate-200/80 dark:border-zinc-800 overflow-hidden z-[100]">
          {searchLoading ? (
            <div className="p-5 space-y-4">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="flex items-center gap-3 animate-pulse">
                  <div className="w-12 h-12 rounded-xl bg-slate-200 dark:bg-zinc-800" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 bg-slate-200 dark:bg-zinc-800 rounded w-1/2" />
                    <div className="h-2 bg-slate-100 dark:bg-zinc-800/60 rounded w-1/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="max-h-[500px] overflow-y-auto">
              {searchResults.items?.length > 0 && (
                <div className="p-3">
                  <p className="px-3 py-2 text-xs font-bold text-slate-400 dark:text-zinc-500 uppercase">
                    Food
                  </p>
                  {searchResults.items.map((item) => (
                    <button
                      key={item._id}
                      onClick={() => {
                        setSearch("");
                        setShowSearch(false);
                        navigate(`/menu/${item.shop?._id}`);
                      }}
                      className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-orange-50 dark:hover:bg-zinc-800/70 text-left transition cursor-pointer">
                      <img
                        src={item.image}
                        alt={item.name}
                        className="w-12 h-12 rounded-xl object-cover" />
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-slate-800 dark:text-zinc-100 truncate">
                          {item.name}
                        </p>
                        <p className="text-xs text-slate-400 dark:text-zinc-400 truncate">
                          {item.shop?.name}
                        </p>
                        <p className="flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 font-medium mt-1">
                          <RiEBikeLine size={16} className="shrink-0" />
                          {Number(item.distance) < 1
                            ? `${Math.round(Number(item.distance) * 1000)} m away`
                            : `${Number(item.distance).toFixed(1)} km away`}
                        </p>
                      </div>
                      <span className="text-sm font-bold text-slate-700 dark:text-zinc-200">
                        ₹{item.price}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {searchResults.restaurants?.length > 0 && (
                <div className="p-3 border-t-2 border-dashed border-slate-200 dark:border-zinc-800">
                  <p className="px-3 py-2 text-xs font-bold text-slate-400 dark:text-zinc-500 uppercase">
                    Restaurants
                  </p>
                  {searchResults.restaurants.map((shop) => {
                    const timing = getShopTimingInfo(shop);
                    const isClosed = !timing.isCurrentlyOpen;
                    return (
                      <button
                        key={shop._id}
                        onClick={() => {
                          setSearch("");
                          setShowSearch(false);
                          navigate(`/menu/${shop._id}`);
                        }}
                        className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-orange-50 dark:hover:bg-zinc-800/70 text-left transition cursor-pointer">
                        <div className="relative w-12 h-12 shrink-0">
                          <img
                            src={shop.image}
                            alt={shop.name}
                            className={`w-12 h-12 rounded-xl object-cover ${isClosed ? "grayscale contrast-75 brightness-75" : ""}`}
                          />
                          {isClosed && (
                            <span
                              className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-rose-500 border-2 border-white dark:border-zinc-900"
                              title="Closed"
                            />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="font-semibold text-slate-800 dark:text-zinc-100 truncate">
                              {shop.name}
                            </p>
                            {isClosed && (
                              <span className="text-[10px] px-2 py-0.5 rounded-md font-black uppercase tracking-wider bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400 shrink-0">
                                Closed
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-400 dark:text-zinc-400 truncate">
                            {isClosed ? (
                              <span className="text-rose-600 dark:text-rose-400 font-bold">
                                {timing.nextOpenText || `Opens at ${timing.formattedOpen}`}
                              </span>
                            ) : (
                              shop.description
                            )}
                          </p>
                          {shop.distance != null && (
                            <p className="flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 font-medium mt-1">
                              <RiEBikeLine size={16} className="shrink-0" />{" "}
                              {Number(shop.distance) < 1
                                ? `${Math.round(Number(shop.distance) * 1000)} m away`
                                : `${Number(shop.distance).toFixed(1)} km away`}
                            </p>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {!searchResults.items?.length &&
                !searchResults.restaurants?.length && (
                  <div className="py-10 text-center">
                    <IoIosSearch className="mx-auto text-4xl text-slate-300 dark:text-zinc-600" />
                    <p className="mt-2 font-semibold text-slate-600 dark:text-zinc-300">
                      No results found
                    </p>
                    <p className="text-sm text-slate-400 dark:text-zinc-500">
                      Try searching for another food or restaurant
                    </p>
                  </div>
                )}
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );

  const shopsList = Array.isArray(myShops) && myShops.length > 0 ? myShops : myShopData ? [myShopData] : [];

  const layoutPageMeta = useMemo(() => {
    const params = new URLSearchParams(location.search);
    const tab = params.get("tab") || "orders";
    const mode = params.get("mode");
    const p = location.pathname;
    if (p === "/") {
      if (!myShopData) {
        return { title: "Partner Setup", subtitle: "Onboard your restaurant", icon: FiPlusCircle };
      }
      if (tab === "menu") {
        return { title: "Menu & Stock Control", subtitle: "Manage dishes & 86'd availability", icon: FiLayers };
      }
      if (tab === "outlets") {
        return { title: "All Outlets & Menus", subtitle: "Multi-branch controls & hours", icon: MdStorefront };
      }
      if (tab === "analytics") {
        return { title: "Operations & KPIs", subtitle: "Store metrics & insights", icon: FiBarChart2 };
      }
      return { title: "Live Orders (KDS)", subtitle: "Real-time kitchen dispatch", icon: MdSoupKitchen };
    }
    if (p === "/my-order" || p === "/my-orders") {
      return { title: "Store Orders", subtitle: "Order history & rider tracking", icon: TbReceipt2 };
    }
    if (p === "/shop-earnings") {
      return { title: "Earnings & Payouts", subtitle: "Revenue & settlements ledger", icon: FiDollarSign };
    }
    if (p === "/add-item") {
      return { title: "Add New Dish", subtitle: "Menu catalog studio", icon: FiPlusCircle };
    }
    if (p.startsWith("/edit-item")) {
      return { title: "Edit Dish", subtitle: "Update pricing & recipe notes", icon: FiSliders };
    }
    if (p === "/create-edit-shop") {
      return mode === "new" || !myShopData
        ? { title: "Register Restaurant", subtitle: "Outlet onboarding wizard", icon: FiPlusCircle }
        : { title: "Outlet Settings", subtitle: "Profile, hours, KYC & bank", icon: FiSliders };
    }
    if (p.startsWith("/track-order")) {
      return { title: "Order Details", subtitle: "Order breakdown & timeline", icon: TbReceipt2 };
    }
    return { title: "Partner Studio", subtitle: "Restaurant workspace", icon: MdStorefront };
  }, [location.pathname, location.search, myShopData]);

  const LayoutPageIcon = layoutPageMeta.icon;
  const isOwnerShopVerified = !["draft", "under_review", "rejected"].includes(
    myShopData?.onboardingStatus
  );
  const isOwnerShopOpen = isOwnerShopVerified && myShopData?.isOpen !== false;

  return (
    <>
      <header
        className={
          insideOwnerLayout
            ? "sticky top-0 left-0 w-full z-30 transition-all duration-300"
            : `fixed top-0 left-0 w-full z-50 transition-all duration-300 transform ${
                showResponsiveSearch || showSearch
                  ? "translate-y-0 opacity-100 pointer-events-auto"
                  : "-translate-y-full opacity-0 pointer-events-none"
              }`
        }
      >
        <nav className="w-full bg-white/80 dark:bg-zinc-950/80 backdrop-blur-xl border-b border-slate-200/70 dark:border-zinc-800/80 shadow-[0_4px_24px_-8px_rgba(15,23,42,0.06)] dark:shadow-none transition-colors duration-200">
          <div className="max-w-7xl mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 md:gap-4 min-w-0">
              {insideOwnerLayout && onOpenMobileSidebar && (
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.94 }}
                  onClick={onOpenMobileSidebar}
                  aria-label="Open left navigation menu"
                  className="lg:hidden w-10 h-10 rounded-xl flex items-center justify-center bg-slate-100/80 dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 text-slate-700 dark:text-zinc-200 hover:border-[#ff4d2d]/50 hover:text-[#ff4d2d] transition cursor-pointer shrink-0"
                >
                  <FiMenu size={19} />
                </motion.button>
              )}

              <motion.div
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className={`${
                  insideOwnerLayout ? "flex lg:hidden" : "flex"
                } items-center gap-2.5 cursor-pointer select-none shrink-0`}
                onClick={() => navigate("/")}
              >
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#ff4d2d] to-rose-600 flex items-center justify-center shadow-md shadow-orange-500/20 dark:shadow-none">
                  <MdOutlineDeliveryDining className="text-white text-xl" />
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-[#E23744] italic font-black text-2xl tracking-tighter">
                    Vingo
                  </span>
                  {userData?.role === "owner" && (
                    <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md bg-orange-50 dark:bg-orange-950/50 border border-orange-200/70 dark:border-orange-900/50 text-[10px] font-extrabold uppercase tracking-wider text-[#ff4d2d]">
                      Partner
                    </span>
                  )}
                </div>
              </motion.div>

              {insideOwnerLayout && (
                <AnimatePresence mode="wait">
                  <motion.div
                    key={layoutPageMeta.title}
                    initial={{ opacity: 0, y: -5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 5 }}
                    transition={{ duration: 0.16, ease: "easeOut" }}
                    className="hidden lg:flex items-center gap-2.5 min-w-0"
                  >
                    <div className="w-9 h-9 rounded-xl bg-orange-50 dark:bg-orange-950/40 border border-orange-200/70 dark:border-orange-900/40 text-[#ff4d2d] flex items-center justify-center shrink-0">
                      <LayoutPageIcon size={17} />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-sm font-black tracking-tight text-slate-900 dark:text-white truncate leading-tight">
                        {layoutPageMeta.title}
                      </h2>
                      <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400 truncate">
                        {layoutPageMeta.subtitle}
                      </p>
                    </div>
                  </motion.div>
                </AnimatePresence>
              )}

              {userData?.role === "owner" && shopsList.length > 0 && myShopData && (
                <div className="relative hidden md:block" ref={outletDropdownRef}>
                  <button
                    type="button"
                    onClick={() => setShowOutletDropdown((prev) => !prev)}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100/80 dark:bg-zinc-900 hover:bg-slate-200/70 dark:hover:bg-zinc-800 border border-slate-200/80 dark:border-zinc-800 transition-all cursor-pointer max-w-[260px]"
                  >
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${myShopData.isOpen !== false ? "bg-emerald-500 animate-pulse" : "bg-rose-500"
                        }`}
                    />
                    <span className="text-xs font-bold text-slate-800 dark:text-zinc-100 truncate">
                      {myShopData.name}
                    </span>
                    <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400 truncate hidden lg:inline">
                      · {myShopData.outletName || myShopData.city || "Main"}
                    </span>
                    <FaChevronDown
                      className={`text-[10px] text-slate-400 shrink-0 transition-transform ${showOutletDropdown ? "rotate-180 text-[#ff4d2d]" : ""
                        }`}
                    />
                  </button>

                  <AnimatePresence>
                    {showOutletDropdown && (
                      <motion.div
                        initial={{ opacity: 0, y: 8, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 8, scale: 0.97 }}
                        transition={{ duration: 0.15 }}
                        className="absolute left-0 top-12 w-72 bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl border border-slate-200/80 dark:border-zinc-800 p-2 z-50"
                      >
                        <div className="px-2.5 py-1.5 flex items-center justify-between">
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                            Switch Active Kitchen ({shopsList.length})
                          </span>
                          <button
                            onClick={() => {
                              setShowOutletDropdown(false);
                              navigate("/create-edit-shop?mode=new");
                            }}
                            className="text-[11px] font-bold text-[#ff4d2d] hover:underline cursor-pointer"
                          >
                            + Add Outlet
                          </button>
                        </div>

                        <div className="max-h-64 overflow-y-auto space-y-1 mt-1">
                          {shopsList.map((s) => {
                            const isCurrent = s._id?.toString() === myShopData?._id?.toString();
                            return (
                              <button
                                key={s._id}
                                type="button"
                                onClick={() => {
                                  dispatch(switchActiveShop(s._id));
                                  setShowOutletDropdown(false);
                                  glassToast(`Active kitchen: ${s.name} (${s.city || "Branch"})`, "success");
                                }}
                                className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-left transition cursor-pointer ${isCurrent
                                  ? "bg-orange-50 dark:bg-orange-950/40 text-[#ff4d2d] border border-orange-200/70 dark:border-orange-900/50"
                                  : "hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200"
                                  }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className="w-8 h-8 rounded-lg overflow-hidden bg-slate-100 dark:bg-zinc-800 shrink-0 border border-slate-200/70 dark:border-zinc-700 flex items-center justify-center">
                                    {s.image ? (
                                      <img src={s.image} alt={s.name} className="w-full h-full object-cover" />
                                    ) : (
                                      <FaStore size={12} className="text-slate-400" />
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-xs font-bold truncate">{s.name}</p>
                                    <p className="text-[10px] text-slate-500 dark:text-zinc-400 truncate flex items-center gap-1">
                                      <span
                                        className={`w-1.5 h-1.5 rounded-full ${s.isOpen !== false ? "bg-emerald-500" : "bg-rose-500"
                                          }`}
                                      />
                                      {s.outletName || s.city || "Branch"}
                                    </p>
                                  </div>
                                </div>
                                {isCurrent && <FiCheck size={14} className="shrink-0 text-[#ff4d2d]" />}
                              </button>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              {userData?.role === "user" && (
                <div
                  ref={searchPanelRef}
                  className="hidden relative lg:flex items-center w-[450px] h-11 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 px-4 shadow-sm hover:shadow-md transition-all duration-300 focus-within:border-[#ff4d2d]"
                >
                  <div className="relative border-r border-slate-200 dark:border-zinc-800 pr-2 max-w-[42%]">
                    <button
                      ref={locationBtnRef}
                      type="button"
                      onClick={() => setShowLocationMenu((prev) => !prev)}
                      className="flex items-center gap-2 cursor-pointer hover:bg-orange-50 dark:hover:bg-zinc-800/70 rounded-xl px-2 py-1 transition-all group w-full text-left"
                    >
                      <FaLocationDot className="text-[#ff4d2d] shrink-0" />
                      <span
                        className="truncate text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-300"
                        title={selectedLocation?.address || city?.formatted || locationString}
                      >
                        {locationString}
                      </span>
                      <FaChevronDown
                        className={`text-slate-400 dark:text-zinc-500 text-[10px] shrink-0 ml-0.5 transition-transform ${showLocationMenu ? "rotate-180 text-[#ff4d2d]" : "group-hover:text-[#ff4d2d]"
                          }`}
                      />
                    </button>

                    <AnimatePresence>
                      {showLocationMenu && (
                        <LocationMenu
                          menuRef={locationMenuRef}
                          onQuickGPS={handleQuickGPSDetect}
                          isGpsLoading={isGpsLoading}
                          onChooseOnMap={() => {
                            setShowLocationMenu(false);
                            navigate("/change-location");
                          }}
                          selectedLocation={selectedLocation}
                        />
                      )}
                    </AnimatePresence>
                  </div>

                  <div className="flex items-center gap-2 flex-1 pl-3 pr-1">
                    <IoIosSearch className="text-slate-400 dark:text-zinc-400 text-xl shrink-0" />
                    <input
                      ref={desktopSearchRef}
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder="Search restaurants, food..."
                      className="w-full bg-transparent outline-none text-sm text-slate-700 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500"
                    />
                    {hasVoiceSupport && (
                      <button
                        onClick={toggleListening}
                        aria-label={
                          isListening ? "Stop listening" : "Start voice search"
                        }
                        className={`p-1.5 rounded-full transition-all duration-300 ${isListening
                          ? "bg-[#ff4d2d]/10 text-[#ff4d2d]"
                          : "text-slate-400 dark:text-zinc-400 hover:text-[#ff4d2d] hover:bg-slate-50 dark:hover:bg-zinc-800"
                          }`}
                      >
                        <FiMic
                          className={`text-lg ${isListening ? "animate-pulse scale-110" : ""}`}
                        />
                      </button>
                    )}
                  </div>
                  {searchResultsDropdown}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              {userData?.role === "user" && (
                <>
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    ref={searchToggleRef}
                    onClick={() => setShowSearch(!showSearch)}
                    className="lg:hidden w-10 h-10 rounded-xl flex items-center justify-center bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 hover:bg-[#ff4d2d]/10 transition-all"
                  >
                    {showSearch ? (
                      <FaXmark className="text-lg text-[#ff4d2d]" />
                    ) : (
                      <IoIosSearch className="text-xl text-slate-700 dark:text-zinc-200" />
                    )}
                  </motion.button>
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    className="relative hidden lg:flex items-center gap-2 h-10 px-4 rounded-xl border border-slate-200 dark:border-zinc-800 bg-[#ff4d2d]/10 text-[#ff4d2d] font-semibold text-xs cursor-pointer"
                    onClick={() => navigate("/my-order")}
                  >
                    <TbReceipt2 size={18} className="shrink-0" />
                    <span>My Orders</span>
                    {activeOrders.length > 0 && (
                      <span className="bg-[#ff4d2d] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                        {activeOrders.length}
                      </span>
                    )}
                  </motion.button>
                </>
              )}

              {userData?.role === "deliveryBoy" && (
                <>
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    className="relative hidden lg:flex items-center gap-2 h-10 px-4 rounded-xl border border-slate-200 dark:border-zinc-800 bg-[#ff4d2d]/10 text-[#ff4d2d] font-semibold text-xs cursor-pointer"
                    onClick={() => navigate("/")}
                  >
                    <MdOutlineDeliveryDining size={18} className="shrink-0" />
                    <span>Deliveries</span>
                    {activeDeliveries.length > 0 && (
                      <span className="bg-[#ff4d2d] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                        {activeDeliveries.length}
                      </span>
                    )}
                  </motion.button>
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    className="relative hidden lg:flex items-center gap-2 h-10 px-4 rounded-xl border border-emerald-200 dark:border-emerald-800/40 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 font-semibold text-xs cursor-pointer"
                    onClick={() => navigate("/delivery-earnings")}
                  >
                    <MdOutlineAccountBalanceWallet size={18} className="shrink-0" />
                    <span>Earnings</span>
                  </motion.button>
                </>
              )}

              {userData?.role === "admin" && (
                <>
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    className="relative hidden lg:flex items-center gap-2 h-10 px-4 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-[#ff4d2d] font-bold text-xs cursor-pointer"
                    onClick={() => navigate("/vingo-owner")}
                  >
                    <FaCrown size={15} className="shrink-0 text-amber-500" />
                    <span>Vingo Owner</span>
                  </motion.button>
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    className="relative hidden lg:flex items-center gap-2 h-10 px-4 rounded-xl border border-emerald-200 dark:border-emerald-800/40 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 font-bold text-xs cursor-pointer"
                    onClick={() => navigate("/vingo-earnings")}
                  >
                    <MdOutlineAccountBalanceWallet size={16} className="shrink-0" />
                    <span>Treasury</span>
                  </motion.button>
                </>
              )}

              {insideOwnerLayout && myShopData && (
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => navigate("/?tab=outlets")}
                  className={`hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[11px] font-extrabold cursor-pointer transition ${
                    !isOwnerShopVerified
                      ? "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border-amber-200/80 dark:border-amber-900/40"
                      : isOwnerShopOpen
                        ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200/80 dark:border-emerald-900/40"
                        : "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border-rose-200/80 dark:border-rose-900/40"
                  }`}
                  title="Manage outlet availability"
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      !isOwnerShopVerified
                        ? "bg-amber-500"
                        : isOwnerShopOpen
                          ? "bg-emerald-500 animate-pulse"
                          : "bg-rose-500"
                    }`}
                  />
                  <span>
                    {!isOwnerShopVerified
                      ? myShopData.onboardingStatus === "rejected"
                        ? "Rejected"
                        : "Pending Verify"
                      : isOwnerShopOpen
                        ? "Kitchen Live"
                        : "Kitchen Paused"}
                  </span>
                </motion.button>
              )}

              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.94 }}
                onClick={() => dispatch(toggleTheme())}
                aria-label="Toggle dark mode"
                title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center bg-slate-100/80 dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 text-slate-700 dark:text-amber-400 hover:bg-orange-50 dark:hover:bg-zinc-800 hover:border-orange-200 dark:hover:border-zinc-700 transition-all cursor-pointer overflow-hidden"
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={theme === "dark" ? "sun" : "moon"}
                    initial={{ rotate: -40, scale: 0.65, opacity: 0 }}
                    animate={{ rotate: 0, scale: 1, opacity: 1 }}
                    exit={{ rotate: 40, scale: 0.65, opacity: 0 }}
                    transition={{ duration: 0.16 }}
                    className="flex items-center justify-center"
                  >
                    {theme === "dark" ? (
                      <FiSun className="text-lg text-amber-400" />
                    ) : (
                      <FiMoon className="text-lg text-slate-700" />
                    )}
                  </motion.span>
                </AnimatePresence>
              </motion.button>

              <div className="relative" ref={dropdownRef}>
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setShowInfo(!showInfo)}
                  className={`relative h-9 sm:h-10 rounded-xl bg-slate-100/80 dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 hover:border-[#ff4d2d]/50 transition-all flex items-center cursor-pointer ${
                    insideOwnerLayout ? "gap-2 p-1 sm:pr-2.5" : "w-9 sm:w-10 justify-center overflow-hidden"
                  }`}
                >
                  <div
                    className={`rounded-lg bg-gradient-to-br from-slate-100 to-slate-200 dark:from-zinc-800 dark:to-zinc-700 overflow-hidden flex items-center justify-center shrink-0 ${
                      insideOwnerLayout ? "w-7 h-7 sm:w-8 sm:h-8" : "w-full h-full"
                    }`}
                  >
                    {!userData?.profilePic ? (
                      <span className="font-bold text-slate-700 dark:text-zinc-200 text-xs">
                        {getInitials(userData?.fullName)}
                      </span>
                    ) : (
                      <img
                        src={userData.profilePic}
                        alt="profile"
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    )}
                  </div>
                  {insideOwnerLayout && (
                    <>
                      <span className="hidden sm:block text-xs font-bold text-slate-700 dark:text-zinc-200 max-w-[100px] truncate">
                        {userData?.fullName?.split(" ")[0] || "Partner"}
                      </span>
                      <FaChevronDown
                        className={`hidden sm:block text-[9px] text-slate-400 transition-transform duration-200 ${
                          showInfo ? "rotate-180 text-[#ff4d2d]" : ""
                        }`}
                      />
                    </>
                  )}
                </motion.button>

                <AnimatePresence>
                  {showInfo && (
                    <motion.div
                      initial={{ opacity: 0, y: 12, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 12, scale: 0.97 }}
                      transition={{ duration: 0.18 }}
                      className="absolute right-0 top-14 w-72 bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-2xl shadow-2xl overflow-hidden z-50"
                    >
                      <div className="px-4 py-4 bg-gradient-to-r from-orange-50/80 to-rose-50/60 dark:from-zinc-800/80 dark:to-zinc-900 border-b border-slate-100 dark:border-zinc-800 flex justify-between items-center gap-3">
                        <div className="truncate flex-1">
                          <p className="text-[11px] text-slate-500 dark:text-zinc-400 font-medium">
                            Signed in as
                          </p>
                          <h3
                            className="text-sm font-bold text-slate-900 dark:text-zinc-100 mt-0.5 truncate"
                            title={userData?.fullName || "Partner"}
                          >
                            {userData?.fullName || "Partner"}
                          </h3>
                          {userData?.role && (
                            <span className="inline-block mt-1 px-2 py-0.5 bg-orange-100 dark:bg-orange-950/60 text-[#ff4d2d] text-[10px] font-extrabold uppercase tracking-wider rounded-md">
                              {userData.role}
                            </span>
                          )}
                        </div>

                        <div className="w-11 h-11 rounded-xl overflow-hidden border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 flex items-center justify-center shrink-0">
                          {userData?.profilePic ? (
                            <img
                              src={userData.profilePic}
                              alt={userData?.fullName || "User profile"}
                              className="w-full h-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <FaUserCircle className="text-slate-400 text-2xl" />
                          )}
                        </div>
                      </div>

                      <div className="p-2 space-y-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setShowInfo(false);
                            setShowAccountModal(true);
                          }}
                          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-xs font-semibold text-slate-700 dark:text-zinc-200 cursor-pointer hover:bg-slate-100/80 dark:hover:bg-zinc-800"
                        >
                          <FaGear className="text-slate-400 text-sm" />
                          <span>Account Settings</span>
                        </button>


                        <button
                          onClick={() => dispatch(toggleTheme())}
                          aria-label="Toggle dark mode"
                          title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
                          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-xs font-medium text-slate-700 dark:text-zinc-200 cursor-pointer hover:bg-slate-100/80 dark:hover:bg-zinc-800"
                        >
                          {theme === "dark" ? (<>
                            <FiSun className="text-lg text-amber-400" />
                            <span>Dark Mode</span>
                          </>) : (<>
                            <FiMoon className="text-lg text-blue-700" />
                            <span>Light Mode</span>
                          </>)}
                        </button>


                        {userData?.role === "user" && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setShowInfo(false);
                                navigate("/offers");
                              }}
                              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-xs font-semibold text-amber-600 dark:text-amber-400 cursor-pointer hover:bg-amber-50 dark:hover:bg-amber-950/30"
                            >
                              <FiTag className="text-sm" />
                              <span>Offers & Coupons</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setShowInfo(false);
                                navigate("/my-order");
                              }}
                              className="w-full flex lg:hidden items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-xs font-semibold text-slate-700 dark:text-zinc-200 cursor-pointer hover:bg-slate-100 dark:hover:bg-zinc-800"
                            >
                              <TbReceipt2 className="text-sm" />
                              <span>My Orders</span>
                            </button>
                          </>
                        )}

                        {userData?.role === "owner" && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setShowInfo(false);
                                navigate("/shop-earnings");
                              }}
                              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-xs font-bold text-emerald-600 dark:text-emerald-400 cursor-pointer hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                            >
                              <FiDollarSign className="text-sm" />
                              <span>Restaurant Earnings</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setShowInfo(false);
                                navigate("/my-order");
                              }}
                              className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl transition-all text-xs font-semibold text-slate-700 dark:text-zinc-200 cursor-pointer hover:bg-slate-100/80 dark:hover:bg-zinc-800"
                            >
                              <span className="flex items-center gap-3">
                                <TbReceipt2 className="text-slate-400 text-sm" />
                                <span>My Orders</span>
                              </span>
                              {ownerPendingOrders.length > 0 && (
                                <span className="px-1.5 py-0.5 rounded-full bg-[#ff4d2d] text-white text-[10px] font-black">
                                  {ownerPendingOrders.length}
                                </span>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setShowInfo(false);
                                navigate("/create-edit-shop?mode=new");
                              }}
                              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-xs font-semibold text-slate-700 dark:text-zinc-200 cursor-pointer hover:bg-slate-100/80 dark:hover:bg-zinc-800"
                            >
                              <MdStorefront className="text-[#ff4d2d] text-sm" />
                              <span>Register New Outlet</span>
                            </button>
                          </>
                        )}

                        {userData?.role === "deliveryBoy" && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setShowInfo(false);
                                navigate("/");
                              }}
                              className="lg:hidden w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-zinc-200 cursor-pointer hover:bg-slate-100 dark:hover:bg-zinc-800"
                            >
                              <MdOutlineDeliveryDining className="text-sm" />
                              <span>Deliveries</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setShowInfo(false);
                                navigate("/delivery-earnings");
                              }}
                              className="lg:hidden w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-emerald-600 dark:text-emerald-400 cursor-pointer hover:bg-emerald-50 dark:hover:bg-zinc-800"
                            >
                              <MdOutlineAccountBalanceWallet className="text-sm" />
                              <span>Earnings</span>
                            </button>
                          </>
                        )}

                        <div className="pt-1 mt-1 border-t border-slate-100 dark:border-zinc-800">
                          <button
                            type="button"
                            onClick={handleLogout}
                            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-all text-xs font-bold text-rose-600 dark:text-rose-400 cursor-pointer"
                          >
                            <MdLogout className="text-sm" />
                            <span>Logout</span>
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </nav>

        <AnimatePresence>
          {userData?.role === "user" && showSearch && (
            <motion.div
              ref={mobileSearchPanelRef}
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="lg:hidden w-full px-3.5 pt-1 pb-2.5 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-xl border-b border-slate-200/80 dark:border-zinc-800/80 shadow-md"
            >
              <div className="relative flex items-center h-11 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 px-2.5 focus-within:border-[#ff4d2d] focus-within:bg-white transition-all duration-200">
                <div className="relative border-r border-slate-200 dark:border-zinc-700 pr-2 mr-2 max-w-[42%] shrink-0">
                  <button
                    ref={mobileLocationBtnRef}
                    type="button"
                    onClick={() => setShowLocationMenu((prev) => !prev)}
                    className="flex items-center gap-1.5 cursor-pointer hover:bg-orange-50 dark:hover:bg-zinc-700/60 rounded-lg px-1.5 py-1 transition-all group w-full text-left"
                  >
                    <FaLocationDot className="text-[#ff4d2d] shrink-0 text-xs" />
                    <span
                      className="truncate text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-300"
                      title={selectedLocation?.address || city?.formatted || locationString}
                    >
                      {locationString}
                    </span>
                    <FaChevronDown
                      className={`text-slate-400 dark:text-zinc-500 text-[9px] shrink-0 ml-0.5 transition-transform ${showLocationMenu ? "rotate-180 text-[#ff4d2d]" : "group-hover:text-[#ff4d2d]"
                        }`}
                    />
                  </button>

                  <AnimatePresence>
                    {showLocationMenu && (
                      <LocationMenu
                        menuRef={mobileLocationMenuRef}
                        onQuickGPS={handleQuickGPSDetect}
                        isGpsLoading={isGpsLoading}
                        onChooseOnMap={() => {
                          setShowLocationMenu(false);
                          navigate("/change-location");
                        }}
                        selectedLocation={selectedLocation}
                      />
                    )}
                  </AnimatePresence>
                </div>

                <div className="flex items-center gap-1.5 flex-1 min-w-0 pl-1">
                  <IoIosSearch className="text-slate-400 dark:text-zinc-400 text-lg shrink-0" />
                  <input
                    ref={mobileSearchRef}
                    type="text"
                    value={search}
                    onKeyDown={handleKeyDown}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search food, restaurants..."
                    className="w-full h-full bg-transparent outline-none text-xs sm:text-sm text-slate-700 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 font-medium"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch("")}
                      className="p-1 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-zinc-300 mr-0.5 shrink-0 cursor-pointer"
                    >
                      <FaXmark className="text-xs" />
                    </button>
                  )}
                  {hasVoiceSupport && (
                    <button
                      type="button"
                      onClick={toggleListening}
                      aria-label={isListening ? "Stop listening" : "Start voice search"}
                      className={`p-1.5 rounded-full transition-all duration-300 shrink-0 ${isListening
                        ? "bg-[#ff4d2d]/10 text-[#ff4d2d]"
                        : "text-slate-400 dark:text-zinc-400 hover:text-[#ff4d2d] hover:bg-slate-100 dark:hover:bg-zinc-700"
                        }`}
                    >
                      <FiMic className={`text-base ${isListening ? "animate-pulse scale-110" : ""}`} />
                    </button>
                  )}
                </div>

                {searchResultsDropdown}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <AnimatePresence>
        {showAccountModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
            onClick={() => setShowAccountModal(false)}
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-zinc-900 rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-200/80 dark:border-zinc-800"
            >
              <div className="p-5 bg-gradient-to-r from-[#ff4d2d] to-orange-500 text-white flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center font-black text-lg overflow-hidden border border-white/20">
                    {userData?.profilePic ? (
                      <img src={userData.profilePic} alt={userData.fullName} className="w-full h-full object-cover" />
                    ) : (
                      getInitials(userData?.fullName)
                    )}
                  </div>
                  <div>
                    <h3 className="font-black text-base tracking-tight">{userData?.fullName || "Partner Account"}</h3>
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider bg-white/20 px-2 py-0.5 rounded-full">
                      <FiShield size={10} /> Verified {userData?.role || "Owner"}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => setShowAccountModal(false)}
                  className="p-2 rounded-xl bg-white/15 hover:bg-white/25 transition cursor-pointer"
                >
                  <FiX size={16} />
                </button>
              </div>

              <div className="p-5 space-y-4">
                <div className="space-y-2.5 text-xs">
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200/60 dark:border-zinc-800 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-slate-500 dark:text-zinc-400 font-semibold">
                        <FiMail size={14} className="text-[#ff4d2d]" /> Primary Email
                      </span>
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-bold text-slate-800 dark:text-zinc-100 truncate max-w-[175px]">
                          {userData?.email || "Not set"}
                        </span>
                        {userData?.authType !== "google" && !userData?.googleId && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowChangeEmailBox((prev) => !prev);
                              setNewAccountEmail("");
                            }}
                            className="text-[11px] font-extrabold text-[#ff4d2d] hover:underline cursor-pointer shrink-0"
                          >
                            {showChangeEmailBox ? "Cancel" : "Change"}
                          </button>
                        )}
                      </div>
                    </div>

                    {showChangeEmailBox && (
                      <div className="pt-2 border-t border-slate-200/70 dark:border-zinc-700/70 space-y-2">
                        <input
                          type="email"
                          placeholder="Enter new primary business email"
                          value={newAccountEmail}
                          onChange={(e) => setNewAccountEmail(e.target.value)}
                          className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-slate-800 dark:text-zinc-100 outline-none focus:border-[#E23744]"
                        />
                        {newAccountEmail.trim() && (
                          <EmailOtpVerifier
                            email={newAccountEmail}
                            purpose="account"
                            buttonLabel="Send OTP & Update Email"
                            compact
                            onVerified={() => {
                              setShowChangeEmailBox(false);
                              setNewAccountEmail("");
                            }}
                          />
                        )}
                      </div>
                    )}
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200/60 dark:border-zinc-800 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-slate-500 dark:text-zinc-400 font-semibold">
                        <FiCheck size={14} className="text-emerald-500" /> Extra Verified Emails
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setShowExtraEmailBox((prev) => !prev);
                          setNewExtraAccountEmail("");
                        }}
                        className="text-[11px] font-extrabold text-[#ff4d2d] hover:underline cursor-pointer"
                      >
                        {showExtraEmailBox ? "Close" : "+ Add Extra"}
                      </button>
                    </div>

                    {(userData?.verifiedBusinessEmails || []).filter(
                      (e) => e?.toLowerCase() !== userData?.email?.toLowerCase()
                    ).length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {(userData?.verifiedBusinessEmails || [])
                          .filter(
                            (e) =>
                              e?.toLowerCase() !== userData?.email?.toLowerCase()
                          )
                          .map((extraEmail) => (
                            <span
                              key={extraEmail}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/40 text-[11px] font-bold"
                            >
                              <span>✓ {extraEmail}</span>
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    const { data } = await axios.delete(
                                      `${serverUrl}/api/shop/extra-business-email`,
                                      {
                                        data: {
                                          email: extraEmail,
                                          fromAccount: true,
                                        },
                                        withCredentials: true,
                                      }
                                    );
                                    if (data?.user) {
                                      dispatch(setUserData(data.user));
                                    }
                                    glassToast(`Removed ${extraEmail}`, "success");
                                  } catch {
                                    glassToast("Failed to remove email", "error");
                                  }
                                }}
                                className="hover:text-rose-600 cursor-pointer ml-0.5"
                                aria-label={`Remove ${extraEmail}`}
                              >
                                <FiX size={11} />
                              </button>
                            </span>
                          ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-400 dark:text-zinc-500">
                        No extra business emails added yet.
                      </p>
                    )}

                    {showExtraEmailBox && (
                      <div className="pt-2 border-t border-slate-200/70 dark:border-zinc-700/70 space-y-2">
                        <input
                          type="email"
                          placeholder="Enter extra business / billing email"
                          value={newExtraAccountEmail}
                          onChange={(e) => setNewExtraAccountEmail(e.target.value)}
                          className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-slate-800 dark:text-zinc-100 outline-none focus:border-[#E23744]"
                        />
                        {newExtraAccountEmail.trim() && (
                          <EmailOtpVerifier
                            email={newExtraAccountEmail}
                            purpose="extra"
                            shopId={myShopData?._id}
                            buttonLabel="Send OTP & Verify"
                            compact
                            onVerified={() => {
                              setShowExtraEmailBox(false);
                              setNewExtraAccountEmail("");
                            }}
                          />
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200/60 dark:border-zinc-800">
                    <span className="flex items-center gap-2 text-slate-500 dark:text-zinc-400 font-semibold">
                      <FiPhone size={14} className="text-[#ff4d2d]" /> Mobile
                    </span>
                    <span className="font-bold text-slate-800 dark:text-zinc-100">
                      {userData?.mobile || "Not set"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200/60 dark:border-zinc-800">
                    <span className="flex items-center gap-2 text-slate-500 dark:text-zinc-400 font-semibold">
                      <MdStorefront size={15} className="text-[#ff4d2d]" /> Registered Outlets
                    </span>
                    <span className="font-bold text-slate-800 dark:text-zinc-100">
                      {shopsList.length} {shopsList.length === 1 ? "Branch" : "Branches"}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAccountModal(false);
                      navigate(myShopData ? `/create-edit-shop?mode=edit&shopId=${myShopData._id}` : "/create-edit-shop");
                    }}
                    className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-zinc-800 hover:bg-orange-50 dark:hover:bg-zinc-700 text-slate-800 dark:text-zinc-100 text-xs font-bold transition cursor-pointer"
                  >
                    <FiExternalLink size={13} className="text-[#ff4d2d]" />
                    <span>Outlet Profile</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAccountModal(false);
                      navigate("/shop-earnings");
                    }}
                    className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer"
                  >
                    <FiDollarSign size={13} />
                    <span>Payouts Ledger</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};

export default Nav;
