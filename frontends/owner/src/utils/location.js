export const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const nLat1 = Number(lat1);
  const nLon1 = Number(lon1);
  const nLat2 = Number(lat2);
  const nLon2 = Number(lon2);

  if (
    !Number.isFinite(nLat1) ||
    !Number.isFinite(nLon1) ||
    !Number.isFinite(nLat2) ||
    !Number.isFinite(nLon2)
  ) {
    return null;
  }

  if (
    (Math.abs(nLat1) < 0.0001 && Math.abs(nLon1) < 0.0001) ||
    (Math.abs(nLat2) < 0.0001 && Math.abs(nLon2) < 0.0001)
  ) {
    return null;
  }

  const R = 6371;
  const dLat = (nLat2 - nLat1) * (Math.PI / 180);
  const dLon = (nLon2 - nLon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(nLat1 * (Math.PI / 180)) *
      Math.cos(nLat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

const saveSelectedLocation = (locationData) => {
  if (!locationData) return null;

  const lat = Number(locationData.latitude ?? locationData.lat ?? locationData.coordinates?.[1]);
  const lng = Number(locationData.longitude ?? locationData.lon ?? locationData.lng ?? locationData.coordinates?.[0]);

  const normalized = {
    city: locationData.city || "",
    state: locationData.state || "",
    country: locationData.country || "",
    address: locationData.address || locationData.formatted || "",
    buildingName: locationData.buildingName || locationData.name || locationData.address_line1 || "Selected location",
    areaName: locationData.areaName || locationData.address_line2 || locationData.suburb || "",
    streetArea: locationData.streetArea || locationData.road || locationData.street || "",
    latitude: lat,
    longitude: lng,
    coordinates: [lng, lat],
  };

  try {
    localStorage.setItem("selectedLocation", JSON.stringify(normalized));
  } catch (err) {
    console.error("Failed to save selectedLocation in localStorage:", err);
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("locationChanged", {
        detail: normalized,
      })
    );
  }

  return normalized;
};

const reverseGeocodeCoordinates = async (latitude, longitude, apiKey) => {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    throw new Error("Invalid latitude or longitude provided.");
  }

  if (apiKey) {
    try {
      const response = await fetch(
        `https://api.geoapify.com/v1/geocode/reverse?lat=${latitude}&lon=${longitude}&apiKey=${apiKey}`
      );
      if (response.ok) {
        const data = await response.json();
        const place = data?.features?.[0];
        if (place) {
          const props = place.properties || {};
          const city =
            props.city ||
            props.town ||
            props.village ||
            props.municipality ||
            props.county ||
            "";
          return {
            city,
            state: props.state || "",
            country: props.country || "",
            address: props.formatted || "",
            buildingName: props.name || props.address_line1 || city || "Current Location",
            areaName: props.address_line2 || props.suburb || props.district || "",
            streetArea: props.street || props.suburb || "",
            latitude,
            longitude,
            coordinates: [longitude, latitude],
          };
        }
      }
    } catch (geoErr) {
      console.debug("Geoapify reverse geocode failed, attempting OSM fallback:", geoErr);
    }
  }

  const osmRes = await fetch(
    `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`
  );
  if (!osmRes.ok) {
    throw new Error("Failed to resolve address from coordinates.");
  }

  const osmData = await osmRes.json();
  const osmAddr = osmData?.address || {};
  const detectedCity =
    osmAddr.city ||
    osmAddr.town ||
    osmAddr.village ||
    osmAddr.municipality ||
    osmAddr.county ||
    osmAddr.state_district ||
    "";

  return {
    city: detectedCity,
    state: osmAddr.state || "",
    country: osmAddr.country || "",
    address: osmData?.display_name || "",
    buildingName: osmAddr.road || detectedCity || "Current Location",
    areaName: [osmAddr.suburb, osmAddr.district].filter(Boolean).join(", ") || "",
    streetArea: osmAddr.road || osmAddr.suburb || "",
    latitude,
    longitude,
    coordinates: [longitude, latitude],
  };
};

export const detectCurrentGPSLocation = async (apiKey) => {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      return reject(new Error("Geolocation is not supported by your browser."));
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const latitude = pos.coords.latitude;
          const longitude = pos.coords.longitude;
          const addressData = await reverseGeocodeCoordinates(latitude, longitude, apiKey);
          const saved = saveSelectedLocation(addressData);
          resolve(saved);
        } catch (err) {
          reject(err);
        }
      },
      (geoError) => {
        let msg = "Failed to detect GPS location.";
        if (geoError.code === 1) {
          msg = "Location permission denied. Please allow location access in your browser.";
        } else if (geoError.code === 2) {
          msg = "GPS location unavailable. Please check your device location settings.";
        } else if (geoError.code === 3) {
          msg = "GPS location request timed out. Please try again.";
        }
        reject(new Error(msg));
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 30000,
      }
    );
  });
};
