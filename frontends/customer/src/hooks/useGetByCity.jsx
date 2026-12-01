import { useEffect, useState } from "react";
import axios from "axios";
import { setShopLoading, setShopInMyCity, setPlatformSettings } from "../redux/userSlice";
import { serverUrl } from "../config";
import { useDispatch, useSelector } from "react-redux";

const useGetByCity = () => {
  const dispatch = useDispatch();
  const cityData = useSelector((state) => state.user.city);
  const [selectedLocation, setSelectedLocation] = useState(() => {
    try {
      const saved = localStorage.getItem("selectedLocation");
      return saved ? JSON.parse(saved) : null;
    } catch (error) {
      console.error("Location parse error:", error);

      return null;
    }
  });

  useEffect(() => {
    const handleLocationChanged = (event) => {
      if (event.detail) {
        setSelectedLocation(event.detail);
      }
    };
    window.addEventListener("locationChanged", handleLocationChanged);
    return () => {
      window.removeEventListener("locationChanged", handleLocationChanged);
    };
  }, []);

  useEffect(() => {
    const fetchPaymentSettings = async () => {
      try {
        const res = await axios.get(`${serverUrl}/api/order/payment-settings`, {
          withCredentials: true,
        });
        if (res.data?.platformSettings) {
          dispatch(setPlatformSettings(res.data.platformSettings));
        }
      } catch (err) {
        console.error("Fetch payment settings error:", err);
      }
    };
    fetchPaymentSettings();
  }, [dispatch]);

  const city = selectedLocation?.city || cityData?.city || cityData?.town || cityData?.county || "";
  useEffect(() => {
    if (!city) {
      dispatch(setShopInMyCity([]));
      return;
    }

    const fetchShop = async () => {
      try {
        dispatch(setShopLoading(true));
        const result = await axios.get( `${serverUrl}/api/shop/get-by-city/${encodeURIComponent(city)}`,{
            withCredentials: true,
          },
        );
        dispatch(setShopInMyCity(result.data.shops || []));
        if (result.data?.platformSettings) {
          dispatch(setPlatformSettings(result.data.platformSettings));
        }
      } catch (error) {
        console.error("Fetch shop error:", error);

        dispatch(setShopInMyCity([]));
      } finally {
        dispatch(setShopLoading(false));
      }
    };

    fetchShop();
    const handleCouponsRefresh = () => fetchShop();
    window.addEventListener("coupons-updated", handleCouponsRefresh);
    return () => {
      window.removeEventListener("coupons-updated", handleCouponsRefresh);
    };
  }, [city, dispatch]);
};

export default useGetByCity;
