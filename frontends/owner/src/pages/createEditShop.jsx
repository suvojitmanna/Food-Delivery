import { useEffect, useState, useRef, useCallback, useMemo } from "react";
import { FaUtensils, FaCrown } from "react-icons/fa6";
import { IoArrowBackOutline } from "react-icons/io5";
import { HiOutlineLocationMarker } from "react-icons/hi";
import { MdOutlineImage, MdStorefront } from "react-icons/md";
import {
  FiSearch,
  FiX,
  FiNavigation,
  FiMapPin,
  FiCrosshair,
  FiClock,
  FiPlus,
  FiCheck,
  FiSun,
  FiMoon,
  FiLayers,
  FiKey,
  FiShield,
} from "react-icons/fi";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { glassToast, serverUrl } from "../config";
import axios from "axios";
import { setMyShopData, setMyShops } from "../redux/ownerSlice";
import { toggleTheme } from "../redux/userSlice";
import { GrUpdate } from "react-icons/gr";
import { MapContainer, Marker, TileLayer, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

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

const ShopForm = ({ isNewMode, currentEditShop, city, myShops, setSearchParams }) => {
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const hasExistingShops = Array.isArray(myShops) && myShops.length > 0;
  const [registrationType, setRegistrationType] = useState(
    isNewMode ? (hasExistingShops ? "existing-brand" : "franchise") : "independent"
  );
  const [selectedBrandId, setSelectedBrandId] = useState(
    currentEditShop?._id || myShops?.[0]?._id || ""
  );
  const selectedBrand = useMemo(() => {
    return (
      myShops?.find((s) => s._id?.toString() === selectedBrandId?.toString()) ||
      myShops?.[0] ||
      null
    );
  }, [myShops, selectedBrandId]);

  const [availableBrands, setAvailableBrands] = useState([]);
  const [selectedMasterBrandId, setSelectedMasterBrandId] = useState("");
  const [franchiseKey, setFranchiseKey] = useState("");
  const [fssaiNumber, setFssaiNumber] = useState(
    isNewMode ? "" : currentEditShop?.fssaiNumber || ""
  );
  const [gstNumber, setGstNumber] = useState(
    isNewMode ? "" : currentEditShop?.gstNumber || ""
  );

  const selectedMasterBrand = useMemo(() => {
    return (
      availableBrands.find((b) => b._id === selectedMasterBrandId) ||
      availableBrands[0] ||
      null
    );
  }, [availableBrands, selectedMasterBrandId]);

  const [name, setName] = useState(
    isNewMode
      ? hasExistingShops
        ? myShops[0]?.name || ""
        : ""
      : currentEditShop?.name || ""
  );
  const [outletName, setOutletName] = useState(
    isNewMode ? "" : currentEditShop?.outletName || ""
  );
  const [replicateMenu, setReplicateMenu] = useState(true);

  const [address, setAdress] = useState(
    isNewMode
      ? [
          city?.address_line1,
          city?.street || city?.road,
          city?.suburb,
          city?.city,
          city?.state,
          city?.country,
        ]
          .filter(Boolean)
          .join(", ")
      : currentEditShop?.address || ""
  );
  const [citys, setCitys] = useState(
    isNewMode ? city?.city || "" : currentEditShop?.city || ""
  );
  const [state, setState] = useState(
    isNewMode ? city?.state || "" : currentEditShop?.state || ""
  );
  const [description, setDescription] = useState(
    isNewMode
      ? hasExistingShops
        ? myShops[0]?.description || ""
        : ""
      : currentEditShop?.description || ""
  );
  const [openTime, setOpenTime] = useState(
    isNewMode ? "09:00" : currentEditShop?.openTime || "09:00"
  );
  const [closeTime, setCloseTime] = useState(
    isNewMode ? "22:00" : currentEditShop?.closeTime || "22:00"
  );
  const [scheduleForLater, setScheduleForLater] = useState(
    isNewMode ? false : Boolean(currentEditShop?.scheduleForLater)
  );
  const [backendImage, setBackendImage] = useState(null);
  const [frontendImage, setFrontendImage] = useState(
    isNewMode
      ? hasExistingShops
        ? myShops[0]?.image || null
        : null
      : currentEditShop?.image || null
  );
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const fetchBrands = async () => {
      try {
        const { data } = await axios.get(`${serverUrl}/api/shop/brands`, {
          withCredentials: true,
        });
        if (data.success && data.brands?.length > 0) {
          setAvailableBrands(data.brands);
          const firstBrand = data.brands[0];
          setSelectedMasterBrandId(firstBrand._id);
          setFranchiseKey(firstBrand.franchiseKey || "");
          if (isNewMode && !hasExistingShops) {
            setName((prev) => prev || firstBrand.name || "");
            setFrontendImage((prev) => prev || firstBrand.logo || null);
            setDescription((prev) => prev || firstBrand.description || "");
          }
        }
      } catch (err) {
        console.error("Failed to fetch brands:", err);
      }
    };
    fetchBrands();
  }, [isNewMode, hasExistingShops]);

  const [position, setPosition] = useState([
    isNewMode
      ? Number(city?.lat || city?.latitude || 22.5726)
      : Number(currentEditShop?.location?.latitude) || 22.5726,
    isNewMode
      ? Number(city?.lon || city?.longitude || 88.3639)
      : Number(currentEditShop?.location?.longitude) || 88.3639,
  ]);
  const lat = position[0];
  const lon = position[1];

  const [searchQuery, setSearchQuery] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [isDetecting, setIsDetecting] = useState(false);
  const [addressLoading, setAddressLoading] = useState(false);
  const [buildingName, setBuildingName] = useState("");
  const [areaName, setAreaName] = useState("");

  const debounceRef = useRef(null);
  const searchWrapRef = useRef(null);
  const markerRef = useRef(null);

  const fetchAddressFromCoords = useCallback(async (latitude, longitude) => {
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
          addr.suburb || addr.city || addr.town || addr.village || addr.county || addr.state || "";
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
  }, []);

  const handleDetectLocation = async () => {
    try {
      setIsDetecting(true);

      if (!navigator.geolocation) {
        glassToast("Geolocation is not supported.", "error");
        return;
      }

      navigator.geolocation.getCurrentPosition(
        async (positionData) => {
          const latCoord = positionData.coords.latitude;
          const lonCoord = positionData.coords.longitude;

          setPosition([latCoord, lonCoord]);
          await fetchAddressFromCoords(latCoord, lonCoord);
          setShowSuggestions(false);

          glassToast("Current location detected.", "success");
        },
        (error) => {
          console.error("Geolocation Error:", error);
        },
        {
          enableHighAccuracy: false,
          timeout: 30000,
          maximumAge: 60000,
        }
      );
    } catch (err) {
      console.error(err);
      glassToast("Failed to detect location.", "error");
    } finally {
      setIsDetecting(false);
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
    [fetchAddressFromCoords]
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
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleImage = (e) => {
    const file = e.target.files[0];
    if (file) {
      setBackendImage(file);
      setFrontendImage(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const formData = new FormData();

      const finalName = isNewMode
        ? registrationType === "franchise"
          ? selectedMasterBrand?.name || name
          : registrationType === "existing-brand" && selectedBrand?.name
          ? selectedBrand.name
          : name
        : name;

      formData.append("name", finalName);
      formData.append("outletName", outletName || "");
      formData.append("address", address);
      formData.append("city", citys);
      formData.append("state", state);
      formData.append(
        "description",
        description ||
          (registrationType === "franchise"
            ? selectedMasterBrand?.description || ""
            : selectedBrand?.description || "")
      );
      formData.append("latitude", lat);
      formData.append("longitude", lon);
      formData.append("openTime", openTime);
      formData.append("closeTime", closeTime);
      formData.append("scheduleForLater", scheduleForLater);
      formData.append("fssaiNumber", fssaiNumber || "");
      formData.append("gstNumber", gstNumber || "");

      if (isNewMode) {
        formData.append("isNewShop", "true");
        if (registrationType === "franchise" && selectedMasterBrand?._id) {
          formData.append("isFranchise", "true");
          formData.append("brandId", selectedMasterBrand._id);
          formData.append("franchiseKey", franchiseKey);
        } else if (
          registrationType === "existing-brand" &&
          selectedBrand?._id &&
          replicateMenu
        ) {
          formData.append("copyMenuFromShopId", selectedBrand._id);
        }
      } else if (currentEditShop?._id) {
        formData.append("shopId", currentEditShop._id);
      }

      if (backendImage instanceof File) {
        formData.append("image", backendImage);
      }

      const result = await axios.post(
        `${serverUrl}/api/shop/create-edit`,
        formData,
        { withCredentials: true }
      );

      dispatch(setMyShopData(result.data.shop));
      if (result.data.shops) {
        dispatch(setMyShops(result.data.shops));
      }
      setIsLoading(false);
      glassToast(
        isNewMode
          ? registrationType === "franchise"
            ? `Authorized Franchise "${finalName} (${outletName || citys})" created successfully! 🎉`
            : `New outlet "${finalName}${outletName ? ` (${outletName})` : ""}" registered in ${citys} 🎉`
          : "Shop details updated successfully!",
        "success"
      );
      navigate("/");
    } catch (error) {
      console.error("Save shop error:", error);
      setIsLoading(false);
      glassToast(error.response?.data?.message || "Failed to save shop", "error");
    }
  };

  return (
    <>
      <div className="bg-gradient-to-r from-[#ff4d2d] via-orange-500 to-amber-500 px-6 sm:px-8 py-9 text-white relative overflow-hidden">
        <div className="absolute -top-12 -right-12 w-48 h-48 bg-white/10 rounded-full blur-2xl" />
        <div className="relative z-10 flex flex-col items-center text-center">
          <div className="w-16 h-16 rounded-2xl bg-white/20 backdrop-blur-md border border-white/20 flex items-center justify-center shadow-lg mb-4">
            <FaUtensils className="w-7 h-7 text-white" />
          </div>

          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            {isNewMode
              ? "Register New Outlet"
              : `Edit Shop: ${currentEditShop?.name || "Restaurant"}`}
          </h1>

          <p className="text-orange-50 text-xs sm:text-sm mt-1.5 max-w-md font-medium">
            {isNewMode
              ? "Expand your business by registering another shop or kitchen in a different city or location."
              : "Update your store information, operating hours, and schedule settings."}
          </p>

          {myShops && myShops.length > 0 && (
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setSearchParams({
                    mode: "edit",
                    shopId: currentEditShop?._id || myShops[0]._id,
                  })
                }
                className={`px-4 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                  !isNewMode
                    ? "bg-white text-[#ff4d2d] shadow-md"
                    : "bg-white/20 text-white hover:bg-white/30"
                }`}
              >
                ✏️ Edit Current Outlet
              </button>
              <button
                type="button"
                onClick={() => setSearchParams({ mode: "new" })}
                className={`px-4 py-1.5 rounded-full text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  isNewMode
                    ? "bg-white text-[#ff4d2d] shadow-md"
                    : "bg-white/20 text-white hover:bg-white/30"
                }`}
              >
                <FiPlus size={14} /> Add New Outlet in Another Location
              </button>
            </div>
          )}
        </div>
      </div>

      {!isNewMode && myShops && myShops.length > 1 && (
        <div className="bg-orange-50/70 dark:bg-zinc-800/60 border-b border-orange-100 dark:border-zinc-800 px-6 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="font-bold text-slate-700 dark:text-zinc-300">
            Select Outlet to Edit:
          </span>
          <div className="flex flex-wrap gap-2">
            {myShops.map((shopItem) => (
              <button
                key={shopItem._id}
                type="button"
                onClick={() =>
                  setSearchParams({ mode: "edit", shopId: shopItem._id })
                }
                className={`px-3 py-1 rounded-xl font-bold transition cursor-pointer flex items-center gap-1.5 ${
                  currentEditShop?._id === shopItem._id
                    ? "bg-[#ff4d2d] text-white shadow-xs"
                    : "bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 hover:border-orange-300"
                }`}
              >
                <span>{shopItem.name}</span>
                <span className="text-[10px] opacity-80">({shopItem.city})</span>
                {currentEditShop?._id === shopItem._id && <FiCheck size={12} />}
              </button>
            ))}
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="p-6 sm:p-8 md:p-10 space-y-6">
        {isNewMode && (
          <div className="bg-orange-50/60 dark:bg-zinc-800/50 rounded-2xl p-5 sm:p-6 border border-orange-200/70 dark:border-zinc-700 space-y-5">
            <div>
              <span className="text-[10px] font-black tracking-widest text-[#ff4d2d] uppercase">
                Outlet Onboarding Model
              </span>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2 mt-0.5">
                <MdStorefront className="text-[#ff4d2d]" size={19} />
                Select Restaurant Partnership Type
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                Choose whether you are registering an Authorized Franchise, an Independent Restaurant, or expanding your own existing brand.
              </p>
            </div>

            <div
              className={`grid grid-cols-1 ${
                hasExistingShops ? "sm:grid-cols-3" : "sm:grid-cols-2"
              } gap-3`}
            >
              <button
                type="button"
                onClick={() => {
                  setRegistrationType("franchise");
                  if (selectedMasterBrand) {
                    setName(selectedMasterBrand.name);
                    setFrontendImage(selectedMasterBrand.logo);
                    setDescription(selectedMasterBrand.description);
                    setFranchiseKey(selectedMasterBrand.franchiseKey || "");
                  }
                }}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                  registrationType === "franchise"
                    ? "border-[#ff4d2d] bg-white dark:bg-zinc-900 ring-2 ring-[#ff4d2d]/20 shadow-sm"
                    : "border-slate-200 dark:border-zinc-700 bg-white/70 dark:bg-zinc-800/60 hover:border-orange-200"
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-black uppercase tracking-wider text-[#ff4d2d] bg-orange-100 dark:bg-orange-950/60 px-2 py-0.5 rounded-full flex items-center gap-1">
                    <FaCrown size={10} /> Brand Franchise
                  </span>
                  {registrationType === "franchise" && (
                    <span className="w-5 h-5 rounded-full bg-[#ff4d2d] text-white flex items-center justify-center text-xs font-bold">
                      ✓
                    </span>
                  )}
                </div>
                <h4 className="font-extrabold text-sm text-slate-900 dark:text-white">
                  Authorized Franchise (KFC, etc.)
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1 leading-snug">
                  Operate under a verified brand while receiving your own orders & payouts.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setRegistrationType("independent");
                  setName("");
                  setFrontendImage(null);
                }}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                  registrationType === "independent"
                    ? "border-[#ff4d2d] bg-white dark:bg-zinc-900 ring-2 ring-[#ff4d2d]/20 shadow-sm"
                    : "border-slate-200 dark:border-zinc-700 bg-white/70 dark:bg-zinc-800/60 hover:border-orange-200"
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-600 dark:text-zinc-400 bg-slate-100 dark:bg-zinc-700 px-2 py-0.5 rounded-full">
                    Independent
                  </span>
                  {registrationType === "independent" && (
                    <span className="w-5 h-5 rounded-full bg-[#ff4d2d] text-white flex items-center justify-center text-xs font-bold">
                      ✓
                    </span>
                  )}
                </div>
                <h4 className="font-extrabold text-sm text-slate-900 dark:text-white">
                  Independent Restaurant
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1 leading-snug">
                  Register your own standalone food business with custom branding and menu.
                </p>
              </button>

              {hasExistingShops && (
                <button
                  type="button"
                  onClick={() => {
                    setRegistrationType("existing-brand");
                    if (selectedBrand) {
                      setName(selectedBrand.name);
                      if (!backendImage) setFrontendImage(selectedBrand.image || null);
                    }
                  }}
                  className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                    registrationType === "existing-brand"
                      ? "border-[#ff4d2d] bg-white dark:bg-zinc-900 ring-2 ring-[#ff4d2d]/20 shadow-sm"
                      : "border-slate-200 dark:border-zinc-700 bg-white/70 dark:bg-zinc-800/60 hover:border-orange-200"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 bg-emerald-100 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full">
                      My Brand Outlet
                    </span>
                    {registrationType === "existing-brand" && (
                      <span className="w-5 h-5 rounded-full bg-[#ff4d2d] text-white flex items-center justify-center text-xs font-bold">
                        ✓
                      </span>
                    )}
                  </div>
                  <h4 className="font-extrabold text-sm text-slate-900 dark:text-white">
                    Add Branch to My Brand
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1 leading-snug">
                    Open another outlet for <strong>{selectedBrand?.name || "your brand"}</strong>.
                  </p>
                </button>
              )}
            </div>

            {registrationType === "franchise" && (
              <div className="space-y-4 pt-2">
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 mb-2 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <FaCrown className="text-amber-500" />
                      Select Master Brand to Franchise:
                    </span>
                    <span className="text-[10px] font-bold text-[#ff4d2d]">
                      Verified Master Brand Registry
                    </span>
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {availableBrands.map((b) => (
                      <div
                        key={b._id}
                        onClick={() => {
                          setSelectedMasterBrandId(b._id);
                          setName(b.name);
                          setFrontendImage(b.logo);
                          setDescription(b.description);
                          setFranchiseKey(b.franchiseKey || "");
                        }}
                        className={`p-3.5 rounded-2xl border flex flex-col items-center text-center gap-2 cursor-pointer transition ${
                          selectedMasterBrandId === b._id
                            ? "border-[#ff4d2d] bg-white dark:bg-zinc-900 shadow-sm ring-2 ring-[#ff4d2d]/20"
                            : "border-slate-200 dark:border-zinc-700 bg-white/70 dark:bg-zinc-900/60 hover:border-orange-200"
                        }`}
                      >
                        <img
                          src={b.logo}
                          alt={b.name}
                          className="w-12 h-12 rounded-full object-cover border border-slate-100 dark:border-zinc-700"
                        />
                        <span className="text-xs font-black text-slate-800 dark:text-zinc-100">
                          {b.name}
                        </span>
                        <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-orange-100 dark:bg-orange-950/60 text-[#ff4d2d]">
                          {b.defaultItems?.length || 4} Master Dishes
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white dark:bg-zinc-900 border border-orange-200 dark:border-zinc-700 rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <label className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <FiKey className="text-[#ff4d2d]" />
                      Franchise Authorization Key (NOC / Permission)
                    </label>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-orange-50 dark:bg-zinc-800 text-[#ff4d2d] border border-orange-200 dark:border-zinc-700">
                      NOC Key: <strong>{selectedMasterBrand?.franchiseKey}</strong>
                    </span>
                  </div>
                  <input
                    type="text"
                    value={franchiseKey}
                    onChange={(e) => setFranchiseKey(e.target.value.toUpperCase())}
                    placeholder={`e.g. ${selectedMasterBrand?.franchiseKey || "KFC-FRANCHISE-2026"}`}
                    required={registrationType === "franchise"}
                    className="w-full h-11 px-4 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 font-mono font-bold text-xs text-[#ff4d2d] outline-none focus:border-[#ff4d2d]"
                  />
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                    💡 Authorizes you as an official partner of <strong>{selectedMasterBrand?.name}</strong>. Payouts go directly to your account.
                  </p>
                </div>
              </div>
            )}

            {registrationType === "existing-brand" && myShops.length > 1 && (
              <div className="pt-1">
                <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 block">
                  Select Existing Brand to Expand:
                </label>
                <select
                  value={selectedBrandId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSelectedBrandId(id);
                    const matched = myShops.find((s) => s._id?.toString() === id?.toString());
                    if (matched) {
                      setName(matched.name || "");
                      if (!backendImage) setFrontendImage(matched.image || null);
                      if (matched.description) setDescription(matched.description);
                    }
                  }}
                  className="w-full h-11 px-4 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-bold text-slate-800 dark:text-zinc-100 outline-none focus:border-[#ff4d2d]"
                >
                  {myShops.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.name} ({s.outletName || s.city || "Branch"})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {registrationType === "existing-brand" && selectedBrand && (
              <div className="bg-white dark:bg-zinc-900 border border-orange-200 dark:border-zinc-700 rounded-2xl p-4 flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="p-2.5 rounded-xl bg-orange-100 dark:bg-orange-950/60 text-[#ff4d2d] shrink-0 mt-0.5">
                    <FiLayers size={18} />
                  </div>
                  <div>
                    <h4 className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                      <span>Replicate Menu & Categories from "{selectedBrand.name}"</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
                        {selectedBrand.items?.length || 0} items
                      </span>
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                      Automatically copies all food items and categories to this new branch!
                    </p>
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-1">
                  <input
                    type="checkbox"
                    checked={replicateMenu}
                    onChange={(e) => setReplicateMenu(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-10 h-5 bg-slate-300 peer-focus:outline-none rounded-full peer dark:bg-zinc-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#ff4d2d]" />
                </label>
              </div>
            )}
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400">
                Restaurant Brand Name *
              </label>
              {isNewMode && registrationType === "franchise" && (
                <span className="text-[10px] font-black uppercase text-amber-700 bg-amber-100 dark:bg-amber-950/60 px-2 py-0.5 rounded-md flex items-center gap-1">
                  <FaCrown size={10} /> Master Franchise
                </span>
              )}
              {isNewMode && registrationType === "existing-brand" && (
                <span className="text-[10px] font-black uppercase text-[#ff4d2d] bg-orange-100 dark:bg-orange-950/60 px-2 py-0.5 rounded-md">
                  Shared Brand
                </span>
              )}
            </div>
            <input
              type="text"
              placeholder="e.g. KFC, Burger King, Royal Biryani"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              readOnly={
                isNewMode &&
                (registrationType === "existing-brand" ||
                  registrationType === "franchise")
              }
              className={`w-full h-12 px-4 rounded-xl border border-slate-200 dark:border-zinc-700 ${
                isNewMode &&
                (registrationType === "existing-brand" ||
                  registrationType === "franchise")
                  ? "bg-slate-100 dark:bg-zinc-800/60 text-slate-600 dark:text-zinc-300 font-bold cursor-not-allowed"
                  : "bg-slate-50 dark:bg-zinc-800 text-slate-800 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-800 focus:border-[#ff4d2d]"
              } outline-none transition-all text-sm font-medium`}
            />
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
      </form>
    </>
  );
};

const CreateEditShop = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const modeParam = searchParams.get("mode");
  const shopIdParam = searchParams.get("shopId");

  const { myShopData, myShops } = useSelector((state) => state.owner);
  const { city, theme } = useSelector((state) => state.user);
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const isNewMode =
    modeParam === "new" || (!myShopData && (!myShops || myShops.length === 0));

  const currentEditShop = useMemo(() => {
    if (isNewMode) return null;
    if (shopIdParam && myShops?.length > 0) {
      const match = myShops.find((s) => s._id === shopIdParam);
      if (match) return match;
    }
    return myShopData || (myShops?.length > 0 ? myShops[0] : null);
  }, [isNewMode, shopIdParam, myShops, myShopData]);

  const formKey = isNewMode ? "new" : currentEditShop?._id || "edit";

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-zinc-950 flex items-center justify-center px-4 py-12 sm:py-16 relative overflow-hidden font-sans transition-colors duration-200">
      <motion.button
        type="button"
        whileHover={{ x: -2 }}
        whileTap={{ scale: 0.94 }}
        onClick={() => navigate("/")}
        className="fixed top-4 left-4 sm:top-6 sm:left-6 z-30 w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-white/90 dark:bg-zinc-900/90 backdrop-blur-md shadow-md border border-slate-200/80 dark:border-zinc-800 flex items-center justify-center hover:border-[#ff4d2d] transition cursor-pointer"
        title="Back to Dashboard"
      >
        <IoArrowBackOutline size={20} className="text-[#ff4d2d]" />
      </motion.button>

      <motion.button
        type="button"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => dispatch(toggleTheme())}
        className="fixed top-4 right-4 sm:top-6 sm:right-6 z-30 w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-white/90 dark:bg-zinc-900/90 backdrop-blur-md shadow-md border border-slate-200/80 dark:border-zinc-800 flex items-center justify-center text-slate-700 dark:text-amber-400 cursor-pointer"
        title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
      >
        {theme === "dark" ? <FiSun size={18} /> : <FiMoon size={18} />}
      </motion.button>

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="relative z-10 w-full max-w-3xl"
      >
        <div className="bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 shadow-2xl rounded-3xl overflow-hidden pb-2">
          <ShopForm
            key={formKey}
            isNewMode={isNewMode}
            currentEditShop={currentEditShop}
            city={city}
            myShops={myShops}
            setSearchParams={setSearchParams}
          />
        </div>
      </motion.div>
    </div>
  );
};

export default CreateEditShop;
