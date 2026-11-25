import { useEffect, useState, useRef, useCallback, useMemo } from "react";
import { FaCrown } from "react-icons/fa6";
import { HiOutlineLocationMarker } from "react-icons/hi";
import {
  FiSearch,
  FiX,
  FiNavigation,
  FiMapPin,
  FiCrosshair,
  FiUser,
  FiPhone,
  FiMail,
  FiArrowRight,
  FiCheck,
  FiPlus,
  FiCheckCircle,
} from "react-icons/fi";
import { MdStorefront } from "react-icons/md";
import { AnimatePresence, motion } from "framer-motion";
import { MapContainer, Marker, TileLayer, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { glassToast } from "../../config";
import { DRAFT_KEYS, mergeSubDraft, readDraft } from "../../utils/draftStorage";
import EmailOtpVerifier from "../common/EmailOtpVerifier";

const GEOAPIFY_API_KEY = import.meta.env.VITE_GEO_API_KEY;

const customIcon = L.divIcon({
  className: "",
  html: `
    <div style="position:relative; display:flex; flex-direction:column; align-items:center;">
      <div style="
        width:26px;
        height:26px;
        background:#E23744;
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
        background:#E23744;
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
      const timer = setTimeout(() => {
        map.invalidateSize();
        map.setView([lat, lon], 16);
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [lat, lon, map]);

  return null;
}

const ShopInfoStep = ({
  isNewMode,
  registrationType,
  restaurantTypes,
  myShops,
  selectedBrandId,
  onSelectExistingBrand,
  name,
  setName,
  outletName,
  setOutletName,
  description,
  setDescription,
  position,
  setPosition,
  lat,
  lon,
  citys,
  setCitys,
  state,
  setState,
  pincode,
  setPincode,
  address,
  setAdress,
  ownerContact,
  setOwnerContact,
  currentShopId,
  isPrimaryEmailVerified,
  onEmailOtpVerified,
  onRemoveExtraEmail,
  availableShops = [],
  selectedFranchiseShopId,
  setSelectedFranchiseShopId,
  setFrontendImage,
  setBackendImage,
  setCuisines,
  setServiceType,
  draftScopeKey,
  onNext,
}) => {
  const [searchQuery, setSearchQuery] = useState(
    () =>
      (draftScopeKey
        ? readDraft(DRAFT_KEYS.shopSubInputs(draftScopeKey))?.searchQuery || ""
        : "")
  );
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showShopSuggestions, setShowShopSuggestions] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [isDetecting, setIsDetecting] = useState(false);
  const [addressLoading, setAddressLoading] = useState(false);
  const [extraEmailInput, setExtraEmailInput] = useState(
    () =>
      (draftScopeKey
        ? readDraft(DRAFT_KEYS.shopSubInputs(draftScopeKey))?.extraEmailInput || ""
        : "")
  );

  useEffect(() => {
    if (!draftScopeKey) return;
    mergeSubDraft(draftScopeKey, { searchQuery, extraEmailInput });
  }, [draftScopeKey, searchQuery, extraEmailInput]);

  const debounceRef = useRef(null);
  const searchWrapRef = useRef(null);
  const franchiseSearchWrapRef = useRef(null);
  const markerRef = useRef(null);

  const isFranchiseMode = isNewMode && registrationType === "franchise";

  const filteredAvailableShops = useMemo(() => {
    const list = Array.isArray(availableShops) ? availableShops : [];
    const query = (name || "").trim().toLowerCase();
    if (query.length < 2) return list.slice(0, 8);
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
                if (place.postcode) setPincode(String(place.postcode));
                return;
              }
            }
          } catch (geoErr) {
            console.debug("Geoapify reverse lookup error:", geoErr);
          }
        }

        const osmRes = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&addressdetails=1`
        );
        if (osmRes.ok) {
          const osmData = await osmRes.json();
          const addr = osmData.address || {};
          setAdress(osmData.display_name || addr.road || "");
          setCitys(addr.city || addr.town || addr.village || addr.suburb || "");
          setState(addr.state || "");
          if (addr.postcode) setPincode(String(addr.postcode));
        }
      } catch (error) {
        console.error("Geocoding reverse lookup error:", error);
      } finally {
        setAddressLoading(false);
      }
    },
    [setAdress, setCitys, setState, setPincode]
  );

  const handleDetectLocation = () => {
    setIsDetecting(true);
    if (!navigator.geolocation) {
      glassToast("Geolocation is not supported by this browser.", "error");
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
        glassToast("Outlet GPS coordinates detected.", "success");
      },
      () => {
        setIsDetecting(false);
        glassToast("Failed to detect GPS location.", "error");
      },
      { enableHighAccuracy: false, timeout: 30000, maximumAge: 60000 }
    );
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
            console.debug("Geoapify autocomplete error:", geoErr);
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
    if (props.postcode) setPincode(String(props.postcode));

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
    if (Array.isArray(shopItem.cuisines) && shopItem.cuisines.length > 0) {
      setCuisines(shopItem.cuisines);
    } else if (Array.isArray(shopItem.categories) && shopItem.categories.length > 0) {
      setCuisines(shopItem.categories);
    }
    if (shopItem.serviceType) {
      setServiceType(shopItem.serviceType);
    }
    setShowShopSuggestions(false);
  };

  const handleClearFranchiseShop = () => {
    setName("");
    setSelectedFranchiseShopId?.("");
    setBackendImage(null);
    setFrontendImage(null);
    setShowShopSuggestions(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <span className="text-[11px] font-black uppercase tracking-widest text-[#E23744]">
          Step 1 of 4
        </span>
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight mt-0.5">
          Restaurant Information
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mt-1">
          Enter your restaurant name, exact street address, map pin, and primary owner contact details.
        </p>
      </div>

      {isNewMode && (
        <div className="bg-slate-50/90 dark:bg-zinc-800/50 rounded-2xl p-4 border border-slate-200/80 dark:border-zinc-700/80 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-zinc-300 flex items-center gap-1.5">
              <MdStorefront className="text-[#E23744]" size={16} />
              Partnership Model
            </span>
            <span className="text-[11px] font-semibold text-slate-500 dark:text-zinc-400">
              Choose independent, franchise, or new branch
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {restaurantTypes.map((typeOption) => {
              const isSelected = registrationType === typeOption.id;
              return (
                <button
                  key={typeOption.id}
                  type="button"
                  onClick={typeOption.onSelect}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    isSelected
                      ? "border-[#E23744] bg-white dark:bg-zinc-900 ring-2 ring-[#E23744]/15 shadow-xs"
                      : "border-slate-200 dark:border-zinc-700 bg-white/70 dark:bg-zinc-900/50 hover:border-rose-200"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span
                      className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full flex items-center gap-1 ${typeOption.badgeClass}`}
                    >
                      {typeOption.badgeIcon}
                      {typeOption.badge}
                    </span>
                    {isSelected && (
                      <span className="w-4 h-4 rounded-full bg-[#E23744] text-white flex items-center justify-center">
                        <FiCheck size={10} />
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                    {typeOption.title}
                  </p>
                </button>
              );
            })}
          </div>

          {registrationType === "existing-brand" && myShops.length > 1 && (
            <div className="pt-1">
              <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 block">
                Select Brand Outlet to Expand
              </label>
              <select
                value={selectedBrandId}
                onChange={(e) => onSelectExistingBrand(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-bold text-slate-800 dark:text-zinc-100 outline-none focus:border-[#E23744]"
              >
                {myShops.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name} ({s.outletName || s.city || "Branch"})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-zinc-800 space-y-4">
        <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
          Basic Restaurant Details
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div ref={franchiseSearchWrapRef} className="relative z-20">
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                Restaurant Name *
              </label>
              {isFranchiseMode && (
                <span
                  className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md flex items-center gap-1 ${
                    selectedFranchiseShopId
                      ? "text-emerald-700 bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300"
                      : "text-amber-700 bg-amber-100 dark:bg-amber-950/60"
                  }`}
                >
                  <FaCrown size={9} />
                  {selectedFranchiseShopId ? "Matched" : "Pick Brand"}
                </span>
              )}
            </div>
            <div className="relative">
              {isFranchiseMode && (
                <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              )}
              <input
                type="text"
                placeholder={
                  isFranchiseMode
                    ? "Search existing brand on platform..."
                    : "e.g. Spice Route Kitchen"
                }
                value={name}
                onChange={(e) => {
                  const nextValue = e.target.value;
                  setName(nextValue);
                  if (isFranchiseMode) {
                    if (selectedFranchiseShopId) setSelectedFranchiseShopId?.("");
                    setShowShopSuggestions(true);
                  }
                }}
                onFocus={() => {
                  if (isFranchiseMode) setShowShopSuggestions(true);
                }}
                readOnly={isNewMode && registrationType === "existing-brand"}
                className={`w-full h-11 ${
                  isFranchiseMode ? "pl-10 pr-9" : "px-3.5"
                } rounded-xl border border-slate-200 dark:border-zinc-700 ${
                  isNewMode && registrationType === "existing-brand"
                    ? "bg-slate-100 dark:bg-zinc-800/60 text-slate-600 dark:text-zinc-300 font-bold cursor-not-allowed"
                    : "bg-slate-50 dark:bg-zinc-800 text-slate-800 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-800 focus:border-[#E23744]"
                } outline-none transition-all text-sm font-medium`}
              />
              {isFranchiseMode && (name || selectedFranchiseShopId) && (
                <button
                  type="button"
                  onClick={handleClearFranchiseShop}
                  aria-label="Clear selected brand"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                >
                  <FiX size={15} />
                </button>
              )}
            </div>

            <AnimatePresence>
              {isFranchiseMode && showShopSuggestions && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="absolute left-0 right-0 top-full mt-1.5 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-2xl shadow-xl overflow-hidden z-30 max-h-60 overflow-y-auto"
                >
                  {filteredAvailableShops.length > 0 ? (
                    filteredAvailableShops.map((shopItem) => (
                      <button
                        key={shopItem._id}
                        type="button"
                        onClick={() => handleSelectAvailableShop(shopItem)}
                        className="w-full px-3.5 py-2.5 text-left hover:bg-rose-50 dark:hover:bg-zinc-700/60 cursor-pointer border-b border-slate-100 dark:border-zinc-700/60 last:border-0 flex items-center gap-3"
                      >
                        {shopItem.image ? (
                          <img
                            src={shopItem.image}
                            alt={shopItem.name}
                            className="w-9 h-9 rounded-xl object-cover shrink-0 border border-slate-200 dark:border-zinc-600"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-xl bg-rose-100 text-[#E23744] font-black text-xs flex items-center justify-center shrink-0">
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
                    ))
                  ) : (
                    <div className="px-4 py-3 text-xs text-slate-500 dark:text-zinc-400">
                      No matching brand shops found. Keep typing your brand name.
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 block">
              Branch / Locality Name
            </label>
            <input
              type="text"
              placeholder="e.g. Salt Lake Sector 5, Indiranagar"
              value={outletName}
              onChange={(e) => setOutletName(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-sm font-medium text-slate-800 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-800 focus:border-[#E23744] outline-none"
            />
          </div>
        </div>

        <div>
          <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 block">
            Restaurant Description / Specialties
          </label>
          <textarea
            rows={2}
            placeholder="Describe your cuisine specialties, hygiene standards, and popular dishes..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-sm font-medium text-slate-800 dark:text-zinc-100 resize-none focus:bg-white dark:focus:bg-zinc-800 focus:border-[#E23744] outline-none"
          />
        </div>
      </div>

      <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-zinc-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Outlet Address & Location Pin
            </h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Drop an exact map pin so delivery partners can locate your kitchen
            </p>
          </div>
          <button
            type="button"
            onClick={handleDetectLocation}
            disabled={isDetecting}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-zinc-800 border border-rose-200 dark:border-zinc-700 text-[#E23744] text-xs font-bold hover:bg-rose-100 dark:hover:bg-zinc-700 transition cursor-pointer disabled:opacity-50 self-start sm:self-auto"
          >
            <FiCrosshair className={isDetecting ? "animate-spin" : ""} />
            <span>{isDetecting ? "Detecting..." : "Detect Current Location"}</span>
          </button>
        </div>

        <div ref={searchWrapRef} className="relative z-20">
          <div className="relative">
            <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search street, area, market, or landmark..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setShowSuggestions(true);
                fetchSuggestions(e.target.value);
              }}
              onFocus={() => {
                if (suggestions.length > 0) setShowSuggestions(true);
              }}
              className="w-full h-11 pl-10 pr-9 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-sm text-slate-800 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-800 focus:border-[#E23744] outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSuggestions([]);
                  setShowSuggestions(false);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                <FiX size={15} />
              </button>
            )}
          </div>

          <AnimatePresence>
            {showSuggestions && suggestions.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="absolute left-0 right-0 top-full mt-1.5 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-2xl shadow-xl overflow-hidden z-30 max-h-56 overflow-y-auto"
              >
                {searchLoading && (
                  <div className="p-3 text-center text-xs text-slate-400">
                    Searching locations...
                  </div>
                )}
                {suggestions.map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => applyPlace(item)}
                    className="w-full text-left px-4 py-2.5 hover:bg-rose-50 dark:hover:bg-zinc-700/60 cursor-pointer border-b border-slate-100 dark:border-zinc-700/60 last:border-0 flex items-start gap-2.5"
                  >
                    <FiMapPin className="text-[#E23744] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-800 dark:text-zinc-100 truncate">
                        {item.properties?.formatted?.split(",")[0] ||
                          item.properties?.name ||
                          "Location"}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                        {item.properties?.formatted || item.properties?.display_name}
                      </p>
                    </div>
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="w-full h-52 rounded-2xl overflow-hidden border border-slate-200 dark:border-zinc-700 relative z-10">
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
          <div className="absolute bottom-2 left-2 z-[1000] bg-white/90 dark:bg-zinc-800/90 backdrop-blur-xs px-2.5 py-1 rounded-lg shadow-xs text-[10px] text-slate-600 dark:text-zinc-300 font-semibold pointer-events-none flex items-center gap-1 border border-slate-200/60 dark:border-zinc-700">
            <FiNavigation className="text-[#E23744]" />
            {addressLoading ? "Fetching address..." : "Drag pin to fine-tune outlet spot"}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 block">
              City *
            </label>
            <div className="relative">
              <HiOutlineLocationMarker className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="e.g. Kolkata"
                value={citys}
                onChange={(e) => setCitys(e.target.value)}
                className="w-full h-11 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-sm font-medium text-slate-800 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-800 focus:border-[#E23744] outline-none"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 block">
              State *
            </label>
            <input
              type="text"
              placeholder="e.g. West Bengal"
              value={state}
              onChange={(e) => setState(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-sm font-medium text-slate-800 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-800 focus:border-[#E23744] outline-none"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 block">
              Pincode
            </label>
            <input
              type="text"
              maxLength={6}
              placeholder="e.g. 700091"
              value={pincode}
              onChange={(e) => setPincode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-sm font-medium text-slate-800 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-800 focus:border-[#E23744] outline-none tabular-nums"
            />
          </div>
        </div>

        <div>
          <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 block">
            Complete Street Address (Shop No., Building, Landmark) *
          </label>
          <textarea
            rows={2}
            placeholder="Shop 14, Ground Floor, Main Market Road, Near Metro Station..."
            value={address}
            onChange={(e) => setAdress(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-sm font-medium text-slate-800 dark:text-zinc-100 resize-none focus:bg-white dark:focus:bg-zinc-800 focus:border-[#E23744] outline-none"
          />
        </div>
      </div>

      <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-zinc-800 space-y-4">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
            Restaurant Owner & Contact Details
          </h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Used by Vingo verification & order support teams
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 block">
              Owner / Manager Name *
            </label>
            <div className="relative">
              <FiUser className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Full name"
                value={ownerContact.name}
                onChange={(e) =>
                  setOwnerContact((prev) => ({ ...prev, name: e.target.value }))
                }
                className="w-full h-11 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-sm font-medium text-slate-800 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-800 focus:border-[#E23744] outline-none"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 block">
              Contact Mobile *
            </label>
            <div className="relative">
              <FiPhone className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="tel"
                maxLength={10}
                placeholder="10-digit number"
                value={ownerContact.phone}
                onChange={(e) =>
                  setOwnerContact((prev) => ({
                    ...prev,
                    phone: e.target.value.replace(/\D/g, "").slice(0, 10),
                  }))
                }
                className="w-full h-11 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-sm font-medium text-slate-800 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-800 focus:border-[#E23744] outline-none tabular-nums"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                Business Email *
              </label>
              {ownerContact.email?.trim() && (
                <span
                  className={`text-[10px] font-black px-2 py-0.5 rounded-full flex items-center gap-1 ${
                    isPrimaryEmailVerified
                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400"
                      : "bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
                  }`}
                >
                  {isPrimaryEmailVerified ? "✓ OTP Verified" : "OTP Required"}
                </span>
              )}
            </div>
            <div className="relative">
              <FiMail className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="email"
                placeholder="owner@restaurant.com"
                value={ownerContact.email}
                onChange={(e) =>
                  setOwnerContact((prev) => ({ ...prev, email: e.target.value }))
                }
                className="w-full h-11 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-sm font-medium text-slate-800 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-800 focus:border-[#E23744] outline-none"
              />
            </div>
          </div>
        </div>

        {ownerContact.email?.trim() && !isPrimaryEmailVerified && (
          <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/40 space-y-2.5">
            <p className="text-xs font-bold text-amber-800 dark:text-amber-200">
              You changed your business email. Verify <strong>{ownerContact.email.trim().toLowerCase()}</strong> with an OTP to continue:
            </p>
            <EmailOtpVerifier
              email={ownerContact.email}
              purpose="primary"
              shopId={currentShopId}
              buttonLabel="Send Verification OTP"
              onVerified={({ verifiedEmail }) => {
                onEmailOtpVerified?.(verifiedEmail, "primary");
              }}
            />
          </div>
        )}

        <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h4 className="text-xs font-extrabold text-slate-800 dark:text-zinc-100 flex items-center gap-1.5">
                <FiPlus className="text-[#E23744]" />
                Extra Verified Business Emails (Optional)
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                Add manager, kitchen, or billing emails and verify each via OTP
              </p>
            </div>
          </div>

          {Array.isArray(ownerContact.extraEmails) &&
            ownerContact.extraEmails.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {ownerContact.extraEmails.map((entry) => {
                  const addr = typeof entry === "string" ? entry : entry.email;
                  return (
                    <span
                      key={addr}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/50 text-xs font-bold text-emerald-700 dark:text-emerald-300"
                    >
                      <FiCheckCircle size={12} />
                      <span>{addr}</span>
                      <button
                        type="button"
                        onClick={() => onRemoveExtraEmail?.(addr)}
                        className="ml-1 text-emerald-700/70 hover:text-rose-600 cursor-pointer"
                        aria-label={`Remove ${addr}`}
                      >
                        <FiX size={13} />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}

          <div className="space-y-2">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <FiMail className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  placeholder="Add manager / accounts email (e.g. billing@restaurant.com)"
                  value={extraEmailInput}
                  onChange={(e) => setExtraEmailInput(e.target.value)}
                  className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-xs font-medium text-slate-800 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-800 focus:border-[#E23744] outline-none"
                />
              </div>
            </div>
            {extraEmailInput.trim() && (
              <EmailOtpVerifier
                email={extraEmailInput}
                purpose="extra"
                shopId={currentShopId}
                buttonLabel="Send OTP & Add Extra Email"
                compact
                onVerified={({ verifiedEmail }) => {
                  onEmailOtpVerified?.(verifiedEmail, "extra");
                  setExtraEmailInput("");
                }}
              />
            )}
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={onNext}
          className="w-full sm:w-auto px-7 h-12 rounded-2xl bg-[#E23744] hover:bg-[#cc2c39] text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg shadow-rose-500/20 transition cursor-pointer"
        >
          <span>Save & Continue to Menu & Operations</span>
          <FiArrowRight size={16} />
        </button>
      </div>
    </div>
  );
};

export default ShopInfoStep;
