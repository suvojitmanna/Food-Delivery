import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  FiArrowLeft,
  FiCrosshair,
  FiHome,
  FiBriefcase,
  FiMapPin,
  FiCheck,
  FiSearch,
  FiX,
  FiNavigation,
} from "react-icons/fi";
import { MapContainer, Marker, TileLayer, useMap } from "react-leaflet";
import { useSelector } from "react-redux";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import axios from "axios";
import { glassToast, serverUrl } from "../config";

const GEOAPIFY_API_KEY = import.meta.env.VITE_GEO_API_KEY;

const customIcon = L.divIcon({
  className: "",
  html: `
    <div style="position:relative; display:flex; flex-direction:column; align-items:center;">
      <div style="
        width:26px;
        height:26px;
        background:#16a34a;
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
        background:#16a34a;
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
    map.flyTo([lat, lon], 16, {
      duration: 1,
    });
    map.invalidateSize();
  }, [lat, lon, map]);

  return null;
}

const DeliveryAddressPage = () => {
  const navigate = useNavigate();
  const { location } = useSelector((state) => state.map);
  const { id: paramId } = useParams();
  const [searchParams] = useSearchParams();
  const id = paramId || searchParams.get("edit") || searchParams.get("id");
  const [position, setPosition] = useState([Number(location?.lat), Number(location?.lon)]);
  const lat = position[0];
  const lon = position[1];
  const [isEditing, setIsEditing] = useState(Boolean(id));
  const [editingId, setEditingId] = useState(id || null);
  const [formData, setFormData] = useState({
    receiverName: "",
    mobileNumber: "",
    flatNo: "",
    landmark: "",
    streetArea: "",
    buildingName: "",
    areaName: "",
    addressType: "Home",
    isDefault: false,
  });
  const [isDetecting, setIsDetecting] = useState(false);
  const [addressLoading, setAddressLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const debounceRef = useRef(null);
  const searchWrapRef = useRef(null);
  const markerRef = useRef(null);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const fetchAddressFromCoords = useCallback(async (latitude, longitude) => {
    setAddressLoading(true);
    try {
      if (GEOAPIFY_API_KEY) {
        try {
          const response = await fetch(
            `https://api.geoapify.com/v1/geocode/reverse?lat=${latitude}&lon=${longitude}&apiKey=${GEOAPIFY_API_KEY}`,
          );
          if (response.ok) {
            const data = await response.json();
            if (data?.features?.length > 0) {
              const place = data.features[0].properties || {};
              setFormData((prev) => ({
                ...prev,
                streetArea: place.formatted || place.address_line2 || prev.streetArea,
                buildingName: place.name || prev.buildingName,
                areaName:
                  place.county || place.suburb || place.city || place.state || prev.areaName,
              }));
              return;
            }
          }
        } catch (geoErr) {
          console.debug("Geoapify reverse error, trying OSM fallback:", geoErr);
        }
      }
      const osmRes = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&addressdetails=1`,
      );
      if (osmRes.ok) {
        const osmData = await osmRes.json();
        const addr = osmData.address || {};
        const area =
          addr.suburb || addr.city || addr.town || addr.village || addr.county || addr.state || "";
        setFormData((prev) => ({
          ...prev,
          streetArea: osmData.display_name || addr.road || prev.streetArea,
          buildingName: addr.building || addr.amenity || addr.road || prev.buildingName,
          areaName: area || prev.areaName,
        }));
      }
    } catch (error) {
      console.error("Reverse geocoding error:", error);
    } finally {
      setAddressLoading(false);
    }
  }, []);

  const handleDetectLocation = async () => {
    try {
      setIsDetecting(true);

      if (
        location &&
        location.lat &&
        location.lon &&
        !isNaN(location.lat) &&
        !isNaN(location.lon)
      ) {
        const lat = Number(location.lat);
        const lon = Number(location.lon);
        setPosition([lat, lon]);
        await fetchAddressFromCoords(lat, lon);
        setShowSuggestions(false);
        glassToast("Current location detected.", "success");
        return;
      }
      if (!navigator.geolocation) {
        glassToast("Geolocation is not supported.", "error");
        return;
      }

      navigator.geolocation.getCurrentPosition(
        async (positionData) => {
          const lat = positionData.coords.latitude;
          const lon = positionData.coords.longitude;
          setPosition([lat, lon]);
          await fetchAddressFromCoords(lat, lon);
          setShowSuggestions(false);
          glassToast("Current location detected.", "success");
        },
        (error) => {
          console.error("Geolocation Error:", error);
          switch (error.code) {
            case error.PERMISSION_DENIED:
              glassToast("Location permission denied.", "error");
              break;

            case error.POSITION_UNAVAILABLE:
              glassToast("Location unavailable.", "error");
              break;

            case error.TIMEOUT:
              glassToast(
                "Location request timed out. Using saved location if available.",
                "error",
              );
              break;

            default:
              glassToast("Unable to get current location.", "error");
          }
        },
        {
          enableHighAccuracy: false,
          timeout: 30000,
          maximumAge: 60000,
        },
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

    const formattedAddress = props.formatted || props.display_name || "";
    const placeName = props.name || props.address_line1 || "";
    const area = props.suburb || props.city || props.county || props.state || "";

    setFormData((prev) => ({
      ...prev,
      streetArea: formattedAddress || prev.streetArea,
      buildingName: placeName || prev.buildingName,
      areaName: area || prev.areaName,
    }));
    setSearchQuery(formattedAddress || placeName);
    setSuggestions([]);
    setShowSuggestions(false);
  };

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
                trimmed,
              )}&limit=6&apiKey=${GEOAPIFY_API_KEY}`,
            );
            if (response.ok) {
              const result = await response.json();
              if (result.features?.length) {
                setSuggestions(result.features);
                return;
              }
            }
          } catch (geoErr) {
            console.debug("Geoapify autocomplete error, trying OSM fallback:", geoErr);
          }
        }

        const osmRes = await fetch(
          `https://nominatim.openstreetmap.org/search?format=geojson&q=${encodeURIComponent(
            trimmed,
          )}&limit=6&addressdetails=1`,
        );
        if (osmRes.ok) {
          const osmData = await osmRes.json();
          setSuggestions(osmData.features || []);
        } else {
          setSuggestions([]);
        }
      } catch (err) {
        console.error("Geocoding search error:", err);
        setSuggestions([]);
      } finally {
        setSearchLoading(false);
      }
    }, 300);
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
  const handleSearchSubmit = async (e) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) return;

    try {
      if (GEOAPIFY_API_KEY) {
        try {
          const response = await fetch(
            `https://api.geoapify.com/v1/geocode/search?text=${encodeURIComponent(
              trimmed,
            )}&apiKey=${GEOAPIFY_API_KEY}`,
          );
          if (response.ok) {
            const result = await response.json();
            if (result.features?.length) {
              applyPlace(result.features[0]);
              return;
            }
          }
        } catch (geoErr) {
          console.debug("Geoapify search submit error:", geoErr);
        }
      }

      const osmRes = await fetch(
        `https://nominatim.openstreetmap.org/search?format=geojson&q=${encodeURIComponent(
          trimmed,
        )}&limit=1`,
      );
      if (osmRes.ok) {
        const osmData = await osmRes.json();
        if (osmData.features?.length) {
          applyPlace(osmData.features[0]);
          return;
        }
      }

      glassToast("Location not found", "error");
    } catch (err) {
      console.error("Geocoding submit error:", err);
    }
  };

  useEffect(() => {
    const getAddress = async () => {
      try {
        const { data } = await axios.get(
          `${serverUrl}/api/delivery-address/${id}`,
          {
            withCredentials: true,
          },
        );

        if (data.success) {
          const address = data.address;
          setFormData({
            receiverName: address.receiverName || "",
            mobileNumber: address.mobileNumber || "",
            flatNo: address.flatNo || "",
            landmark: address.landmark || "",
            streetArea: address.streetArea || "",
            buildingName: address.buildingName || "",
            areaName: address.areaName || "",
            addressType: address.addressType || "Home",
            isDefault: Boolean(address.isDefault),
          });

          if (address.latitude && address.longitude) {
            const parsedLat = Number(address.latitude);
            const parsedLon = Number(address.longitude);
            if (!isNaN(parsedLat) && !isNaN(parsedLon)) {
              setPosition([parsedLat, parsedLon]);
            }
          }
          if (address.streetArea) {
            setSearchQuery(address.streetArea);
          }
          setIsEditing(true);
          setEditingId(address._id);
        }
      } catch (error) {
        console.error("Error fetching address details:", error);
      }
    };

    if (id) {
      getAddress();
    }
  }, [id]);

  const addressTypes = [
    { id: "Home", icon: FiHome, label: "Home" },
    { id: "Work", icon: FiBriefcase, label: "Work" },
    { id: "Other", icon: FiMapPin, label: "Other" },
  ];

  const handleSaveAddress = async (e) => {
    e.preventDefault();
    try {
      if (!lat || !lon) {
        return glassToast("Please select a location on the map.", "error");
      }

      const payload = {
        receiverName: formData.receiverName,
        mobileNumber: formData.mobileNumber,
        flatNo: formData.flatNo,
        landmark: formData.landmark,
        streetArea: formData.streetArea,
        buildingName: formData.buildingName,
        areaName: formData.areaName,
        addressType: formData.addressType,
        latitude: lat,
        longitude: lon,
        isDefault: formData.isDefault,
      };

      let data;

      const targetId = editingId || id;

      if (isEditing && targetId) {
        const res = await axios.put(
          `${serverUrl}/api/delivery-address/${targetId}`,
          payload,
          {
            withCredentials: true,
          },
        );
        data = res.data;
      } else {
        const res = await axios.post(
          `${serverUrl}/api/delivery-address`,
          payload,
          {
            withCredentials: true,
          },
        );
        data = res.data;
      }

      if (data.success) {
        glassToast(
          isEditing ? "Address updated successfully!" : "Address saved successfully!",
          "success",
        );
        navigate(-1);
      }
    } catch (error) {
      console.error("Save address error:", error);
      glassToast(
        error.response?.data?.message || "Failed to save address.",
        "error",
      );
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-[black] pb-28 lg:pb-12 font-sans text-gray-800 dark:text-zinc-100 transition-colors duration-200">
      <header className="sticky top-0 z-50 bg-white/90 dark:bg-[black]/90 backdrop-blur-md border-b border-gray-100 dark:border-zinc-800 pt-safe shadow-sm dark:shadow-none">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 sm:py-4 flex items-center justify-between">
          <div className="flex items-center gap-3 sm:gap-4">
            <button
              onClick={() => navigate(-1)}
              className="w-10 h-10 bg-gray-50 dark:bg-zinc-800 hover:bg-gray-100 dark:hover:bg-zinc-700 rounded-full flex items-center justify-center text-gray-700 dark:text-zinc-200 active:scale-90 transition-transform cursor-pointer"
            >
              <FiArrowLeft size={20} />
            </button>
            <div>
              <h1 className="font-extrabold text-gray-900 dark:text-white text-lg sm:text-xl leading-tight">
                {isEditing ? "Edit Delivery Address" : "Add Delivery Address"}
              </h1>
              <p className="text-xs text-gray-500 dark:text-zinc-400 font-medium">
                Pin your delivery location and confirm address details
              </p>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 lg:py-0">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          <div className="lg:col-span-6 xl:col-span-6 lg:sticky lg:top-18 space-y-4">
            <div className="relative" ref={searchWrapRef}>
              <form
                onSubmit={handleSearchSubmit}
                className="flex items-center gap-2 bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-2xl px-4 py-3 shadow-sm focus-within:ring-4 focus-within:ring-black/5 dark:focus-within:ring-white/5 focus-within:border-black dark:focus-within:border-zinc-500 transition-all"
              >
                <FiSearch className="text-gray-400 dark:text-zinc-500 shrink-0" size={18} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={handleSearchInputChange}
                  onFocus={() => setShowSuggestions(true)}
                  placeholder="Search area, street or landmark..."
                  className="flex-1 bg-transparent outline-none text-sm md:text-base font-medium placeholder:text-gray-400 dark:placeholder:text-zinc-500 text-gray-800 dark:text-zinc-100 min-w-0"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-gray-400 dark:text-zinc-400 hover:text-gray-600 dark:hover:text-zinc-200 hover:bg-gray-100 dark:hover:bg-zinc-800 transition shrink-0 cursor-pointer"
                  >
                    <FiX size={15} />
                  </button>
                )}
              </form>

              <AnimatePresence>
                {showSuggestions && (
                  <motion.div
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.15 }}
                    className="absolute left-0 right-0 mt-2 bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-2xl shadow-xl overflow-hidden z-[1100]"
                  >
                    <button
                      type="button"
                      onClick={handleDetectLocation}
                      className="w-full flex items-center gap-3 px-4 py-3.5 text-left hover:bg-gray-50 dark:hover:bg-zinc-800 transition border-b border-gray-100 dark:border-zinc-800 cursor-pointer"
                    >
                      <div className="w-8 h-8 rounded-xl bg-green-100 dark:bg-green-950/60 flex items-center justify-center shrink-0">
                        <FiNavigation className="text-green-600 dark:text-green-400" size={14} />
                      </div>
                      <span className="text-sm font-bold text-gray-800 dark:text-zinc-200">
                        Use my current location
                      </span>
                    </button>

                    {searchLoading && (
                      <div className="px-4 py-3.5 text-sm text-gray-400 dark:text-zinc-500 flex items-center gap-2">
                        <span className="w-4 h-4 rounded-full border-2 border-gray-300 dark:border-zinc-600 border-t-black dark:border-t-white animate-spin" />
                        Searching...
                      </div>
                    )}

                    {searchQuery.trim().length > 0 && searchQuery.trim().length < 3 && (
                      <div className="px-4 py-3 text-xs text-gray-400 dark:text-zinc-500">
                        Type at least 3 characters to search...
                      </div>
                    )}

                    {!searchLoading && searchQuery.trim().length >= 3 && suggestions.length === 0 && (
                      <div className="px-4 py-3.5 text-sm text-gray-400 dark:text-zinc-500">
                        No matches found
                      </div>
                    )}

                    {!searchLoading &&
                      suggestions.map((place) => {
                        const props = place.properties || {};
                        const title = props.name || props.formatted || props.display_name || "Location";
                        const subtitle = props.formatted || props.display_name || "";
                        const placeKey = props.place_id || `${place.geometry?.coordinates?.[0]}-${place.geometry?.coordinates?.[1]}`;
                        return (
                          <button
                            type="button"
                            key={placeKey}
                            onClick={() => applyPlace(place)}
                            className="w-full flex items-start gap-3 px-4 py-3.5 text-left hover:bg-gray-50 dark:hover:bg-zinc-800 transition border-b border-gray-100 dark:border-zinc-800 last:border-b-0 cursor-pointer"
                          >
                            <div className="w-8 h-8 rounded-xl bg-gray-100 dark:bg-zinc-800 flex items-center justify-center shrink-0 mt-0.5">
                              <FiMapPin className="text-gray-500 dark:text-zinc-400" size={14} />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-gray-800 dark:text-zinc-100 truncate">
                                {title}
                              </p>
                              <p className="text-xs text-gray-400 dark:text-zinc-500 line-clamp-1">
                                {subtitle}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="rounded-2xl border border-gray-200 dark:border-zinc-800 overflow-hidden relative shadow-sm bg-white dark:bg-zinc-900">
              <div className="h-64 sm:h-80 lg:h-[440px] w-full relative">
                <MapContainer
                  center={position}
                  zoom={16}
                  style={{ height: "100%", width: "100%" }}
                >
                  <TileLayer
                    attribution="&copy; OpenStreetMap contributors"
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  {!isNaN(lat) && !isNaN(lon) && (
                    <>
                      <MapUpdater lat={lat} lon={lon} />
                      <Marker
                        ref={markerRef}
                        position={[lat, lon]}
                        icon={customIcon}
                        draggable
                        eventHandlers={eventHandlers}
                      />
                    </>
                  )}
                </MapContainer>

                <AnimatePresence>
                  {!addressLoading && formData.buildingName && (
                    <motion.div
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.18 }}
                      className="absolute top-3 left-3 z-[1000] max-w-[75%] bg-white/95 dark:bg-zinc-900/95 backdrop-blur-sm rounded-xl px-3 py-2 shadow-lg border border-gray-100 dark:border-zinc-800"
                    >
                      <p className="text-xs font-bold text-gray-900 dark:text-white truncate">
                        {formData.buildingName}
                      </p>
                      {formData.areaName && (
                        <p className="text-[10px] text-gray-500 dark:text-zinc-400 truncate mt-0.5">
                          {formData.areaName}
                        </p>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>

                <button
                  type="button"
                  onClick={handleDetectLocation}
                  title="Detect Current Location"
                  className="absolute bottom-3 right-3 z-[1000] w-11 h-11 md:w-12 md:h-12 rounded-full bg-white dark:bg-zinc-900 shadow-lg border border-gray-100 dark:border-zinc-800 flex items-center justify-center hover:bg-gray-50 dark:hover:bg-zinc-800 active:scale-90 transition-all cursor-pointer"
                >
                  <FiCrosshair
                    size={20}
                    className={
                      isDetecting ? "animate-spin text-green-600" : "text-gray-700 dark:text-zinc-300"
                    }
                  />
                </button>
              </div>
            </div>

            <div className="bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-2xl p-4 shadow-sm flex items-start gap-3 md:gap-4 transition-colors">
              <div className="w-10 h-10 md:w-12 md:h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-150 dark:border-emerald-900/50 flex items-center justify-center shrink-0">
                <FiMapPin className="text-emerald-600 dark:text-emerald-400" size={20} />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-extrabold text-gray-900 dark:text-white text-sm md:text-base">
                  Delivery Location
                </h3>
                {addressLoading ? (
                  <div className="mt-2 space-y-2">
                    <div className="h-2 md:h-2.5 w-3/4 rounded-full bg-gray-200 dark:bg-zinc-700/60 animate-pulse" />
                    <div className="h-2 md:h-2.5 w-1/2 rounded-full bg-gray-200 dark:bg-zinc-700/60 animate-pulse" />
                  </div>
                ) : (
                  <>
                    <p className="text-sm md:text-base font-bold text-gray-900 dark:text-zinc-100 truncate mt-0.5">
                      {formData.buildingName || "Selected location"}
                    </p>
                    <p className="text-xs md:text-sm text-gray-500 dark:text-zinc-400 line-clamp-2 mt-0.5 md:mt-1 font-medium leading-relaxed">
                      {formData.areaName ||
                        formData.streetArea ||
                        "Drag the pin, search above, or use your current location"}
                    </p>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 xl:col-span-6">
            <form
              onSubmit={handleSaveAddress}
              className="bg-white dark:bg-zinc-900 rounded-3xl p-5 sm:p-6 lg:px-8 lg:py-4 space-y-6 sm:space-y-4 shadow-sm border border-gray-100 dark:border-zinc-800 transition-colors"
            >
              <div>
                <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-3">
                  Enter Address Details
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="md:col-span-2">
                    <label className="block mb-2 text-xs font-bold uppercase text-gray-500 dark:text-zinc-400">
                      Receiver Name
                    </label>

                    <input
                      type="text"
                      name="receiverName"
                      value={formData.receiverName}
                      onChange={handleChange}
                      placeholder="Enter Your Name"
                      className="w-full rounded-2xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 px-4 py-3.5 outline-none focus:bg-white dark:focus:bg-zinc-800 focus:ring-4 focus:ring-black/5 dark:focus:ring-white/5 focus:border-black dark:focus:border-zinc-400 text-gray-800 dark:text-zinc-100 placeholder:text-gray-400 dark:placeholder:text-zinc-500"
                      required
                    />
                  </div>
                  <div>
                    <label className="block mb-2 text-xs font-bold uppercase text-gray-500 dark:text-zinc-400">
                      Enter Phone Number
                    </label>

                    <input
                      type="tel"
                      name="mobileNumber"
                      value={formData.mobileNumber}
                      onChange={handleChange}
                      placeholder="9876543210"
                      maxLength={10}
                      className="w-full rounded-2xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 px-4 py-3.5 outline-none focus:bg-white dark:focus:bg-zinc-800 focus:ring-4 focus:ring-black/5 dark:focus:ring-white/5 focus:border-black dark:focus:border-zinc-400 text-gray-800 dark:text-zinc-100 placeholder:text-gray-400 dark:placeholder:text-zinc-500"
                      required
                    />
                  </div>

                  <div>
                    <label className="block mb-2 text-xs font-bold uppercase text-gray-500 dark:text-zinc-400">
                      Flat / House No.
                    </label>

                    <input
                      type="text"
                      name="flatNo"
                      value={formData.flatNo}
                      onChange={handleChange}
                      placeholder="Flat 4B"
                      className="w-full rounded-2xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 px-4 py-3.5 outline-none focus:bg-white dark:focus:bg-zinc-800 focus:ring-4 focus:ring-black/5 dark:focus:ring-white/5 focus:border-black dark:focus:border-zinc-400 text-gray-800 dark:text-zinc-100 placeholder:text-gray-400 dark:placeholder:text-zinc-500"
                      required
                    />
                  </div>

                  <div>
                    <label className="block mb-2 text-xs font-bold uppercase text-gray-500 dark:text-zinc-400">
                      Building Name
                    </label>

                    <input
                      type="text"
                      name="buildingName"
                      value={formData.buildingName}
                      onChange={handleChange}
                      placeholder="Building Name"
                      className="w-full rounded-2xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 px-4 py-3.5 outline-none focus:bg-white dark:focus:bg-zinc-800 focus:ring-4 focus:ring-black/5 dark:focus:ring-white/5 focus:border-black dark:focus:border-zinc-400 text-gray-800 dark:text-zinc-100 placeholder:text-gray-400 dark:placeholder:text-zinc-500"
                    />
                  </div>

                  <div>
                    <label className="block mb-2 text-xs font-bold uppercase text-gray-500 dark:text-zinc-400">
                      Area
                    </label>

                    <input
                      type="text"
                      name="areaName"
                      value={formData.areaName}
                      onChange={handleChange}
                      placeholder="Area"
                      className="w-full rounded-2xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 px-4 py-3.5 outline-none focus:bg-white dark:focus:bg-zinc-800 focus:ring-4 focus:ring-black/5 dark:focus:ring-white/5 focus:border-black dark:focus:border-zinc-400 text-gray-800 dark:text-zinc-100 placeholder:text-gray-400 dark:placeholder:text-zinc-500"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block mb-2 text-xs font-bold uppercase text-gray-500 dark:text-zinc-400">
                      Landmark
                    </label>

                    <input
                      type="text"
                      name="landmark"
                      value={formData.landmark}
                      onChange={handleChange}
                      placeholder="Near City Mall"
                      className="w-full rounded-2xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 px-4 py-3.5 outline-none focus:bg-white dark:focus:bg-zinc-800 focus:ring-4 focus:ring-black/5 dark:focus:ring-white/5 focus:border-black dark:focus:border-zinc-400 text-gray-800 dark:text-zinc-100 placeholder:text-gray-400 dark:placeholder:text-zinc-500"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block mb-2 text-xs font-bold uppercase text-gray-500 dark:text-zinc-400">
                      Street / Area / Locality
                    </label>

                    <textarea
                      rows={3}
                      name="streetArea"
                      value={formData.streetArea}
                      onChange={handleChange}
                      placeholder="Salt Lake Sector V"
                      className="w-full resize-none rounded-2xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 px-4 py-3.5 outline-none focus:bg-white dark:focus:bg-zinc-800 focus:ring-4 focus:ring-black/5 dark:focus:ring-white/5 focus:border-black dark:focus:border-zinc-400 text-gray-800 dark:text-zinc-100 placeholder:text-gray-400 dark:placeholder:text-zinc-500"
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="border-gray-100 dark:border-zinc-700 border-dotted border " />

              <div>
                <h3 className="font-bold text-gray-900 dark:text-white mb-4">Save Address As</h3>

                <div className="flex flex-wrap gap-3">
                  {addressTypes.map((type) => {
                    const Icon = type.icon;
                    const active = formData.addressType === type.id;

                    return (
                      <button
                        key={type.id}
                        type="button"
                        onClick={() =>
                          setFormData({
                            ...formData,
                            addressType: type.id,
                          })
                        }
                        className={`flex items-center gap-2 rounded-full px-5 py-3 border transition cursor-pointer ${active
                          ? "bg-black dark:bg-white text-white dark:text-black border-black dark:border-white shadow-sm"
                          : "bg-white dark:bg-zinc-900 border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-zinc-300 hover:bg-gray-50 dark:hover:bg-zinc-800"
                          }`}
                      >
                        <Icon size={16} />
                        {type.label}
                        {active && <FiCheck size={14} />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-gray-200 dark:border-zinc-800 bg-gray-50 dark:bg-zinc-800/50 p-4 flex items-center justify-between">
                <div>
                  <h4 className="font-semibold text-gray-900 dark:text-white">
                    Set as Default Address
                  </h4>
                  <p className="text-sm text-gray-500 dark:text-zinc-400">
                    This address will be selected automatically during checkout.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={formData.isDefault}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      isDefault: e.target.checked,
                    })
                  }
                  className="h-5 w-5 accent-black dark:accent-[#E23744] cursor-pointer"
                />
              </div>

              <div className="hidden lg:block pt-2">
                <button
                  type="submit"
                  className="w-full h-14 bg-emerald-500 hover:bg-emerald-600 text-white rounded-2xl font-bold text-lg flex items-center justify-center gap-2 active:scale-[0.98] transition-all shadow-xl shadow-green-600/30 cursor-pointer"
                >
                  {formData.addressType === "Home" ? (
                    <FiHome size={20} />
                  ) : formData.addressType === "Work" ? (
                    <FiBriefcase size={20} />
                  ) : (
                    <FiMapPin size={20} />
                  )}
                  {isEditing ? "Update Address" : "Save Address & Proceed"}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      <div className="lg:hidden fixed bottom-0 left-0 w-full z-50 flex justify-center pb-safe pointer-events-none p-3 sm:p-4">
        <div className="w-full max-w-lg bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border border-gray-100 dark:border-zinc-800 shadow-[0_-15px_40px_rgba(0,0,0,0.12)] rounded-2xl p-3 sm:p-4 pointer-events-auto">
          <button
            onClick={handleSaveAddress}
            className="w-full h-12 sm:h-14 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl font-bold text-base sm:text-lg flex items-center justify-center gap-2 active:scale-[0.98] transition-all shadow-lg shadow-green-600/25 cursor-pointer"
          >
            {formData.addressType === "Home" ? (
              <FiHome size={18} />
            ) : formData.addressType === "Work" ? (
              <FiBriefcase size={18} />
            ) : (
              <FiMapPin size={18} />
            )}
            {isEditing ? "Update Address" : "Save Address & Proceed"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default DeliveryAddressPage;
