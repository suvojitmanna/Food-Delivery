import { useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import UserOrderPage from "../components/userOrderPage";
import OwnerOrderPage from "../components/ownerOrderPage";
import { IoIosArrowRoundBack } from "react-icons/io";
import { FiRefreshCw, FiShoppingBag, FiSun, FiMoon } from "react-icons/fi";
import { useDispatch, useSelector } from "react-redux";
import axios from "axios";
import { glassToast, serverUrl } from "../config";
import { setMyOrders, toggleTheme } from "../redux/userSlice";

const MyOrder = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { userData, myOrders, shopInMyCity, theme } = useSelector(
    (state) => state.user,
  );
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = useCallback(async () => {
    if (isRefreshing) return;
    try {
      setIsRefreshing(true);
      const { data } = await axios.get(`${serverUrl}/api/order/my-orders`, {
        withCredentials: true,
      });
      if (data?.orders) {
        dispatch(setMyOrders(data.orders));
        glassToast("Orders updated!", "success");
      }
    } catch (error) {
      console.error("Refresh orders error:", error);
      glassToast("Failed to refresh orders", "error");
    } finally {
      setIsRefreshing(false);
    }
  }, [dispatch, isRefreshing]);

  const ordersCount = Array.isArray(myOrders) ? myOrders.length : 0;

  return (
    <div className="min-h-screen bg-[#F8F9FA] dark:bg-[#0c0c0e] text-slate-800 dark:text-zinc-100 transition-colors duration-200 pb-20">
      <header className="sticky top-0 z-40 bg-white/85 dark:bg-[#0c0c0e]/85 backdrop-blur-xl border-b border-gray-200/60 dark:border-zinc-800">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3 sm:gap-4">
            <button
              onClick={() => navigate("/")}
              className="w-10 h-10 rounded-full bg-gray-100 dark:bg-zinc-800/90 hover:bg-gray-200 dark:hover:bg-zinc-700 flex items-center justify-center text-gray-700 dark:text-zinc-200 transition active:scale-90 cursor-pointer border border-transparent dark:border-zinc-700/60"
              title="Back to home"
            >
              <IoIosArrowRoundBack size={28} className="text-[#ff4d2d]" />
            </button>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white tracking-tight">
                My Orders
              </h1>
              {ordersCount > 0 && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-[#ff4d2d]/10 text-[#ff4d2d] dark:bg-[#ff4d2d]/20">
                  {ordersCount}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => dispatch(toggleTheme())}
              aria-label="Toggle dark mode"
              title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
              className="w-10 h-10 rounded-full flex items-center justify-center bg-gray-100 dark:bg-zinc-800/90 hover:bg-gray-200 dark:hover:bg-zinc-700 text-gray-700 dark:text-amber-400 border border-transparent dark:border-zinc-700/60 transition active:scale-95 cursor-pointer"
            >
              {theme === "dark" ? (
                <FiSun size={18} className="text-amber-400" />
              ) : (
                <FiMoon size={18} className="text-zinc-700" />
              )}
            </button>

            <button
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-gray-100 dark:bg-zinc-800/90 hover:bg-gray-200 dark:hover:bg-zinc-700 text-xs sm:text-sm font-bold text-gray-700 dark:text-zinc-200 transition active:scale-95 disabled:opacity-50 cursor-pointer border border-transparent dark:border-zinc-700/60"
              title="Refresh orders"
            >
              <FiRefreshCw
                size={14}
                className={isRefreshing ? "animate-spin text-[#ff4d2d]" : "text-gray-500 dark:text-zinc-400"}
              />
              <span className="hidden sm:inline font-semibold">
                {isRefreshing ? "Refreshing..." : "Refresh"}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {userData?.role === "user" ? (
          <UserOrderPage
            orders={Array.isArray(myOrders) ? myOrders : []}
            shop={shopInMyCity}
            isRefreshing={isRefreshing}
            onRefresh={handleRefresh}
          />
        ) : userData?.role === "owner" ? (
          <OwnerOrderPage orders={Array.isArray(myOrders) ? myOrders : []} />
        ) : (
          <div className="bg-white dark:bg-zinc-900 rounded-3xl p-10 text-center text-gray-500 dark:text-zinc-400 border border-gray-100 dark:border-zinc-800 shadow-sm">
            <FiShoppingBag className="mx-auto mb-3 text-gray-400 dark:text-zinc-500" size={32} />
            <p className="font-semibold">Unauthorized or invalid user role.</p>
          </div>
        )}
      </main>
    </div>
  );
};

export default MyOrder;
