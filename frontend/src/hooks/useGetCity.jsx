import { useEffect } from "react";
import axios from "axios";
import { useDispatch } from "react-redux";
import { setCity } from "../redux/userSlice";
import { setAddress, setLocation } from "../redux/mapSlice";

const useGetCity = () => {
  const dispatch = useDispatch();
  const apiKey = import.meta.env.VITE_GEO_API_KEY;

  useEffect(() => {
    if (!navigator.geolocation) {
      console.warn("Geolocation is not supported by this browser.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const latitude = position.coords.latitude;
          const longitude = position.coords.longitude;
          dispatch(setLocation({ lat: latitude, lon: longitude }));

          let locationData = null;
          let addressLine = "";

          if (apiKey) {
            try {
              const result = await axios.get(
                `https://api.geoapify.com/v1/geocode/reverse?lat=${latitude}&lon=${longitude}&apiKey=${apiKey}`
              );
              locationData = result?.data?.features?.[0]?.properties;
              addressLine =
                locationData?.address_line2 ||
                locationData?.formatted ||
                locationData?.address_line1 ||
                "";
            } catch (geoErr) {
              console.warn("Geoapify reverse geocode failed, trying fallback:", geoErr.message);
            }
          }

          if (!locationData) {
            try {
              const osmRes = await axios.get(
                `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`
              );
              const osmAddr = osmRes?.data?.address;
              if (osmAddr) {
                locationData = {
                  city:
                    osmAddr.city ||
                    osmAddr.town ||
                    osmAddr.village ||
                    osmAddr.municipality ||
                    osmAddr.county ||
                    osmAddr.state_district ||
                    "",
                  suburb: osmAddr.suburb || osmAddr.neighbourhood || "",
                  district: osmAddr.district || osmAddr.state_district || "",
                  state: osmAddr.state || "",
                  country: osmAddr.country || "",
                  formatted: osmRes?.data?.display_name || "",
                  address_line1: osmAddr.road || "",
                  address_line2: [osmAddr.suburb, osmAddr.city || osmAddr.town].filter(Boolean).join(", "),
                };
                addressLine = locationData.address_line2 || locationData.formatted;
              }
            } catch (osmErr) {
              console.warn("OSM fallback reverse geocode failed:", osmErr.message);
            }
          }

          if (locationData) {
            dispatch(setCity(locationData));
            if (addressLine) {
              dispatch(setAddress(addressLine));
            }

            const saved = localStorage.getItem("selectedLocation");
            if (!saved) {
              const detectedCity =
                locationData.city ||
                locationData.town ||
                locationData.village ||
                locationData.municipality ||
                locationData.county ||
                locationData.state_district ||
                "";

              const normalized = {
                city: detectedCity,
                state: locationData.state || "",
                country: locationData.country || "",
                address: locationData.formatted || addressLine || detectedCity,
                buildingName: locationData.name || locationData.address_line1 || detectedCity || "Current Location",
                areaName: locationData.address_line2 || locationData.suburb || locationData.district || "",
                streetArea: locationData.street || locationData.address_line1 || locationData.suburb || "",
                latitude,
                longitude,
                coordinates: [longitude, latitude],
              };

              localStorage.setItem("selectedLocation", JSON.stringify(normalized));
              window.dispatchEvent(
                new CustomEvent("locationChanged", {
                  detail: normalized,
                })
              );
            }
          }
        } catch (error) {
          console.error("useGetCity error:", error);
        }
      },
      (error) => {
        console.warn("Geolocation permission error or unavailable:", error.message);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000,
      }
    );
  }, [dispatch, apiKey]);

  return null;
};

export default useGetCity;
