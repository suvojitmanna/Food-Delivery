import { useEffect, useRef, useState } from "react";
import axios from "axios";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";
import {
  MapContainer,
  Marker,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
import {
  FiCamera,
  FiCrosshair,
  FiMapPin,
  FiPhone,
  FiSearch,
  FiShield,
  FiUser,
  FiX,
} from "react-icons/fi";
import { glassToast } from "../../config";
import EmailOtpVerifier from "../common/EmailOtpVerifier";
import { EMERGENCY_RELATIONS, GENDERS } from "./deliveryOnboardingConstants";

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

const DEFAULT_CENTER = { lat: 22.5726, lon: 88.3639 };
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

const RecenterMap = ({ lat, lon }) => {
  const map = useMap();
  useEffect(() => {
    if (lat && lon) {
      map.setView([lat, lon], 15, { animate: true });
    }
  }, [lat, lon, map]);
  return null;
};

const MapClickHandler = ({ onPick }) => {
  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
};

const PartnerPersonalStep = ({
  form,
  updateField,
  updateNestedField,
  verifiedEmail,
  onEmailVerified,
  profilePhotoFile,
  existingProfilePhoto,
  onSelectProfilePhoto,
  onClearProfilePhoto,
  onCoordsChange,
}) => {
  const [mapQuery, setMapQuery] = useState("");
  const [searchingLocation, setSearchingLocation] = useState(false);
  const [detectingGps, setDetectingGps] = useState(false);

  const [photoPreviewUrl, setPhotoPreviewUrl] = useState("");
  const lastObjectUrlRef = useRef("");

  useEffect(() => {
    return () => {
      if (lastObjectUrlRef.current) {
        URL.revokeObjectURL(lastObjectUrlRef.current);
      }
    };
  }, []);

  const effectivePhoto = photoPreviewUrl || existingProfilePhoto || "";

  const lat = Number(form.latitude) || DEFAULT_CENTER.lat;
  const lon = Number(form.longitude) || DEFAULT_CENTER.lon;

  const reverseFillAddress = async (pickLat, pickLon) => {
    const geoapifyKey = import.meta.env.VITE_GEOAPIKEY;
    try {
      if (geoapifyKey) {
        const { data } = await axios.get(
          "https://api.geoapify.com/v1/geocode/reverse",
          {
            params: { lat: pickLat, lon: pickLon, apiKey: geoapifyKey },
          }
        );
        const props = data?.features?.[0]?.properties;
        if (props) {
          if (!form.city && (props.city || props.county)) {
            updateField("city", props.city || props.county);
          }
          if (!form.state && props.state) {
            updateField("state", props.state);
          }
          if (!form.pincode && props.postcode) {
            updateField(
              "pincode",
              String(props.postcode).replace(/\D/g, "").slice(0, 6)
            );
          }
          if (!form.workZone && (props.suburb || props.neighbourhood)) {
            updateField("workZone", props.suburb || props.neighbourhood);
          }
          if (!form.address && props.formatted) {
            updateField("address", props.formatted);
          }
          return;
        }
      }
      const { data } = await axios.get(
        "https://nominatim.openstreetmap.org/reverse",
        {
          params: { format: "jsonv2", lat: pickLat, lon: pickLon },
        }
      );
      const addr = data?.address || {};
      if (!form.city && (addr.city || addr.town || addr.state_district)) {
        updateField("city", addr.city || addr.town || addr.state_district);
      }
      if (!form.state && addr.state) {
        updateField("state", addr.state);
      }
      if (!form.pincode && addr.postcode) {
        updateField(
          "pincode",
          String(addr.postcode).replace(/\D/g, "").slice(0, 6)
        );
      }
      if (!form.workZone && (addr.suburb || addr.neighbourhood)) {
        updateField("workZone", addr.suburb || addr.neighbourhood);
      }
      if (!form.address && data?.display_name) {
        updateField("address", data.display_name);
      }
    } catch (e){
      console.log("Error fetching reverse geocoding:", e);
    }
  };

  const handlePickCoordinates = (nextLat, nextLon) => {
    onCoordsChange?.(nextLat, nextLon);
    reverseFillAddress(nextLat, nextLon);
  };

  const handleSearchMap = async () => {
    const q = mapQuery.trim();
    if (!q) return;
    setSearchingLocation(true);
    try {
      const geoapifyKey = import.meta.env.VITE_GEOAPIKEY;
      if (geoapifyKey) {
        const { data } = await axios.get(
          "https://api.geoapify.com/v1/geocode/search",
          { params: { text: q, apiKey: geoapifyKey, limit: 1 } }
        );
        const feat = data?.features?.[0];
        if (feat?.geometry?.coordinates) {
          const [gLon, gLat] = feat.geometry.coordinates;
          onCoordsChange?.(gLat, gLon);
          const p = feat.properties || {};
          if (p.city || p.county) updateField("city", p.city || p.county);
          if (p.state) updateField("state", p.state);
          if (p.postcode) {
            updateField(
              "pincode",
              String(p.postcode).replace(/\D/g, "").slice(0, 6)
            );
          }
          if (p.suburb || p.neighbourhood) {
            updateField("workZone", p.suburb || p.neighbourhood);
          }
          if (p.formatted) updateField("address", p.formatted);
          glassToast("Work zone pinned on map", "success");
          return;
        }
      }

      const { data } = await axios.get(
        "https://nominatim.openstreetmap.org/search",
        { params: { format: "jsonv2", q, limit: 1 } }
      );
      const hit = Array.isArray(data) ? data[0] : null;
      if (hit) {
        const nLat = Number(hit.lat);
        const nLon = Number(hit.lon);
        onCoordsChange?.(nLat, nLon);
        await reverseFillAddress(nLat, nLon);
        glassToast("Work zone pinned on map", "success");
      } else {
        glassToast("No matching location found", "error");
      }
    } catch {
      glassToast("Location lookup failed", "error");
    } finally {
      setSearchingLocation(false);
    }
  };

  const handleDetectGps = () => {
    if (!navigator.geolocation) {
      glassToast("GPS is not supported in this browser", "error");
      return;
    }
    setDetectingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setDetectingGps(false);
        handlePickCoordinates(pos.coords.latitude, pos.coords.longitude);
        glassToast("Live GPS coordinates captured", "success");
      },
      () => {
        setDetectingGps(false);
        glassToast("Could not access GPS location", "error");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handlePhotoPick = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.type)) {
      glassToast("Please choose a JPG, PNG, or WebP photo", "error");
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      glassToast("Photo must be 5 MB or less", "error");
      return;
    }
    if (lastObjectUrlRef.current) {
      URL.revokeObjectURL(lastObjectUrlRef.current);
    }
    const nextUrl = URL.createObjectURL(file);
    lastObjectUrlRef.current = nextUrl;
    setPhotoPreviewUrl(nextUrl);
    onSelectProfilePhoto?.(file);
  };

  const handleClearPhoto = () => {
    if (lastObjectUrlRef.current) {
      URL.revokeObjectURL(lastObjectUrlRef.current);
      lastObjectUrlRef.current = "";
    }
    setPhotoPreviewUrl("");
    onClearProfilePhoto?.();
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-gray-100 dark:border-zinc-800 p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-100 dark:border-zinc-800">
          <div className="flex items-center gap-4">
            <div className="relative w-20 h-20 rounded-2xl overflow-hidden bg-rose-50 dark:bg-rose-950/30 border-2 border-dashed border-rose-200 dark:border-rose-900/50 flex items-center justify-center shrink-0">
              {effectivePhoto ? (
                <img
                  src={effectivePhoto}
                  alt="Rider Selfie"
                  className="w-full h-full object-cover"
                />
              ) : (
                <FiUser size={28} className="text-[#E23744]" />
              )}
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-[#E23744]">
                Rider Identity Photo
              </span>
              <h3 className="text-base font-black text-gray-900 dark:text-white">
                Partner Profile Selfie
              </h3>
              <p className="text-xs text-gray-500 dark:text-zinc-400">
                Clear front-facing photo (no helmet/sunglasses) shown to customers on delivery.
              </p>
              <div className="flex items-center gap-2 mt-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-bold cursor-pointer hover:opacity-90 transition">
                  <FiCamera size={13} />
                  <span>{effectivePhoto ? "Change Selfie" : "Upload Selfie"}</span>
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,.avif"
                    onChange={handlePhotoPick}
                    className="hidden"
                  />
                </label>
                {profilePhotoFile && (
                  <button
                    type="button"
                    onClick={handleClearPhoto}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 text-xs font-bold cursor-pointer"
                  >
                    <FiX size={12} /> Clear
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-bold text-gray-700 dark:text-zinc-300 block mb-1.5">
              Full Legal Name (As per Aadhaar) *
            </label>
            <input
              type="text"
              value={form.fullName}
              onChange={(e) => updateField("fullName", e.target.value)}
              placeholder="e.g. Rahul Sharma"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800/70 text-sm text-gray-900 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-gray-700 dark:text-zinc-300 block mb-1.5">
              Date of Birth (Must be 18+) *
            </label>
            <input
              type="date"
              value={form.dateOfBirth}
              onChange={(e) => updateField("dateOfBirth", e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800/70 text-sm text-gray-900 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-gray-700 dark:text-zinc-300 block mb-1.5">
              Gender *
            </label>
            <div className="grid grid-cols-3 gap-2">
              {GENDERS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => updateField("gender", g.id)}
                  className={`py-2.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    form.gender === g.id
                      ? "bg-[#E23744] text-white border-[#E23744]"
                      : "bg-gray-50 dark:bg-zinc-800 text-gray-700 dark:text-zinc-300 border-gray-200 dark:border-zinc-700"
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-gray-700 dark:text-zinc-300 block mb-1.5">
              Primary Mobile Number *
            </label>
            <div className="flex">
              <span className="px-3 py-2.5 rounded-l-xl border border-r-0 border-gray-200 dark:border-zinc-700 bg-gray-100 dark:bg-zinc-800 text-xs font-bold text-gray-500 flex items-center">
                +91
              </span>
              <input
                type="tel"
                maxLength={10}
                value={form.mobile}
                onChange={(e) =>
                  updateField("mobile", e.target.value.replace(/\D/g, ""))
                }
                placeholder="10-digit mobile"
                className="flex-1 min-w-0 px-3.5 py-2.5 rounded-r-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800/70 text-sm font-bold tabular-nums text-gray-900 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-gray-700 dark:text-zinc-300 block mb-1.5">
              Alternate Mobile (Optional)
            </label>
            <div className="flex">
              <span className="px-3 py-2.5 rounded-l-xl border border-r-0 border-gray-200 dark:border-zinc-700 bg-gray-100 dark:bg-zinc-800 text-xs font-bold text-gray-500 flex items-center">
                +91
              </span>
              <input
                type="tel"
                maxLength={10}
                value={form.alternateMobile}
                onChange={(e) =>
                  updateField(
                    "alternateMobile",
                    e.target.value.replace(/\D/g, "")
                  )
                }
                placeholder="Optional backup number"
                className="flex-1 min-w-0 px-3.5 py-2.5 rounded-r-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800/70 text-sm tabular-nums text-gray-900 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
              />
            </div>
          </div>

          <div>
            <EmailOtpVerifier
              email={form.contactEmail}
              onEmailChange={(val) => updateField("contactEmail", val)}
              verifiedEmail={verifiedEmail}
              onVerified={onEmailVerified}
              label="Contact Email (OTP Verified)"
              required
            />
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-gray-100 dark:border-zinc-800 p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <FiShield className="text-[#E23744]" size={18} />
          <div>
            <h3 className="text-base font-black text-gray-900 dark:text-white">
              Emergency / SOS Contact
            </h3>
            <p className="text-xs text-gray-500 dark:text-zinc-400">
              Used only during medical or road safety emergencies while on duty.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="text-xs font-bold text-gray-700 dark:text-zinc-300 block mb-1.5">
              Contact Person Name *
            </label>
            <input
              type="text"
              value={form.emergencyContact.name}
              onChange={(e) =>
                updateNestedField("emergencyContact", "name", e.target.value)
              }
              placeholder="e.g. Rajesh Sharma"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800/70 text-sm text-gray-900 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-gray-700 dark:text-zinc-300 block mb-1.5">
              Relationship *
            </label>
            <select
              value={form.emergencyContact.relation}
              onChange={(e) =>
                updateNestedField(
                  "emergencyContact",
                  "relation",
                  e.target.value
                )
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800/70 text-sm font-semibold text-gray-900 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
            >
              {EMERGENCY_RELATIONS.map((rel) => (
                <option key={rel} value={rel}>
                  {rel}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-gray-700 dark:text-zinc-300 block mb-1.5">
              Emergency Mobile Number *
            </label>
            <div className="flex">
              <span className="px-3 py-2.5 rounded-l-xl border border-r-0 border-gray-200 dark:border-zinc-700 bg-gray-100 dark:bg-zinc-800 text-xs font-bold text-gray-500 flex items-center">
                <FiPhone size={12} />
              </span>
              <input
                type="tel"
                maxLength={10}
                value={form.emergencyContact.phone}
                onChange={(e) =>
                  updateNestedField(
                    "emergencyContact",
                    "phone",
                    e.target.value.replace(/\D/g, "")
                  )
                }
                placeholder="10-digit SOS phone"
                className="flex-1 min-w-0 px-3.5 py-2.5 rounded-r-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800/70 text-sm font-bold tabular-nums text-gray-900 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-gray-100 dark:border-zinc-800 p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FiMapPin className="text-[#E23744]" size={18} />
            <div>
              <h3 className="text-base font-black text-gray-900 dark:text-white">
                Residential Address & Delivery Work Zone
              </h3>
              <p className="text-xs text-gray-500 dark:text-zinc-400">
                Pin your preferred riding hub on the map and confirm your current address.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={detectingGps}
            onClick={handleDetectGps}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-900/40 text-xs font-bold hover:bg-indigo-100 cursor-pointer shrink-0 transition"
          >
            <FiCrosshair size={14} />
            <span>{detectingGps ? "Detecting GPS..." : "Detect My GPS"}</span>
          </button>
        </div>

        <div className="flex gap-2">
          <div className="relative flex-1">
            <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={mapQuery}
              onChange={(e) => setMapQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleSearchMap();
                }
              }}
              placeholder="Search neighborhood, area, or city to pin work zone..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800/70 text-xs sm:text-sm text-gray-900 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
            />
          </div>
          <button
            type="button"
            disabled={searchingLocation}
            onClick={handleSearchMap}
            className="px-4 py-2.5 rounded-xl bg-gray-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-bold hover:opacity-90 cursor-pointer shrink-0"
          >
            {searchingLocation ? "Pinning..." : "Pin Area"}
          </button>
        </div>

        <div className="h-56 rounded-2xl overflow-hidden border border-gray-200 dark:border-zinc-800 z-0 relative">
          <MapContainer
            center={[lat, lon]}
            zoom={15}
            style={{ width: "100%", height: "100%" }}
          >
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            <RecenterMap lat={lat} lon={lon} />
            <MapClickHandler onPick={handlePickCoordinates} />
            <Marker
              draggable
              position={[lat, lon]}
              eventHandlers={{
                dragend: (e) => {
                  const pos = e.target.getLatLng();
                  handlePickCoordinates(pos.lat, pos.lng);
                },
              }}
            />
          </MapContainer>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="text-xs font-bold text-gray-700 dark:text-zinc-300 block mb-1.5">
              Preferred Work Zone / Hub
            </label>
            <input
              type="text"
              value={form.workZone}
              onChange={(e) => updateField("workZone", e.target.value)}
              placeholder="e.g. Salt Lake Sector V"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800/70 text-sm text-gray-900 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-gray-700 dark:text-zinc-300 block mb-1.5">
              City *
            </label>
            <input
              type="text"
              value={form.city}
              onChange={(e) => updateField("city", e.target.value)}
              placeholder="e.g. Kolkata"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800/70 text-sm text-gray-900 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-gray-700 dark:text-zinc-300 block mb-1.5">
              State *
            </label>
            <input
              type="text"
              value={form.state}
              onChange={(e) => updateField("state", e.target.value)}
              placeholder="e.g. West Bengal"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800/70 text-sm text-gray-900 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-gray-700 dark:text-zinc-300 block mb-1.5">
              Pincode *
            </label>
            <input
              type="text"
              maxLength={6}
              value={form.pincode}
              onChange={(e) =>
                updateField("pincode", e.target.value.replace(/\D/g, ""))
              }
              placeholder="6-digit pincode"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800/70 text-sm font-bold tabular-nums text-gray-900 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-4">
            <label className="text-xs font-bold text-gray-700 dark:text-zinc-300 block mb-1.5">
              Complete Current Residential Address *
            </label>
            <textarea
              rows={2}
              value={form.address}
              onChange={(e) => updateField("address", e.target.value)}
              placeholder="House/Flat No., Street, Landmark..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800/70 text-sm text-gray-900 dark:text-zinc-100 focus:outline-none focus:border-[#E23744] resize-none"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default PartnerPersonalStep;
