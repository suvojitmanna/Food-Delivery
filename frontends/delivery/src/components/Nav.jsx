import axios from "axios";
import { useEffect, useRef, useState, useMemo, useCallback } from "react";
import { FaLocationDot, FaXmark, FaGear, FaChevronDown, FaCrown } from "react-icons/fa6";
import { IoIosSearch } from "react-icons/io";
import { MdLogout, MdOutlineDeliveryDining, MdOutlineAccountBalanceWallet } from "react-icons/md";
import { motion, AnimatePresence } from "framer-motion";
import { useDispatch, useSelector } from "react-redux";
import { serverUrl } from "../config";
import { setUserData, toggleTheme } from "../redux/userSlice";
import { FaPlus, FaUserCircle } from "react-icons/fa";
import { TbReceipt2 } from "react-icons/tb";
import { FiMic, FiSun, FiMoon, FiDollarSign, FiTag, FiCrosshair, FiShield } from "react-icons/fi";
import { useNavigate } from "react-router-dom";
import { RiEBikeLine } from "react-icons/ri";
import { detectCurrentGPSLocation } from "../utils/location";
import { getShopTimingInfo } from "../utils/scheduleHelper";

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
    className="absolute top-12 left-0 w-72 max-w-[calc(100vw-32px)] bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl border border-gray-100 dark:border-zinc-800 p-2.5 z-50 space-y-1.5 text-left"
  >
    <p className="px-2 pt-1 text-[10px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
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
          className={`text-sm ${
            isGpsLoading ? "animate-spin" : "group-hover:scale-110 transition-transform"
          }`}
        />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-bold text-[#ff4d2d]">
          {isGpsLoading ? "Detecting location..." : "Use current GPS location"}
        </p>
        <p className="text-[10px] text-gray-400 dark:text-zinc-500 truncate">
          Auto-detect live coordinates
        </p>
      </div>
    </button>

    <button
      type="button"
      onClick={onChooseOnMap}
      className="w-full flex items-center gap-2.5 p-2 rounded-xl hover:bg-gray-50 dark:hover:bg-zinc-800 text-left transition group cursor-pointer"
    >
      <div className="w-8 h-8 rounded-full bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-zinc-200 flex items-center justify-center shrink-0">
        <FaLocationDot className="text-xs group-hover:scale-110 transition-transform" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-bold text-gray-800 dark:text-zinc-100">
          Choose on map
        </p>
        <p className="text-[10px] text-gray-400 dark:text-zinc-500 truncate">
          Search or pin exact address
        </p>
      </div>
    </button>

    {selectedLocation && (
      <div className="mt-1 pt-2 border-t border-gray-100 dark:border-zinc-800/80 px-2">
        <p className="text-[10px] text-gray-400 dark:text-zinc-500 uppercase font-semibold">
          Current:
        </p>
        <p className="text-xs font-medium text-gray-700 dark:text-zinc-300 truncate">
          {selectedLocation.address ||
            selectedLocation.buildingName ||
            selectedLocation.city}
        </p>
      </div>
    )}
  </motion.div>
);

const Nav = () => {
  const { userData, city, myOrders, theme } = useSelector((state) => state.user);
  const { myShopData } = useSelector((state) => state.owner);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [showInfo, setShowInfo] = useState(false);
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
          const location = JSON.parse(saved);
          setSelectedLocation(location);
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
      navigate("/login");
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
            (shopOrder) => shopOrder.status?.toLowerCase() === "pending",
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
          className="absolute top-14 left-0 w-full bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl border border-gray-100 dark:border-zinc-800 overflow-hidden z-[100]">
          {searchLoading ? (
            <div className="p-5 space-y-4">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="flex items-center gap-3 animate-pulse">
                  <div className="w-12 h-12 rounded-xl bg-gray-200 dark:bg-zinc-800" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 bg-gray-200 dark:bg-zinc-800 rounded w-1/2" />
                    <div className="h-2 bg-gray-100 dark:bg-zinc-800/60 rounded w-1/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="max-h-[500px] overflow-y-auto">
              {searchResults.items?.length > 0 && (
                <div className="p-3">
                  <p className="px-3 py-2 text-xs font-bold text-gray-400 dark:text-zinc-500 uppercase">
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
                        <p className="font-semibold text-gray-800 dark:text-zinc-100 truncate">
                          {item.name}
                        </p>
                        <p className="text-xs text-gray-400 dark:text-zinc-400 truncate">
                          {item.shop?.name}
                        </p>
                        <p className="flex items-center gap-1 text-xs text-green-600 dark:text-green-400 font-medium mt-1">
                          <RiEBikeLine size={16} className="shrink-0" />
                          {Number(item.distance) < 1
                            ? `${Math.round(Number(item.distance) * 1000)} m away`
                            : `${Number(item.distance).toFixed(1)} km away`}
                        </p>
                      </div>
                      <span className="text-sm font-bold text-gray-700 dark:text-zinc-200">
                        ₹{item.price}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {searchResults.restaurants?.length > 0 && (
                <div className="p-3 border-t-2 border-dashed border-gray-200 dark:border-zinc-800">
                  <p className="px-3 py-2 text-xs font-bold text-gray-400 dark:text-zinc-500 uppercase">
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
                            <p className="font-semibold text-gray-800 dark:text-zinc-100 truncate">
                              {shop.name}
                            </p>
                            {isClosed && (
                              <span className="text-[10px] px-2 py-0.5 rounded-md font-black uppercase tracking-wider bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400 shrink-0">
                                Closed
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-gray-400 dark:text-zinc-400 truncate">
                            {isClosed ? (
                              <span className="text-rose-600 dark:text-rose-400 font-bold">
                                {timing.nextOpenText || `Opens at ${timing.formattedOpen}`}
                              </span>
                            ) : (
                              shop.description
                            )}
                          </p>
                          {shop.distance != null && (
                            <p className="flex items-center gap-1 text-xs text-green-600 dark:text-green-400 font-medium mt-1">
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
                    <IoIosSearch className="mx-auto text-4xl text-gray-300 dark:text-zinc-600" />
                    <p className="mt-2 font-semibold text-gray-600 dark:text-zinc-300">
                      No results found
                    </p>
                    <p className="text-sm text-gray-400 dark:text-zinc-500">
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

  return (
    <header
      className={`fixed top-0 left-0 w-full z-50 transition-all duration-300 transform ${showResponsiveSearch || showSearch
        ? "translate-y-0 opacity-100 pointer-events-auto"
        : "-translate-y-full opacity-0 pointer-events-none"
        }`}
    >
      <nav className="w-full bg-white/95 dark:bg-zinc-950/95 backdrop-blur-2xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-none border-b border-gray-100/80 dark:border-zinc-800/80 transition-colors duration-200">
        <div className="max-w-7xl mx-auto px-4 md:px-8 h-15 flex items-center justify-between">
          <div className="flex items-center gap-8">
            <motion.div
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="flex items-center gap-2 cursor-pointer select-none"
              onClick={() => navigate("/")}>
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#E23744] to-rose-600 flex items-center justify-center shadow-lg shadow-red-200 dark:shadow-none">
                <MdOutlineDeliveryDining className="text-white text-2xl" />
              </div>
              <h1 className="text-2xl md:text-3xl font-black tracking-tight">
                <span className="text-[#E23744] italic font-black text-3xl tracking-tighter">Vingo</span>
              </h1>
            </motion.div>

            {userData?.role === "user" && (
              <div
                ref={searchPanelRef}
                className="hidden relative lg:flex items-center w-[450px] h-12 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 px-4 shadow-sm hover:shadow-md transition-all duration-300 focus-within:border-[#ff4d2d] dark:focus-within:border-[#ff4d2d]"
              >
                <div className="relative border-r border-gray-200 dark:border-zinc-800 pr-2 max-w-[42%]">
                  <button
                    ref={locationBtnRef}
                    type="button"
                    onClick={() => setShowLocationMenu((prev) => !prev)}
                    className="flex items-center gap-2 cursor-pointer hover:bg-orange-50 dark:hover:bg-zinc-800/70 rounded-xl px-2 py-1 transition-all group w-full text-left"
                  >
                    <FaLocationDot className="text-[#ff4d2d] shrink-0" />
                    <span
                      className="truncate text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-zinc-300"
                      title={selectedLocation?.address || city?.formatted || locationString}
                    >
                      {locationString}
                    </span>
                    <FaChevronDown
                      className={`text-gray-400 dark:text-zinc-500 text-[10px] shrink-0 ml-0.5 transition-transform ${showLocationMenu ? "rotate-180 text-[#ff4d2d]" : "group-hover:text-[#ff4d2d]"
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
                  <IoIosSearch className="text-gray-400 dark:text-zinc-400 text-xl shrink-0" />
                  <input
                    ref={desktopSearchRef}
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Search restaurants, food..."
                    className="w-full bg-transparent outline-none text-sm text-gray-700 dark:text-zinc-100 placeholder:text-gray-400 dark:placeholder:text-zinc-500"
                  />
                  {hasVoiceSupport && (
                    <button
                      onClick={toggleListening}
                      aria-label={
                        isListening ? "Stop listening" : "Start voice search"
                      }
                      className={`p-1.5 rounded-full transition-all duration-300 ${isListening
                        ? "bg-[#ff4d2d]/10 text-[#ff4d2d]"
                        : "text-gray-400 dark:text-zinc-400 hover:text-[#ff4d2d] hover:bg-gray-50 dark:hover:bg-zinc-800"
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

          <div className="flex items-center gap-3 md:gap-4">
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => dispatch(toggleTheme())}
              aria-label="Toggle dark mode"
              title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
              className="w-11 h-11 rounded-full flex items-center justify-center bg-gray-100 dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 text-gray-700 dark:text-amber-400 hover:bg-orange-50 dark:hover:bg-zinc-800 transition-all cursor-pointer shadow-sm"
            >
              {theme === "dark" ? (
                <FiSun className="text-xl text-amber-400" />
              ) : (
                <FiMoon className="text-xl text-zinc-700" />
              )}
            </motion.button>

            {userData?.role === "user" && (
              <motion.button
                ref={searchToggleRef}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setShowSearch(!showSearch)}
                className="lg:hidden w-11 h-11 rounded-full flex items-center justify-center bg-gray-100 dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 hover:bg-[#ff4d2d]/10 transition-all"
              >
                {showSearch ? (
                  <FaXmark className="text-xl text-[#ff4d2d]" />
                ) : (
                  <IoIosSearch className="text-2xl text-gray-700 dark:text-zinc-200" />
                )}
              </motion.button>
            )}

            {userData?.role === "owner" && (
              <>
                {myShopData && (
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className="flex items-center gap-2 px-4 h-11 bg-[#ff4d2d]/10 dark:bg-[#ff4d2d]/15 border border-gray-200 dark:border-zinc-800 hover:border-[#ff4d2d] rounded-3xl text-xs font-bold tracking-wider text-[#ff4d2d] shadow-sm transition-all duration-200 cursor-pointer"
                    onClick={() => navigate("/add-item")}
                  >
                    <span className="font-semibold text-sm">Add Food</span>
                    <FaPlus size={12} className="stroke-[2]" />
                  </motion.button>
                )}

                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="relative hidden lg:flex items-center gap-2 h-11 px-5 rounded-3xl border border-gray-200 dark:border-zinc-800 bg-[#ff4d2d]/10 dark:bg-[#ff4d2d]/15 hover:border-[#ff4d2d] text-[#ff4d2d] transition-all duration-300 font-semibold text-sm cursor-pointer"
                  onClick={() => navigate("/my-order")}
                >
                  <TbReceipt2 size={20} className="shrink-0" />
                  <span>My Orders</span>
                  {ownerPendingOrders.length > 0 && (
                    <span className="absolute -top-1 -right-1 bg-[#ff4d2d] text-white text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center shadow-lg">
                      {ownerPendingOrders.length}
                    </span>
                  )}
                </motion.button>

                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="relative hidden lg:flex items-center gap-2 h-11 px-5 rounded-3xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 transition-all duration-300 font-bold text-sm cursor-pointer shadow-sm"
                  onClick={() => navigate("/shop-earnings")}
                >
                  <FiDollarSign size={18} className="shrink-0" />
                  <span>Earnings</span>
                </motion.button>
              </>
            )}

            {userData?.role === "user" && (
              <>
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="relative hidden lg:flex items-center gap-2 h-11 px-5 rounded-3xl border border-gray-200 dark:border-zinc-800 bg-[#ff4d2d]/10 dark:bg-[#ff4d2d]/15 hover:border-[#ff4d2d] text-[#ff4d2d] transition-all duration-300 font-semibold text-sm cursor-pointer"
                  onClick={() => navigate("/my-order")}
                >
                  <TbReceipt2 size={20} className="shrink-0" />
                  <span>My Orders</span>
                  {activeOrders.length > 0 && (
                    <span className="absolute -top-1 -right-1 bg-[#ff4d2d] text-white text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center shadow-lg">
                      {activeOrders.length}
                    </span>
                  )}
                </motion.button>
              </>
            )}

            {userData?.role === "deliveryBoy" && (
              <>
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="relative hidden lg:flex items-center gap-2 h-11 px-5 rounded-3xl border border-gray-200 dark:border-zinc-800 bg-[#ff4d2d]/10 dark:bg-[#ff4d2d]/15 hover:border-[#ff4d2d] text-[#ff4d2d] transition-all duration-300 font-semibold text-sm cursor-pointer"
                  onClick={() => navigate("/")}
                >
                  <MdOutlineDeliveryDining size={22} className="shrink-0" />
                  <span>Deliveries</span>
                  {activeDeliveries.length > 0 && (
                    <span className="absolute -top-1 -right-1 bg-[#ff4d2d] text-white text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center shadow-lg">
                      {activeDeliveries.length}
                    </span>
                  )}
                </motion.button>

                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="relative hidden lg:flex items-center gap-2 h-11 px-5 rounded-3xl border border-emerald-200 dark:border-emerald-800/40 bg-emerald-50 dark:bg-emerald-950/40 hover:border-emerald-500 text-emerald-600 dark:text-emerald-400 transition-all duration-300 font-semibold text-sm cursor-pointer"
                  onClick={() => navigate("/delivery-earnings")}
                >
                  <MdOutlineAccountBalanceWallet size={20} className="shrink-0" />
                  <span>Earnings</span>
                </motion.button>

                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className={`relative hidden lg:flex items-center gap-2 h-11 px-4 rounded-3xl border transition-all duration-300 font-semibold text-xs cursor-pointer ${
                    userData?.deliveryOnboardingStatus === "verified"
                      ? "border-emerald-200 dark:border-emerald-800/40 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300"
                      : "border-amber-200 dark:border-amber-800/40 bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300"
                  }`}
                  onClick={() => navigate("/partner-registration")}
                >
                  <FiShield size={16} className="shrink-0" />
                  <span>
                    {userData?.deliveryOnboardingStatus === "verified"
                      ? "KYC Verified"
                      : userData?.deliveryOnboardingStatus === "under_review"
                        ? "Under Review"
                        : "Complete KYC"}
                  </span>
                </motion.button>
              </>
            )}

            {userData?.role === "admin" && (
              <>
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="relative hidden lg:flex items-center gap-2 h-11 px-4 rounded-3xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-[#ff4d2d] transition-all duration-300 font-bold text-sm cursor-pointer shadow-sm"
                  onClick={() => navigate("/vingo-owner")}
                >
                  <FaCrown size={16} className="shrink-0 text-amber-500" />
                  <span>Vingo Owner</span>
                </motion.button>

                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="relative hidden lg:flex items-center gap-2 h-11 px-4 rounded-3xl border border-emerald-200 dark:border-emerald-800/40 bg-emerald-50 dark:bg-emerald-950/40 hover:border-emerald-500 text-emerald-600 dark:text-emerald-400 transition-all duration-300 font-bold text-sm cursor-pointer shadow-sm"
                  onClick={() => navigate("/vingo-earnings")}
                >
                  <MdOutlineAccountBalanceWallet size={18} className="shrink-0" />
                  <span>Treasury</span>
                </motion.button>
              </>
            )}

            <div className="relative" ref={dropdownRef}>
              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => setShowInfo(!showInfo)}
                className="relative w-12 h-12 rounded-full bg-gradient-to-br from-gray-100 to-gray-200 dark:from-zinc-800 dark:to-zinc-700 overflow-hidden border-2 border-transparent hover:border-[#ff4d2d]/30 transition-all duration-300 shadow-sm flex items-center justify-center cursor-pointer"
              >
                {!userData?.profilePic ? (
                  <span className="font-bold text-gray-700 dark:text-zinc-200 text-sm">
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
              </motion.button>

              <AnimatePresence>
                {showInfo && (
                  <motion.div
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 15 }}
                    transition={{ duration: 0.2 }}
                    className="absolute right-0 top-16 w-64 bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-3xl shadow-2xl overflow-hidden z-50"
                  >
                    <div>
                      <div className="px-5 py-5 bg-gradient-to-r from-orange-50 to-red-50 dark:from-zinc-800/80 dark:to-zinc-900 border-b border-gray-100 dark:border-zinc-800 flex justify-between items-center gap-3">
                        <div className="truncate flex-1">
                          <p className="text-xs text-gray-500 dark:text-zinc-400 font-medium">
                            Signed in as
                          </p>
                          <h3
                            className="text-sm font-bold text-gray-800 dark:text-zinc-100 mt-0.5 truncate uppercase"
                            title={userData?.fullName || "Guest User"}
                          >
                            {userData?.fullName || "Guest User"}
                          </h3>
                          {userData?.role && (
                            <div className="flex items-center gap-1.5 flex-wrap mt-1">
                              <span className="inline-block px-2 py-0.5 bg-orange-100 dark:bg-orange-950/60 text-[#ff4d2d] text-[10px] font-bold uppercase tracking-wider rounded-md">
                                {userData.role}
                              </span>
                              {userData.role === "deliveryBoy" && (
                                <span
                                  className={`inline-block px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-md ${
                                    userData.deliveryOnboardingStatus ===
                                    "verified"
                                      ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                                      : "bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300"
                                  }`}
                                >
                                  {userData.deliveryOnboardingStatus ===
                                  "verified"
                                    ? "Verified"
                                    : userData.deliveryOnboardingStatus ===
                                        "under_review"
                                      ? "Under Review"
                                      : "KYC Pending"}
                                </span>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="w-12 h-12 rounded-full overflow-hidden border border-gray-200 dark:border-zinc-700 bg-gray-100 dark:bg-zinc-800 flex items-center justify-center shrink-0 shadow-sm">
                          {userData?.profilePic ? (
                            <img
                              src={userData.profilePic}
                              alt={userData?.fullName || "User profile"}
                              className="w-full h-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <FaUserCircle className="text-gray-400 text-3xl" />
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="p-2">
                      <motion.button
                        whileHover="hover"
                        style={{ backgroundColor: "transparent" }}
                        className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all text-sm font-bold text-[#ff4d2d] dark:text-rose-400 cursor-pointer hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        onClick={() => {
                          setShowInfo(false);
                          navigate("/vingo-owner");
                        }}
                      >
                        <motion.div
                          variants={{ hover: { scale: 1.15 } }}
                          transition={{
                            type: "spring",
                            stiffness: 300,
                            damping: 15,
                          }}
                          className="flex items-center justify-center text-lg text-amber-500"
                        >
                          <FaCrown />
                        </motion.div>
                        <span>Vingo Platform Owner</span>
                      </motion.button>

                      <motion.button
                        whileHover="hover"
                        style={{ backgroundColor: "transparent" }}
                        className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all text-sm font-bold text-emerald-600 dark:text-emerald-400 cursor-pointer hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                        onClick={() => {
                          setShowInfo(false);
                          navigate("/vingo-earnings");
                        }}
                      >
                        <motion.div
                          variants={{ hover: { scale: 1.15 } }}
                          transition={{
                            type: "spring",
                            stiffness: 300,
                            damping: 15,
                          }}
                          className="flex items-center justify-center text-lg text-emerald-500"
                        >
                          <MdOutlineAccountBalanceWallet />
                        </motion.div>
                        <span>Vingo Platform Treasury</span>
                      </motion.button>

                      <motion.button
                        whileHover="hover"
                        style={{ backgroundColor: "transparent" }}
                        className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all text-sm font-medium text-gray-700 dark:text-zinc-200 cursor-pointer hover:bg-gray-50 dark:hover:bg-zinc-800"
                      >
                        <motion.div
                          variants={{ hover: { rotate: 45 } }}
                          transition={{
                            type: "spring",
                            stiffness: 200,
                            damping: 15,
                          }}
                          className="flex items-center justify-center text-lg text-gray-500 dark:text-zinc-400"
                        >
                          <FaGear />
                        </motion.div>
                        <span>Account Settings</span>
                      </motion.button>

                      {userData?.role === "user" && (
                        <>
                          <motion.button
                            whileHover="hover"
                            style={{ backgroundColor: "transparent" }}
                            className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all text-sm font-semibold text-amber-600 dark:text-amber-400 cursor-pointer hover:bg-amber-50 dark:hover:bg-amber-950/30"
                            onClick={() => {
                              setShowInfo(false);
                              navigate("/offers");
                            }}
                          >
                            <motion.div
                              variants={{ hover: { y: -2 } }}
                              transition={{
                                type: "spring",
                                stiffness: 300,
                                damping: 15,
                              }}
                              className="flex items-center justify-center text-lg text-amber-500"
                            >
                              <FiTag />
                            </motion.div>
                            <span>Offers & Coupons</span>
                          </motion.button>

                          <motion.button
                            whileHover="hover"
                            style={{ backgroundColor: "transparent" }}
                            className="w-full flex lg:hidden items-center gap-3 px-4 py-3 rounded-2xl transition-all text-sm font-medium text-gray-700 dark:text-zinc-200 cursor-pointer hover:bg-gray-50 dark:hover:bg-zinc-800"
                            onClick={() => {
                              setShowInfo(false);
                              navigate("/my-order");
                            }}
                          >
                            <motion.div
                              variants={{ hover: { y: -2 } }}
                              transition={{
                                type: "spring",
                                stiffness: 300,
                                damping: 15,
                              }}
                              className="flex items-center justify-center text-lg text-gray-500 dark:text-zinc-400"
                            >
                              <TbReceipt2 />
                            </motion.div>
                            <span>My Orders</span>
                          </motion.button>
                        </>
                      )}

                      {userData?.role === "owner" && (
                        <>
                          <motion.button
                            whileHover="hover"
                            style={{ backgroundColor: "transparent" }}
                            className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all text-sm font-bold text-emerald-600 dark:text-emerald-400 cursor-pointer hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                            onClick={() => {
                              setShowInfo(false);
                              navigate("/shop-earnings");
                            }}
                          >
                            <motion.div
                              variants={{ hover: { scale: 1.15 } }}
                              transition={{
                                type: "spring",
                                stiffness: 300,
                                damping: 15,
                              }}
                              className="flex items-center justify-center text-lg text-emerald-500"
                            >
                              <FiDollarSign />
                            </motion.div>
                            <span>Restaurant Earnings</span>
                          </motion.button>

                          <motion.button
                            whileHover="hover"
                            style={{ backgroundColor: "transparent" }}
                            className="lg:hidden w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all text-sm font-medium text-gray-700 dark:text-zinc-200 cursor-pointer hover:bg-gray-50 dark:hover:bg-zinc-800"
                            onClick={() => navigate("/my-order")}
                          >
                            <motion.div
                              variants={{ hover: { y: -2 } }}
                              transition={{
                                type: "spring",
                                stiffness: 300,
                                damping: 15,
                              }}
                              className="flex items-center justify-center text-lg text-gray-500 dark:text-zinc-400"
                            >
                              <TbReceipt2 />
                            </motion.div>
                            <span>My Orders</span>
                          </motion.button>
                        </>
                      )}

                      {userData?.role === "deliveryBoy" && (
                        <>
                          <motion.button
                            whileHover="hover"
                            style={{ backgroundColor: "transparent" }}
                            className="lg:hidden w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all text-sm font-medium text-gray-700 dark:text-zinc-200 cursor-pointer hover:bg-gray-50 dark:hover:bg-zinc-800"
                            onClick={() => navigate("/")}
                          >
                            <motion.div
                              variants={{ hover: { y: -2 } }}
                              transition={{
                                type: "spring",
                                stiffness: 300,
                                damping: 15,
                              }}
                              className="flex items-center justify-center text-lg text-gray-500 dark:text-zinc-400"
                            >
                              <MdOutlineDeliveryDining />
                            </motion.div>
                            <span>Deliveries</span>
                          </motion.button>

                          <motion.button
                            whileHover="hover"
                            style={{ backgroundColor: "transparent" }}
                            className="lg:hidden w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all text-sm font-medium text-gray-700 dark:text-zinc-200 cursor-pointer hover:bg-gray-50 dark:hover:bg-zinc-800"
                            onClick={() => navigate("/delivery-earnings")}
                          >
                            <motion.div
                              variants={{ hover: { y: -2 } }}
                              transition={{
                                type: "spring",
                                stiffness: 300,
                                damping: 15,
                              }}
                              className="flex items-center justify-center text-lg text-emerald-500"
                            >
                              <MdOutlineAccountBalanceWallet />
                            </motion.div>
                            <span>Earnings</span>
                          </motion.button>

                          <motion.button
                            whileHover="hover"
                            style={{ backgroundColor: "transparent" }}
                            className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl transition-all text-sm font-medium text-gray-700 dark:text-zinc-200 cursor-pointer hover:bg-gray-50 dark:hover:bg-zinc-800"
                            onClick={() => navigate("/partner-registration")}
                          >
                            <div className="flex items-center gap-3">
                              <div className="flex items-center justify-center text-lg text-[#ff4d2d]">
                                <FiShield />
                              </div>
                              <span>Rider Profile & KYC</span>
                            </div>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                userData.deliveryOnboardingStatus === "verified"
                                  ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600"
                                  : "bg-amber-50 dark:bg-amber-950/40 text-amber-600"
                              }`}
                            >
                              {userData.deliveryOnboardingStatus === "verified"
                                ? "Verified"
                                : userData.deliveryOnboardingStatus ===
                                    "under_review"
                                  ? "Review"
                                  : "Setup"}
                            </span>
                          </motion.button>
                        </>
                      )}

                      <motion.button
                        whileHover="hover"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl hover:bg-red-50 dark:hover:bg-red-950/30 transition-all text-sm font-semibold text-red-500 cursor-pointer"
                      >
                        <motion.div
                          variants={{ hover: { x: 4 } }}
                          transition={{
                            type: "spring",
                            stiffness: 300,
                            damping: 20,
                          }}
                          className="flex items-center justify-center text-lg"
                        >
                          <MdLogout />
                        </motion.div>
                        Logout
                      </motion.button>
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
            className="lg:hidden w-full px-3.5 pt-1 pb-2.5 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-xl border-b border-gray-200/80 dark:border-zinc-800/80 shadow-md"
          >
            <div className="relative flex items-center h-11 rounded-xl bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 px-2.5 focus-within:border-[#ff4d2d] focus-within:bg-white dark:focus-within:bg-zinc-850 transition-all duration-200">
              <div className="relative border-r border-gray-200 dark:border-zinc-700 pr-2 mr-2 max-w-[42%] shrink-0">
                <button
                  ref={mobileLocationBtnRef}
                  type="button"
                  onClick={() => setShowLocationMenu((prev) => !prev)}
                  className="flex items-center gap-1.5 cursor-pointer hover:bg-orange-50 dark:hover:bg-zinc-700/60 rounded-lg px-1.5 py-1 transition-all group w-full text-left"
                >
                  <FaLocationDot className="text-[#ff4d2d] shrink-0 text-xs" />
                  <span
                    className="truncate text-[11px] sm:text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-zinc-300"
                    title={selectedLocation?.address || city?.formatted || locationString}
                  >
                    {locationString}
                  </span>
                  <FaChevronDown
                    className={`text-gray-400 dark:text-zinc-500 text-[9px] shrink-0 ml-0.5 transition-transform ${showLocationMenu ? "rotate-180 text-[#ff4d2d]" : "group-hover:text-[#ff4d2d]"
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
                <IoIosSearch className="text-gray-400 dark:text-zinc-400 text-lg shrink-0" />
                <input
                  ref={mobileSearchRef}
                  type="text"
                  value={search}
                  onKeyDown={handleKeyDown}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search food, restaurants..."
                  className="w-full h-full bg-transparent outline-none text-xs sm:text-sm text-gray-700 dark:text-zinc-100 placeholder:text-gray-400 dark:placeholder:text-zinc-500 font-medium"
                />

                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    className="p-1 rounded-full text-gray-400 hover:text-gray-600 dark:hover:text-zinc-300 mr-0.5 shrink-0 cursor-pointer"
                  >
                    <FaXmark className="text-xs" />
                  </button>
                )}

                {hasVoiceSupport && (
                  <button
                    type="button"
                    onClick={toggleListening}
                    aria-label={
                      isListening ? "Stop listening" : "Start voice search"
                    }
                    className={`p-1.5 rounded-full transition-all duration-300 shrink-0 ${isListening
                      ? "bg-[#ff4d2d]/10 text-[#ff4d2d]"
                      : "text-gray-400 dark:text-zinc-400 hover:text-[#ff4d2d] hover:bg-gray-100 dark:hover:bg-zinc-700"
                      }`}
                  >
                    <FiMic
                      className={`text-base ${isListening ? "animate-pulse scale-110" : ""}`}
                    />
                  </button>
                )}
              </div>

              {searchResultsDropdown}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};

export default Nav;
