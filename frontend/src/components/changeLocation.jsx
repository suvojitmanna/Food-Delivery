import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaArrowLeft, FaXmark } from "react-icons/fa6";
import { FiCrosshair, FiMapPin, FiNavigation } from "react-icons/fi";
import { IoSearch } from "react-icons/io5";
import { AnimatePresence, motion } from "framer-motion";
import L from "leaflet";
import { MapContainer, Marker, TileLayer, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";

const DEFAULT_LOCATION = {
  latitude: 22.5726,
  longitude: 88.3639,
};

const GEOAPIFY_KEY = import.meta.env.VITE_GEO_API_KEY;

const customIcon = new L.Icon({
  iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

const MapUpdater = ({ lat, lon }) => {
  const map = useMap();

  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 200);
    return () => clearTimeout(timer);
  }, [map]);

  useEffect(() => {
    if (
      typeof lat === "number" &&
      typeof lon === "number" &&
      !Number.isNaN(lat) &&
      !Number.isNaN(lon)
    ) {
      map.flyTo([lat, lon], 16, {
        duration: 0.8,
      });
      map.invalidateSize();
    }
  }, [lat, lon, map]);

  return null;
};

const ChangeLocation = () => {
  const navigate = useNavigate();
  const markerRef = useRef(null);
  const searchWrapRef = useRef(null);

  const [initialSavedLocation] = useState(() => {
    try {
      const saved = localStorage.getItem("selectedLocation");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [lat, setLat] = useState(() =>
    initialSavedLocation?.latitude != null
      ? Number(initialSavedLocation.latitude)
      : DEFAULT_LOCATION.latitude,
  );
  const [lon, setLon] = useState(() =>
    initialSavedLocation?.longitude != null
      ? Number(initialSavedLocation.longitude)
      : DEFAULT_LOCATION.longitude,
  );
  const [searchQuery, setSearchQuery] = useState(
    () => initialSavedLocation?.address || "",
  );
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [addressLoading, setAddressLoading] = useState(false);
  const [isDetecting, setIsDetecting] = useState(false);
  const [formData, setFormData] = useState(() => ({
    buildingName: initialSavedLocation?.buildingName || "",
    areaName: initialSavedLocation?.areaName || "",
    streetArea: initialSavedLocation?.streetArea || "",
    city: initialSavedLocation?.city || "",
    state: initialSavedLocation?.state || "",
    country: initialSavedLocation?.country || "",
    address: initialSavedLocation?.address || "",
    latitude:
      initialSavedLocation?.latitude != null
        ? Number(initialSavedLocation.latitude)
        : DEFAULT_LOCATION.latitude,
    longitude:
      initialSavedLocation?.longitude != null
        ? Number(initialSavedLocation.longitude)
        : DEFAULT_LOCATION.longitude,
  }));

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const reverseGeocode = useCallback(async (latitude, longitude) => {
    try {
      setAddressLoading(true);
      if (!GEOAPIFY_KEY) {
        return;
      }

      const response = await fetch(
        `https://api.geoapify.com/v1/geocode/reverse?lat=${latitude}&lon=${longitude}&apiKey=${GEOAPIFY_KEY}`,
      );
      const data = await response.json();
      if (!response.ok) {
        try {
          const osmRes = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`,
          );
          const osmData = await osmRes.json();
          if (osmData?.address) {
            const osmAddr = osmData.address;
            const detectedCity =
              osmAddr.city ||
              osmAddr.town ||
              osmAddr.village ||
              osmAddr.municipality ||
              osmAddr.county ||
              "";
            const formatted = osmData.display_name || "";
            setFormData((prev) => ({
              ...prev,
              buildingName: osmAddr.road || detectedCity || "Selected location",
              areaName:
                [osmAddr.suburb, osmAddr.district].filter(Boolean).join(", ") ||
                "",
              streetArea: osmAddr.road || osmAddr.suburb || "",
              city: detectedCity,
              state: osmAddr.state || "",
              country: osmAddr.country || "",
              address: formatted,
              latitude,
              longitude,
            }));
            setSearchQuery(formatted);
          }
        } catch (osmError) {
          console.debug("OSM reverse geocoding fallback error:", osmError);
        }
        return;
      }

      const place = data?.features?.[0];
      if (!place) {
        return;
      }

      const properties = place.properties || {};
      const city =
        properties.city ||
        properties.town ||
        properties.village ||
        properties.municipality ||
        properties.county ||
        "";
      const state = properties.state || "";
      const country = properties.country || "";
      const formatted = properties.formatted || "";

      setFormData((prev) => ({
        ...prev,
        buildingName:
          properties.name ||
          properties.address_line1 ||
          city ||
          "Selected location",
        areaName:
          properties.address_line2 ||
          properties.suburb ||
          properties.district ||
          "",
        streetArea:
          properties.street ||
          properties.suburb ||
          properties.district ||
          "",
        city,
        state,
        country,
        address: formatted,
        latitude,
        longitude,
      }));

      setSearchQuery(formatted);
    } catch (error) {
      console.debug("Reverse geocode error:", error);
    } finally {
      setAddressLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!searchQuery.trim()) {
      const resetTimer = setTimeout(() => setSuggestions([]), 0);
      return () => clearTimeout(resetTimer);
    }

    const timer = setTimeout(async () => {
      try {
        setSearchLoading(true);
        const response = await fetch(
          `https://api.geoapify.com/v1/geocode/search?text=${encodeURIComponent(
            searchQuery,
          )}&limit=6&filter=countrycode:in&apiKey=${GEOAPIFY_KEY}`,
        );

        if (!response.ok) {
          throw new Error("Search failed");
        }
        const data = await response.json();
        setSuggestions(data?.features || []);
        setShowSuggestions(true);
      } catch {
        setSuggestions([]);
      } finally {
        setSearchLoading(false);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const applyPlace = async (place) => {
    try {
      const coordinates = place?.geometry?.coordinates;
      if (!coordinates || coordinates.length < 2) {
        return;
      }
      const [longitude, latitude] = coordinates;
      setLat(latitude);
      setLon(longitude);
      const properties = place.properties || {};

      const city =
        properties.city ||
        properties.town ||
        properties.village ||
        properties.municipality ||
        properties.county ||
        "";
      const state = properties.state || "";
      const country = properties.country || "";
      const formatted = properties.formatted || "";
      setFormData({
        buildingName:
          properties.name ||
          properties.address_line1 ||
          city ||
          "Selected location",
        areaName:
          properties.address_line2 ||
          properties.suburb ||
          properties.district ||
          "",
        streetArea:
          properties.street ||
          properties.suburb ||
          properties.district ||
          "",
        city,
        state,
        country,
        address: formatted,
        latitude,
        longitude,
      });

      setSearchQuery(formatted);
      setShowSuggestions(false);
    } catch (error) {
      console.debug("Suggestion selection error:", error);
    }
  };

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by your browser.");
      return;
    }

    setIsDetecting(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const latitude = position.coords.latitude;
        const longitude = position.coords.longitude;
        setLat(latitude);
        setLon(longitude);
        try {
          await reverseGeocode(latitude, longitude);
          setShowSuggestions(false);
        } catch (error) {
          console.debug("Detect location reverse geocode error:", error);
        } finally {
          setIsDetecting(false);
        }
      },
      (error) => {
        setIsDetecting(false);
        if (error.code === 1) {
          alert("Location permission denied. Please allow location access in your browser settings.");
        } else if (error.code === 2) {
          alert("Location unavailable. Please check your device GPS/network location.");
        } else if (error.code === 3) {
          alert("Location timed out. Please try again.");
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 30000,
      },
    );
  };

  const handleMarkerDragEnd = async () => {
    const marker = markerRef.current;
    if (!marker) return;
    const position = marker.getLatLng();
    const newLat = position.lat;
    const newLon = position.lng;
    setLat(newLat);
    setLon(newLon);
    await reverseGeocode(newLat, newLon);
  };

  const eventHandlers = {
    dragend: handleMarkerDragEnd,
  };

  const handleConfirmLocation = () => {
    if (formData.latitude == null || formData.longitude == null) {
      return;
    }
    const locationData = {
      city: formData.city || "",
      state: formData.state || "",
      country: formData.country || "",
      address: formData.address || "",
      buildingName: formData.buildingName || "",
      areaName: formData.areaName || "",
      streetArea: formData.streetArea || "",
      latitude: Number(formData.latitude),
      longitude: Number(formData.longitude),
    };
    localStorage.setItem("selectedLocation", JSON.stringify(locationData));
    window.dispatchEvent(
      new CustomEvent("locationChanged", {
        detail: locationData,
      }),
    );
    navigate(-1);
  };

  useEffect(() => {
    if (initialSavedLocation) return;

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const latitude = pos.coords.latitude;
          const longitude = pos.coords.longitude;
          setLat(latitude);
          setLon(longitude);
          await reverseGeocode(latitude, longitude);
        },
        () => {
          setTimeout(() => {
            reverseGeocode(DEFAULT_LOCATION.latitude, DEFAULT_LOCATION.longitude);
          }, 0);
        },
        { enableHighAccuracy: true, timeout: 6000 },
      );
    } else {
      setTimeout(() => {
        reverseGeocode(DEFAULT_LOCATION.latitude, DEFAULT_LOCATION.longitude);
      }, 0);
    }
  }, [initialSavedLocation, reverseGeocode]);

  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#0c0c0e] text-slate-800 dark:text-zinc-100 pb-12 transition-colors duration-200">
      <header className="sticky top-0 z-[1200] bg-white/90 dark:bg-[#0c0c0e]/90 backdrop-blur-md border-b border-gray-100 dark:border-zinc-800 shadow-sm dark:shadow-none">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="w-10 h-10 rounded-full flex items-center justify-center bg-gray-50 dark:bg-zinc-800 hover:bg-gray-100 dark:hover:bg-zinc-700 text-gray-700 dark:text-zinc-200 transition active:scale-95 cursor-pointer"
            >
              <FaArrowLeft />
            </button>
            <div>
              <h1 className="font-extrabold text-gray-900 dark:text-white text-lg sm:text-xl leading-tight">
                Change address
              </h1>
              <p className="text-xs text-gray-400 dark:text-zinc-500 font-medium">
                Choose where you want your food delivered
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-0">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          <div className="lg:col-span-7 xl:col-span-7 lg:sticky lg:top-24 space-y-4">
            <div className="relative" ref={searchWrapRef}>
              <div className="bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-2xl shadow-sm flex items-center gap-3 px-4 h-14 focus-within:ring-2 focus-within:ring-[#ff4d2d]/30 focus-within:border-[#ff4d2d] transition-all">
                <IoSearch size={21} className="text-gray-400 dark:text-zinc-500 shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setShowSuggestions(true);
                  }}
                  onFocus={() => setShowSuggestions(true)}
                  placeholder="Search area, city, street..."
                  className="flex-1 outline-none bg-transparent text-sm text-gray-800 dark:text-zinc-100 placeholder:text-gray-400 dark:placeholder:text-zinc-500"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setSuggestions([]);
                    }}
                    className="w-8 h-8 rounded-full hover:bg-gray-100 dark:hover:bg-zinc-800 flex items-center justify-center cursor-pointer transition"
                  >
                    <FaXmark className="text-gray-400 dark:text-zinc-400" />
                  </button>
                )}
              </div>

              <AnimatePresence>
                {showSuggestions && (
                  <motion.div
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    className="absolute left-0 right-0 mt-2 bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-2xl shadow-xl overflow-hidden z-[1300] max-h-80 overflow-y-auto"
                  >
                    <button
                      type="button"
                      onClick={handleDetectLocation}
                      className="w-full flex items-center gap-3 px-4 py-3.5 text-left hover:bg-gray-50 dark:hover:bg-zinc-800 transition border-b border-gray-100 dark:border-zinc-800 cursor-pointer"
                    >
                      <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 flex items-center justify-center shrink-0">
                        <FiNavigation className={isDetecting ? "animate-spin text-[#ff4d2d]" : "text-emerald-600 dark:text-emerald-400"} />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-gray-800 dark:text-zinc-100">
                          Use my current location
                        </p>
                        <p className="text-xs text-gray-400 dark:text-zinc-500">
                          Detect your current position
                        </p>
                      </div>
                    </button>
                    {searchLoading && (
                      <div className="px-4 py-4 flex items-center gap-2 text-sm text-gray-400 dark:text-zinc-500">
                        <span className="w-4 h-4 rounded-full border-2 border-gray-300 dark:border-zinc-600 border-t-black dark:border-t-white animate-spin" />
                        Searching...
                      </div>
                    )}
                    {!searchLoading && searchQuery && suggestions.length === 0 && (
                      <div className="px-4 py-4 text-sm text-gray-400 dark:text-zinc-500">
                        No matches found
                      </div>
                    )}
                    {!searchLoading &&
                      suggestions.map((place) => (
                        <button
                          type="button"
                          key={
                            place.properties?.place_id ||
                            `${place.geometry.coordinates[0]}-${place.geometry.coordinates[1]}`
                          }
                          onClick={() => applyPlace(place)}
                          className="w-full flex items-start gap-3 px-4 py-3.5 text-left hover:bg-gray-50 dark:hover:bg-zinc-800 transition border-b border-gray-100 dark:border-zinc-800 last:border-b-0 cursor-pointer"
                        >
                          <div className="w-9 h-9 rounded-xl bg-gray-100 dark:bg-zinc-800 flex items-center justify-center shrink-0">
                            <FiMapPin className="text-gray-500 dark:text-zinc-400" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-gray-800 dark:text-zinc-100 truncate">
                              {place.properties?.name ||
                                place.properties?.formatted}
                            </p>
                            <p className="text-xs text-gray-400 dark:text-zinc-500 line-clamp-2 mt-0.5">
                              {place.properties?.formatted}
                            </p>
                          </div>
                        </button>
                      ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="rounded-3xl overflow-hidden border border-gray-200 dark:border-zinc-800 shadow-sm relative bg-gray-100 dark:bg-zinc-900">
              <div className="h-[380px] sm:h-[450px] lg:h-[520px] w-full">
                <MapContainer
                  center={[lat, lon]}
                  zoom={16}
                  style={{ height: "100%", width: "100%" }}
                >
                  <TileLayer
                    attribution="&copy; OpenStreetMap contributors"
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  <MapUpdater lat={lat} lon={lon} />
                  {!Number.isNaN(lat) && !Number.isNaN(lon) && (
                    <Marker
                      ref={markerRef}
                      position={[lat, lon]}
                      icon={customIcon}
                      draggable={true}
                      eventHandlers={eventHandlers}
                    />
                  )}
                </MapContainer>

                <div className="absolute top-4 left-4 z-[1000] bg-white/90 dark:bg-zinc-900/90 backdrop-blur-md px-3 py-1.5 rounded-full shadow-sm border border-gray-200 dark:border-zinc-800 text-xs font-semibold text-gray-700 dark:text-zinc-200 pointer-events-none flex items-center gap-1.5">
                  <FiMapPin className="text-[#ff4d2d]" size={13} />
                  <span>Drag marker to adjust location</span>
                </div>

                <button
                  type="button"
                  onClick={handleDetectLocation}
                  className="absolute bottom-4 right-4 z-[1000] w-12 h-12 rounded-full bg-white dark:bg-zinc-900 shadow-xl border border-gray-100 dark:border-zinc-800 flex items-center justify-center hover:bg-gray-50 dark:hover:bg-zinc-800 active:scale-90 transition cursor-pointer"
                  title="Detect my location"
                >
                  <FiCrosshair size={21} className={isDetecting ? "animate-spin text-green-600" : "text-gray-700 dark:text-zinc-200"} />
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 xl:col-span-5 space-y-5">
            <div className="bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-3xl p-5 sm:p-6 shadow-sm space-y-5">
              <div className="flex items-start gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 flex items-center justify-center shrink-0">
                  <FiMapPin className="text-emerald-600 dark:text-emerald-400" size={22} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
                    Delivery location
                  </p>
                  {addressLoading ? (
                    <div className="mt-3 space-y-2">
                      <div className="h-4 w-3/4 rounded-full bg-gray-200 dark:bg-zinc-800 animate-pulse" />
                      <div className="h-3 w-1/2 rounded-full bg-gray-200 dark:bg-zinc-800 animate-pulse" />
                    </div>
                  ) : (
                    <>
                      <h2 className="text-lg font-bold text-gray-900 dark:text-white mt-1 leading-snug">
                        {formData.city || "Selected location"}
                      </h2>
                      <p className="text-sm text-gray-500 dark:text-zinc-400 mt-1 leading-relaxed">
                        {formData.address || "Move the pin or search for a location"}
                      </p>
                    </>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={handleDetectLocation}
                disabled={isDetecting}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-dashed border-gray-200 dark:border-zinc-700 hover:border-emerald-500 dark:hover:border-emerald-500/50 hover:bg-emerald-50/40 dark:hover:bg-emerald-500/10 text-gray-700 dark:text-zinc-300 hover:text-emerald-600 dark:hover:text-emerald-400 text-sm font-semibold transition cursor-pointer"
              >
                <FiNavigation className={isDetecting ? "animate-spin text-[#ff4d2d]" : "text-emerald-600 dark:text-emerald-400"} size={15} />
                <span>{isDetecting ? "Detecting location..." : "Use current location"}</span>
              </button>

              <div className="pt-4 border-t border-gray-100 dark:border-zinc-800">
                <p className="text-[11px] uppercase font-bold text-gray-400 dark:text-zinc-500 mb-2.5">
                  Coordinates
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-gray-50 dark:bg-zinc-800/70 rounded-xl p-3 border border-gray-100 dark:border-zinc-700/60">
                    <p className="text-[10px] uppercase font-bold text-gray-400 dark:text-zinc-400">
                      Latitude
                    </p>
                    <p className="text-xs font-semibold text-gray-700 dark:text-zinc-200 mt-1 font-mono">
                      {Number(lat).toFixed(6)}
                    </p>
                  </div>
                  <div className="bg-gray-50 dark:bg-zinc-800/70 rounded-xl p-3 border border-gray-100 dark:border-zinc-700/60">
                    <p className="text-[10px] uppercase font-bold text-gray-400 dark:text-zinc-400">
                      Longitude
                    </p>
                    <p className="text-xs font-semibold text-gray-700 dark:text-zinc-200 mt-1 font-mono">
                      {Number(lon).toFixed(6)}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleConfirmLocation}
              disabled={addressLoading || isDetecting || !formData.latitude || !formData.longitude}
              className="w-full h-14 rounded-2xl bg-[#ff4d2d] hover:bg-[#ef4023] text-white font-bold text-base shadow-lg shadow-orange-200 dark:shadow-none transition-all active:scale-[0.99] disabled:bg-gray-300 dark:disabled:bg-zinc-800 disabled:shadow-none disabled:cursor-not-allowed cursor-pointer flex items-center justify-center gap-2"
            >
              {addressLoading ? (
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                  <span>Fetching address...</span>
                </div>
              ) : (
                "Confirm location"
              )}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};

export default ChangeLocation;
