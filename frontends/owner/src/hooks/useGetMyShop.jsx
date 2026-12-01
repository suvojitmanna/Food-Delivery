import { useEffect } from "react";
import axios from "axios";
import { useDispatch, useSelector } from "react-redux";
import { setLoading, setMyShopData, setMyShops, setPlatformSettings } from "../redux/ownerSlice";
import { serverUrl } from "../config";

const useGetMyShop = () => {
  const dispatch = useDispatch();
  const { userData } = useSelector((state) => state.user);

  useEffect(() => {
    if (!userData) {
      dispatch(setMyShopData(null));
      dispatch(setMyShops([]));
      return;
    }
    const fetchMyShop = async () => {
      try {
        dispatch(setLoading(true));
        const result = await axios.get(`${serverUrl}/api/shop/get-my`, {
          withCredentials: true,
        });
        const currentShop = result.data.shop || null;
        const allShops = result.data.shops || (currentShop ? [currentShop] : []);
        dispatch(setMyShopData(currentShop));
        dispatch(setMyShops(allShops));
        if (result.data?.platformSettings) {
          dispatch(setPlatformSettings(result.data.platformSettings));
        }
      } catch {
        dispatch(setMyShopData(null));
        dispatch(setMyShops([]));
      } finally {
        dispatch(setLoading(false));
      }
    };

    fetchMyShop();
  }, [dispatch, userData]);
};

export default useGetMyShop;
