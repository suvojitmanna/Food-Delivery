import { useEffect, useState, useRef, useCallback, useMemo } from "react";
import { FaCrown } from "react-icons/fa6";
import { IoArrowBackOutline } from "react-icons/io5";
import { HiOutlineLocationMarker } from "react-icons/hi";
import { MdOutlineImage } from "react-icons/md";
import {
  FiSearch,
  FiX,
  FiNavigation,
  FiMapPin,
  FiCrosshair,
  FiClock,
  FiShield,
} from "react-icons/fi";
import { AnimatePresence, motion } from "framer-motion";
import { GrUpdate } from "react-icons/gr";
import { MapContainer, Marker, TileLayer, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { glassToast } from "../../config";

const GEOAPIFY_API_KEY = import.meta.env.VITE_GEO_API_KEY;
const customIcon = L.divIcon({
  className: "",
  html: `
    <div style="position:relative; display:flex; flex-direction:column; align-items:center;">
      <div style="
        width:26px;
        height:26px;
        background:#ff4d2d;
        border-radius:999px;
        border:3px solid white;
        box-shadow:0 6px 16px rgba(0,0,0,.35);
        display:flex;
        align-items:center;
        justify-content:center;
      ">
        <div style="width:8px;height:8px;background:white;border-radius:999px;"></div>
      </div>
      <div style="
        width:10px;
        height:10px;
        background:#ff4d2d;
        margin-top:-6px;
        transform:rotate(45deg);
        border-radius:0 0 2px 0;
      "></div>
    </div>
  `,
  iconSize: [26, 34],
  iconAnchor: [13, 34],
});

function MapUpdater({ lat, lon }) {
  const map = useMap();

  useEffect(() => {
    if (!isNaN(lat) && !isNaN(lon)) {
      setTimeout(() => {
        map.invalidateSize();
        map.setView([lat, lon], 16);
      }, 100);
    }
  }, [lat, lon, map]);

  return null;
}

const ShopDetailsFormStep = ({
  isNewMode,
  registrationType,
  activeTypeTitle,
  onChangeType,
  fssaiNumber,
  setFssaiNumber,
  gstNumber,
  setGstNumber,
  position,
  setPosition,
  lat,
  lon,
  name,
  setName,
  outletName,
  setOutletName,
  frontendImage,
  setFrontendImage,
  setBackendImage,
  citys,
  setCitys,
  state,
  setState,
  address,
  setAdress,
  openTime,
  setOpenTime,
  closeTime,
  setCloseTime,
  scheduleForLater,
  setScheduleForLater,
  description,
  setDescription,
  availableShops = [],
  selectedFranchiseShopId,
  setSelectedFranchiseShopId,
  isLoading,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showShopSuggestions, setShowShopSuggestions] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [isDetecting, setIsDetecting] = useState(false);
  const [addressLoading, setAddressLoading] = useState(false);
  const [buildingName, setBuildingName] = useState("");
  const [areaName, setAreaName] = useState("");

  const debounceRef = useRef(null);
  const searchWrapRef = useRef(null);
  const franchiseSearchWrapRef = useRef(null);
  const markerRef = useRef(null);

  const isFranchiseMode = isNewMode && registrationType === "franchise";

  const filteredAvailableShops = useMemo(() => {
    const list = Array.isArray(availableShops) ? availableShops : [];
    const query = (name || "").trim().toLowerCase();
    if (query.length < 2) return [];
    return list.filter((shopItem) => {
      const shopName = (shopItem.name || "").toLowerCase();
      const branch = (shopItem.outletName || "").toLowerCase();
      const shopCity = (shopItem.city || "").toLowerCase();
      return (
        shopName.includes(query) ||
        branch.includes(query) ||
        shopCity.includes(query)
      );
    });
  }, [availableShops, name]);

  const fetchAddressFromCoords = useCallback(
    async (latitude, longitude) => {
      setAddressLoading(true);
      try {
        if (GEOAPIFY_API_KEY) {
          try {
            const response = await fetch(
              `https://api.geoapify.com/v1/geocode/reverse?lat=${latitude}&lon=${longitude}&apiKey=${GEOAPIFY_API_KEY}`
            );
            if (response.ok) {
              const data = await response.json();
              if (data.features?.length > 0) {
                const place = data.features[0].properties || {};
                setAdress(place.formatted || "");
                setCitys(place.city || place.suburb || "");
                setState(place.state || "");
                setBuildingName(place.name || "");
                setAreaName(place.suburb || place.city || place.state || "");
                return;
              }
            }
          } catch (geoErr) {
            console.debug("Geoapify reverse lookup error, trying OSM fallback:", geoErr);
          }
        }

        const osmRes = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&addressdetails=1`
        );
        if (osmRes.ok) {
          const osmData = await osmRes.json();
          const addr = osmData.address || {};
          const area =
            addr.suburb ||
            addr.city ||
            addr.town ||
            addr.village ||
            addr.county ||
            addr.state ||
            "";
          setAdress(osmData.display_name || addr.road || "");
          setCitys(addr.city || addr.town || addr.village || addr.suburb || "");
          setState(addr.state || "");
          setBuildingName(addr.building || addr.amenity || addr.road || "");
          setAreaName(area);
        }
      } catch (error) {
        console.error("Geocoding reverse lookup error:", error);
      } finally {
        setAddressLoading(false);
      }
    },
    [setAdress, setCitys, setState]
  );

  const handleDetectLocation = async () => {
    try {
      setIsDetecting(true);

      if (!navigator.geolocation) {
        glassToast("Geolocation is not supported.", "error");
        setIsDetecting(false);
        return;
      }

      navigator.geolocation.getCurrentPosition(
        async (positionData) => {
          const latCoord = positionData.coords.latitude;
          const lonCoord = positionData.coords.longitude;

          setPosition([latCoord, lonCoord]);
          await fetchAddressFromCoords(latCoord, lonCoord);
          setShowSuggestions(false);
          setIsDetecting(false);

          glassToast("Current location detected.", "success");
        },
        (error) => {
          console.error("Geolocation Error:", error);
          setIsDetecting(false);
          glassToast("Failed to detect location.", "error");
        },
        {
          enableHighAccuracy: false,
          timeout: 30000,
          maximumAge: 60000,
        }
      );
    } catch (err) {
      console.error(err);
      setIsDetecting(false);
      glassToast("Failed to detect location.", "error");
    }
  };

  const eventHandlers = useMemo(
    () => ({
      dragend(e) {
        const marker = e?.target || markerRef.current;
        if (!marker) return;
        const latlng = marker.getLatLng();
        setPosition([latlng.lat, latlng.lng]);
        fetchAddressFromCoords(latlng.lat, latlng.lng);
      },
    }),
    [fetchAddressFromCoords, setPosition]
  );

  const fetchSuggestions = (query) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const trimmed = (query || "").trim();
    if (trimmed.length < 3) {
      setSuggestions([]);
      return;
    }

    debounceRef.current = setTimeout(async () => {
      setSearchLoading(true);
      try {
        if (GEOAPIFY_API_KEY) {
          try {
            const response = await fetch(
              `https://api.geoapify.com/v1/geocode/autocomplete?text=${encodeURIComponent(
                trimmed
              )}&limit=6&apiKey=${GEOAPIFY_API_KEY}`
            );
            if (response.ok) {
              const data = await response.json();
              if (data.features?.length) {
                setSuggestions(data.features);
                return;
              }
            }
          } catch (geoErr) {
            console.debug("Geoapify autocomplete error, trying OSM fallback:", geoErr);
          }
        }

        const osmRes = await fetch(
          `https://nominatim.openstreetmap.org/search?format=geojson&q=${encodeURIComponent(
            trimmed
          )}&limit=6&addressdetails=1`
        );
        if (osmRes.ok) {
          const osmData = await osmRes.json();
          setSuggestions(osmData.features || []);
        } else {
          setSuggestions([]);
        }
      } catch (err) {
        console.error(err);
        setSuggestions([]);
      } finally {
        setSearchLoading(false);
      }
    }, 300);
  };

  const handleSearchInputChange = (e) => {
    const value = e.target.value;
    setSearchQuery(value);
    setShowSuggestions(true);
    fetchSuggestions(value);
  };

  const handleClearSearch = () => {
    setSearchQuery("");
    setSuggestions([]);
    setShowSuggestions(false);
  };

  const applyPlace = (place) => {
    const props = place.properties || {};
    const coords = place.geometry?.coordinates;
    const newLat = Number(props.lat ?? (coords ? coords[1] : null));
    const newLon = Number(props.lon ?? (coords ? coords[0] : null));

    if (Number.isFinite(newLat) && Number.isFinite(newLon)) {
      setPosition([newLat, newLon]);
    }

    const formatted = props.formatted || props.display_name || "";
    setAdress(formatted);
    setCitys(props.city || props.town || props.village || props.suburb || "");
    setState(props.state || "");
    setBuildingName(props.name || props.address_line1 || "");
    setAreaName(props.suburb || props.city || props.county || props.state || "");

    setSearchQuery(formatted);
    setSuggestions([]);
    setShowSuggestions(false);
  };

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
      if (
        franchiseSearchWrapRef.current &&
        !franchiseSearchWrapRef.current.contains(e.target)
      ) {
        setShowShopSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelectAvailableShop = (shopItem) => {
    setName(shopItem.name || "");
    setSelectedFranchiseShopId?.(shopItem._id || "");
    setBackendImage(null);
    setFrontendImage(shopItem.image || null);
    setDescription((prev) => prev || shopItem.description || "");
    setShowShopSuggestions(false);
  };

  const handleClearFranchiseShop = () => {
    setName("");
    setSelectedFranchiseShopId?.("");
    setBackendImage(null);
    setFrontendImage(null);
    setShowShopSuggestions(false);
  };

  const handleImage = (e) => {
    const file = e.target.files[0];
    if (file) {
      setBackendImage(file);
      setFrontendImage(URL.createObjectURL(file));
    }
  };

  return (
    <div className="space-y-6">
      {isNewMode && (
        <div className="bg-orange-50/70 dark:bg-zinc-800/60 border border-orange-200/70 dark:border-zinc-700 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-bold text-slate-600 dark:text-zinc-400">
              Partnership Type:
            </span>
            <span className="font-extrabold text-[#ff4d2d]">{activeTypeTitle}</span>
          </div>
          <button
            type="button"
            onClick={onChangeType}
            className="text-xs font-bold text-[#ff4d2d] hover:underline flex items-center gap-1 cursor-pointer"
          >
            <IoArrowBackOutline size={14} />
            Change Type
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 flex items-center gap-1">
            <FiShield className="text-emerald-500" />
            FSSAI Food License Number (Mandatory)
          </label>
          <input
            type="text"
            placeholder="e.g. 10019011002345 (14 digits)"
            value={fssaiNumber}
            onChange={(e) => setFssaiNumber(e.target.value)}
            className="w-full h-11 px-4 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-xs font-medium text-slate-800 dark:text-zinc-100 outline-none focus:border-[#ff4d2d]"
          />
        </div>
        <div>
          <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 block">
            GST Number (Optional)
          </label>
          <input
            type="text"
            placeholder="e.g. 19AAAAA0000A1Z5"
            value={gstNumber}
            onChange={(e) => setGstNumber(e.target.value)}
            className="w-full h-11 px-4 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-xs font-medium text-slate-800 dark:text-zinc-100 outline-none focus:border-[#ff4d2d]"
          />
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              Restaurant Outlet Location
            </h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Pin accurate location for delivery coverage and customer routing
            </p>
          </div>

          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={handleDetectLocation}
            disabled={isDetecting}
            className="flex items-center gap-2 px-4 py-2 bg-orange-50 dark:bg-zinc-800 border border-orange-200 dark:border-zinc-700 text-[#ff4d2d] rounded-xl text-xs font-bold hover:bg-orange-100 dark:hover:bg-zinc-700 transition-all cursor-pointer disabled:opacity-50"
          >
            <FiCrosshair className={`text-sm ${isDetecting ? "animate-spin" : ""}`} />
            <span>{isDetecting ? "Detecting GPS..." : "Detect Current Location"}</span>
          </motion.button>
        </div>

        <div ref={searchWrapRef} className="relative z-20">
          <div className="relative">
            <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-base" />
            <input
              type="text"
              placeholder="Search city, area, landmark, market..."
              value={searchQuery}
              onChange={handleSearchInputChange}
              onFocus={() => {
                if (suggestions.length > 0) setShowSuggestions(true);
              }}
              className="w-full h-11 pl-11 pr-10 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-800 dark:text-zinc-100 text-sm focus:bg-white dark:focus:bg-zinc-800 focus:border-[#ff4d2d] outline-none transition-all placeholder:text-slate-400"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={handleClearSearch}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                <FiX size={16} />
              </button>
            )}
          </div>

          <AnimatePresence>
            {showSuggestions && suggestions.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="absolute left-0 right-0 top-full mt-1.5 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-2xl shadow-xl overflow-hidden z-30 max-h-60 overflow-y-auto"
              >
                {searchLoading && (
                  <div className="p-3 text-center text-xs text-slate-400">
                    Searching locations...
                  </div>
                )}
                {suggestions.map((item, idx) => (
                  <div
                    key={idx}
                    onClick={() => applyPlace(item)}
                    className="px-4 py-3 hover:bg-orange-50 dark:hover:bg-zinc-700/60 cursor-pointer border-b border-slate-100 dark:border-zinc-700/60 last:border-0 flex items-start gap-3 transition-colors"
                  >
                    <FiMapPin className="text-[#ff4d2d] shrink-0 mt-0.5 text-sm" />
                    <div>
                      <p className="text-xs font-bold text-slate-800 dark:text-zinc-100">
                        {item.properties?.formatted?.split(",")[0] ||
                          item.properties?.name ||
                          "Location"}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400 line-clamp-1">
                        {item.properties?.formatted || item.properties?.display_name}
                      </p>
                    </div>
                  </div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="w-full h-56 rounded-2xl overflow-hidden border border-slate-200 dark:border-zinc-700 shadow-inner relative z-10">
          <MapContainer
            center={position}
            zoom={16}
            scrollWheelZoom={true}
            className="w-full h-full"
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <MapUpdater lat={lat} lon={lon} />
            <Marker
              position={position}
              draggable={true}
              eventHandlers={eventHandlers}
              ref={markerRef}
              icon={customIcon}
            />
          </MapContainer>
          <div className="absolute bottom-2 left-2 z-[1000] bg-white/90 dark:bg-zinc-800/90 backdrop-blur-sm px-2.5 py-1 rounded-lg shadow-sm text-[10px] text-slate-600 dark:text-zinc-300 font-medium pointer-events-none flex items-center gap-1 border border-slate-200/50 dark:border-zinc-700">
            <FiNavigation className="text-[#ff4d2d]" /> Drag pin to change exact outlet spot
          </div>
        </div>

        <div className="bg-orange-50/60 dark:bg-zinc-800/50 rounded-xl p-3 border border-orange-100 dark:border-zinc-700/70 flex items-center justify-between text-xs text-slate-600 dark:text-zinc-300">
          <div className="flex items-center gap-2">
            <FiMapPin className="text-[#ff4d2d] shrink-0" />
            <span className="font-semibold text-slate-800 dark:text-zinc-200">
              {buildingName || areaName || citys
                ? `${buildingName ? buildingName + ", " : ""}${
                    areaName ? areaName + ", " : ""
                  }${citys}`
                : "Coordinates selected"}
            </span>
          </div>
          {addressLoading && (
            <span className="text-[10px] font-bold text-[#ff4d2d] animate-pulse">
              Locating...
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-0 gap-4">
        <div ref={franchiseSearchWrapRef} className="relative z-20">
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400">
              Restaurant Brand Name *
            </label>
            {isFranchiseMode && (
              <span
                className={`text-[10px] font-black uppercase px-2 py-1 rounded-xl flex items-center gap-1 ${
                  selectedFranchiseShopId
                    ? "text-emerald-700 bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300"
                    : "text-amber-700 bg-amber-100 dark:bg-amber-950/60"
                }`}
              >
                <FaCrown size={10} />
                {selectedFranchiseShopId ? "Matched Shop" : "Select Partnership Shop"}
              </span>
            )}
            {isNewMode && registrationType === "existing-brand" && (
              <span className="text-[10px] font-black uppercase text-[#ff4d2d] bg-orange-100 dark:bg-orange-950/60 px-2 py-0.5 rounded-md">
                Shared Brand
              </span>
            )}
          </div>
          <div className="relative">
            {isFranchiseMode && (
              <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-base pointer-events-none" />
            )}
            <input
              type="text"
              placeholder={
                isFranchiseMode
                  ? "Search Partnership Shop Name"
                  : "Enter restaurant or brand name"
              }
              value={name}
              onChange={(e) => {
                const nextValue = e.target.value;
                setName(nextValue);
                if (isFranchiseMode) {
                  if (selectedFranchiseShopId) {
                    setSelectedFranchiseShopId?.("");
                  }
                  setShowShopSuggestions(nextValue.trim().length >= 2);
                }
              }}
              onFocus={() => {
                if (
                  isFranchiseMode &&
                  !selectedFranchiseShopId &&
                  name.trim().length >= 2
                ) {
                  setShowShopSuggestions(true);
                }
              }}
              required
              readOnly={isNewMode && registrationType === "existing-brand"}
              className={`w-full h-12 ${
                isFranchiseMode ? "pl-10 pr-10" : "px-4"
              } rounded-xl border border-slate-200 dark:border-zinc-700 ${
                isNewMode && registrationType === "existing-brand"
                  ? "bg-slate-100 dark:bg-zinc-800/60 text-slate-600 dark:text-zinc-300 font-bold cursor-not-allowed"
                  : "bg-slate-50 dark:bg-zinc-800 text-slate-800 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-800 focus:border-[#ff4d2d]"
              } outline-none transition-all text-sm font-medium`}
            />
            {isFranchiseMode && (name || selectedFranchiseShopId) && (
              <button
                type="button"
                onClick={handleClearFranchiseShop}
                aria-label="Clear selected shop"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 p-1 cursor-pointer"
              >
                <FiX size={15} />
              </button>
            )}
          </div>

          <AnimatePresence>
            {isFranchiseMode &&
              showShopSuggestions &&
              name.trim().length >= 2 && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="absolute left-0 right-0 top-full mt-1.5 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-2xl shadow-xl overflow-hidden z-30 max-h-64 overflow-y-auto"
              >
                {filteredAvailableShops.length > 0 ? (
                  filteredAvailableShops.map((shopItem) => {
                    const isPicked =
                      selectedFranchiseShopId?.toString() ===
                      shopItem._id?.toString();
                    return (
                      <button
                        key={shopItem._id}
                        type="button"
                        onClick={() => handleSelectAvailableShop(shopItem)}
                        className={`w-full px-3.5 py-2.5 text-left hover:bg-orange-50 dark:hover:bg-zinc-700/60 cursor-pointer border-b border-slate-100 dark:border-zinc-700/60 last:border-0 flex items-center gap-3 transition-colors ${
                          isPicked ? "bg-orange-50/70 dark:bg-zinc-700/40" : ""
                        }`}
                      >
                        {shopItem.image ? (
                          <img
                            src={shopItem.image}
                            alt={shopItem.name}
                            className="w-10 h-10 rounded-xl object-cover shrink-0 border border-slate-200 dark:border-zinc-600"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-xl bg-orange-100 dark:bg-zinc-700 text-[#ff4d2d] font-extrabold text-sm flex items-center justify-center shrink-0">
                            {(shopItem.name || "S").charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-slate-800 dark:text-zinc-100 truncate">
                            {shopItem.name}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                            {[shopItem.outletName, shopItem.city, shopItem.state]
                              .filter(Boolean)
                              .join(" • ") || "Registered Outlet"}
                          </p>
                        </div>
                      </button>
                    );
                  })
                ) : (
                  <div className="px-4 py-3 text-xs text-slate-500 dark:text-zinc-400">
                    {availableShops.length === 0
                      ? "No other brand shops available to select yet. Enter your brand name and upload an image."
                      : `No available shop matching "${name}". You can keep this name or pick another shop.`}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400">
              Branch / Outlet Area Name
            </label>
            <span className="text-[10px] font-bold text-slate-400">
              Area / Landmark
            </span>
          </div>
          <input
            type="text"
            placeholder="e.g. Salt Lake Sector 5, MG Road"
            value={outletName}
            onChange={(e) => setOutletName(e.target.value)}
            className="w-full h-12 px-4 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 focus:bg-white dark:focus:bg-zinc-800 focus:border-[#ff4d2d] outline-none transition-all text-sm font-medium text-slate-800 dark:text-zinc-100"
          />
        </div>
      </div>

      <div>
        <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400 mb-1.5 block">
          Storefront Image
        </label>
        <label className="relative flex flex-col items-center justify-center border-2 border-dashed border-slate-300 dark:border-zinc-700 hover:border-[#ff4d2d] rounded-2xl p-5 cursor-pointer bg-slate-50 dark:bg-zinc-800/40 hover:bg-orange-50/30 dark:hover:bg-zinc-800/70 transition-all overflow-hidden group">
          {frontendImage ? (
            <div className="relative w-full h-44 rounded-xl overflow-hidden">
              <img
                src={frontendImage}
                alt="Shop Preview"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-black/30 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                <span className="text-white text-xs font-bold bg-black/60 px-3 py-1.5 rounded-full">
                  Change Image
                </span>
              </div>
            </div>
          ) : (
            <>
              <div className="w-12 h-12 rounded-2xl bg-orange-50 dark:bg-zinc-700 flex items-center justify-center text-[#ff4d2d] mb-2.5">
                <MdOutlineImage size={24} />
              </div>
              <p className="text-xs sm:text-sm font-bold text-slate-700 dark:text-zinc-300">
                Upload restaurant photo or banner
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                PNG, JPG, or WEBP (Max 5MB)
              </p>
            </>
          )}
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleImage}
          />
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400 mb-1.5 block">
            City / Location *
          </label>
          <div className="relative">
            <HiOutlineLocationMarker className="absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400 text-base" />
            <input
              type="text"
              placeholder="Enter city (e.g. Kolkata, Bangalore)"
              value={citys}
              onChange={(e) => setCitys(e.target.value)}
              required
              className="w-full h-12 pl-10 pr-4 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-800 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-800 focus:border-[#ff4d2d] outline-none transition-all text-sm font-medium"
            />
          </div>
        </div>

        <div>
          <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400 mb-1.5 block">
            State / Region *
          </label>
          <input
            type="text"
            placeholder="Enter state"
            value={state}
            onChange={(e) => setState(e.target.value)}
            required
            className="w-full h-12 px-4 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-800 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-800 focus:border-[#ff4d2d] outline-none transition-all text-sm font-medium"
          />
        </div>
      </div>

      <div>
        <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400 mb-1.5 block">
          Street Address & Outlet Location Details *
        </label>
        <textarea
          rows={2}
          placeholder="Enter complete street address, shop number, road, and landmark..."
          value={address}
          onChange={(e) => setAdress(e.target.value)}
          required
          className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-800 dark:text-zinc-100 resize-none focus:bg-white dark:focus:bg-zinc-800 focus:border-[#ff4d2d] outline-none transition-all font-medium text-sm"
        />
      </div>

      <div className="bg-orange-50/70 dark:bg-zinc-800/50 rounded-2xl p-5 border border-orange-200/70 dark:border-zinc-700 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <FiClock className="text-[#ff4d2d]" />
              Operating Timings & Schedule For Later
            </h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              Define daily opening/closing hours and configure advance pre-orders
            </p>
          </div>
          <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-white dark:bg-zinc-800 text-slate-800 dark:text-zinc-200 border border-orange-200 dark:border-zinc-700 tabular-nums">
            {openTime} to {closeTime}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 block">
              Daily Opening Time
            </label>
            <input
              type="time"
              value={openTime}
              onChange={(e) => setOpenTime(e.target.value)}
              required
              className="w-full h-11 px-4 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-800 dark:text-zinc-100 font-bold text-sm focus:border-[#ff4d2d] outline-none"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 block">
              Daily Closing Time
            </label>
            <input
              type="time"
              value={closeTime}
              onChange={(e) => setCloseTime(e.target.value)}
              required
              className="w-full h-11 px-4 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-800 dark:text-zinc-100 font-bold text-sm focus:border-[#ff4d2d] outline-none"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-orange-200/60 dark:border-zinc-700/60 flex items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                Schedule For Later Orders
              </span>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  scheduleForLater
                    ? "bg-emerald-100 text-emerald-700 border border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-400 dark:border-emerald-800"
                    : "bg-slate-200 dark:bg-zinc-700 text-slate-600 dark:text-zinc-300"
                }`}
              >
                {scheduleForLater ? "Enabled" : "Disabled"}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 max-w-md">
              When enabled, customers can place scheduled orders in advance. Slots start 30 mins after opening ({openTime}) and end 30 mins before closing ({closeTime}).
            </p>
          </div>

          <button
            type="button"
            onClick={() => setScheduleForLater(!scheduleForLater)}
            className={`w-13 h-7 flex items-center rounded-full p-1 transition-colors duration-300 cursor-pointer shrink-0 ${
              scheduleForLater
                ? "bg-emerald-500"
                : "bg-slate-300 dark:bg-zinc-700"
            }`}
            aria-label="Toggle schedule for later"
          >
            <div
              className={`bg-white w-5 h-5 rounded-full shadow-md transform transition-transform duration-300 flex items-center justify-center text-[10px] font-bold ${
                scheduleForLater
                  ? "translate-x-6 text-emerald-600"
                  : "translate-x-0 text-slate-400"
              }`}
            >
              {scheduleForLater ? "✓" : "✕"}
            </div>
          </button>
        </div>
      </div>

      <div>
        <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400 mb-1.5 block">
          Outlet Description & Specialties
        </label>
        <textarea
          rows={2}
          placeholder="Highlight your cuisine, popular dishes, kitchen hygiene standards..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-800 dark:text-zinc-100 resize-none focus:bg-white dark:focus:bg-zinc-800 focus:border-[#ff4d2d] outline-none transition-all font-medium text-sm"
        />
      </div>

      <motion.button
        whileHover={!isLoading ? { scale: 1.01 } : {}}
        whileTap={!isLoading ? { scale: 0.98 } : {}}
        type="submit"
        disabled={isLoading}
        className="w-full h-13 rounded-2xl bg-gradient-to-r from-[#ff4d2d] to-orange-500 text-white font-extrabold text-sm tracking-wide flex items-center justify-center gap-2 cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed shadow-lg shadow-orange-500/20"
      >
        <GrUpdate className={isLoading ? "animate-spin" : ""} size={15} />
        <span>
          {isLoading
            ? isNewMode
              ? "Registering Outlet..."
              : "Updating Outlet..."
            : isNewMode
              ? "Register New Shop Outlet"
              : "Save Outlet Changes"}
        </span>
      </motion.button>
    </div>
  );
};

export default ShopDetailsFormStep;
