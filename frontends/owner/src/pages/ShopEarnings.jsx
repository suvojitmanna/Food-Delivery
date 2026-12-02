import { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useSelector } from "react-redux";
import axios from "axios";
import { motion } from "framer-motion";
import {
  FiArrowLeft,
  FiDollarSign,
  FiTrendingUp,
  FiRefreshCw,
  FiClock,
  FiCreditCard,
  FiShoppingBag,
  FiSearch,
  FiChevronRight,
  FiAlertCircle,
} from "react-icons/fi";
import { MdOutlineAccountBalance, MdStorefront } from "react-icons/md";
import { FaMoneyBillWave, FaUtensils } from "react-icons/fa6";
import { serverUrl, glassToast } from "../config";
import socket from "../socket";

const defaultEarnings = {
  commissionRate: 20,
  grossItemSales: 0,
  totalPackingFees: 0,
  grossRevenue: 0,
  totalOwnerDiscounts: 0,
  netEarnings: 0,
  totalCommission: 0,
  totalCommissionGst: 0,
  totalPgFees: 0,
  totalDeductions: 0,
  totalFoodGstCollected: 0,
  totalPaidOut: 0,
  availableBalance: 0,
  todayEarnings: 0,
  todayOrdersCount: 0,
  weekEarnings: 0,
  monthEarnings: 0,
  pendingEarnings: 0,
  deliveredOrdersCount: 0,
  aov: 0,
  onlineEarnings: 0,
  codEarnings: 0,
};

const ShopEarnings = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { myShopData, myShops } = useSelector((state) => state.owner);

  const activeShopId =
    searchParams.get("shopId") ||
    myShopData?._id ||
    (myShops && myShops.length > 0 ? myShops[0]._id : null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [timeframe, setTimeframe] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("all");

  const [shopInfo, setShopInfo] = useState(null);
  const [earningsData, setEarningsData] = useState(defaultEarnings);
  const [dailyBreakdown, setDailyBreakdown] = useState([]);
  const [topDishes, setTopDishes] = useState([]);
  const [recentOrders, setRecentOrders] = useState([]);
  const [payoutHistory, setPayoutHistory] = useState([]);

  const [showPayoutModal, setShowPayoutModal] = useState(false);
  const [upiId, setUpiId] = useState("merchant@okaxis");
  const [payoutAmount, setPayoutAmount] = useState("");
  const [isProcessingPayout, setIsProcessingPayout] = useState(false);

  const fetchEarnings = useCallback(
    async (isManualRefresh = false) => {
      try {
        if (isManualRefresh) setRefreshing(true);
        const { data } = await axios.get(`${serverUrl}/api/shop/earnings`, {
          params: activeShopId ? { shopId: activeShopId } : {},
          withCredentials: true,
        });

        if (data.success) {
          setShopInfo(data.shop || null);
          setEarningsData(data.earnings || data.summary || defaultEarnings);
          setDailyBreakdown(data.dailyBreakdown || data.last7Days || []);
          setTopDishes(data.topDishes || data.topSellingDishes || []);
          setRecentOrders(data.recentOrders || []);
          setPayoutHistory(data.payoutHistory || []);
        }
      } catch (error) {
        console.error("Failed to load earnings:", error);
        glassToast(
          error.response?.data?.message || "Failed to load restaurant earnings",
          "error"
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeShopId]
  );

  useEffect(() => {
    let ignore = false;
    const initFetch = async () => {
      try {
        const { data } = await axios.get(`${serverUrl}/api/shop/earnings`, {
          params: activeShopId ? { shopId: activeShopId } : {},
          withCredentials: true,
        });
        if (!ignore && data.success) {
          setShopInfo(data.shop || null);
          setEarningsData(data.earnings || data.summary || defaultEarnings);
          setDailyBreakdown(data.dailyBreakdown || data.last7Days || []);
          setTopDishes(data.topDishes || data.topSellingDishes || []);
          setRecentOrders(data.recentOrders || []);
          setPayoutHistory(data.payoutHistory || []);
        }
      } catch (error) {
        if (!ignore) {
          console.error("Failed to load earnings:", error);
          glassToast(
            error.response?.data?.message || "Failed to load restaurant earnings",
            "error"
          );
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };
    initFetch();
    return () => {
      ignore = true;
    };
  }, [activeShopId]);

  useEffect(() => {
    if (!socket || !activeShopId) return;
    const targetSid = activeShopId.toString();

    const refreshIfMatchingShop = (data) => {
      const matchesSingle = data?.shopId && data.shopId.toString() === targetSid;
      const matchesList =
        Array.isArray(data?.shopOrders) &&
        data.shopOrders.some((so) => (so.shop?._id || so.shop)?.toString() === targetSid);
      if (matchesSingle || matchesList || !data?.shopId) {
        fetchEarnings(false);
      }
    };

    const handleShopUpdated = (data) => {
      if (data?.shopId?.toString() === targetSid) {
        fetchEarnings(false);
      }
    };

    socket.on("newOrder", refreshIfMatchingShop);
    socket.on("orderPaymentUpdated", refreshIfMatchingShop);
    socket.on("update-status", refreshIfMatchingShop);
    socket.on("order-cancelled", refreshIfMatchingShop);
    socket.on("shop-status-updated", handleShopUpdated);

    return () => {
      socket.off("newOrder", refreshIfMatchingShop);
      socket.off("orderPaymentUpdated", refreshIfMatchingShop);
      socket.off("update-status", refreshIfMatchingShop);
      socket.off("order-cancelled", refreshIfMatchingShop);
      socket.off("shop-status-updated", handleShopUpdated);
    };
  }, [activeShopId, fetchEarnings]);

  const handleRequestPayout = async (e) => {
    e.preventDefault();
    if (!upiId.trim()) {
      glassToast("Please enter a valid UPI ID / Account", "error");
      return;
    }

    const available = earningsData?.availableBalance ?? earningsData?.netEarnings ?? 0;
    const requested = payoutAmount !== "" ? Number(payoutAmount) : available;
    if (!requested || requested <= 0 || requested > available) {
      glassToast(`Enter an amount between ₹1 and ₹${available.toLocaleString()}`, "error");
      return;
    }

    try {
      setIsProcessingPayout(true);
      const { data } = await axios.post(
        `${serverUrl}/api/shop/payout`,
        {
          shopId: activeShopId,
          amount: requested,
          accountDetails: upiId.trim(),
        },
        { withCredentials: true }
      );
      if (data.success) {
        glassToast(data.message || `Settlement of ₹${requested.toLocaleString()} initiated!`, "success");
        setShowPayoutModal(false);
        setPayoutAmount("");
        await fetchEarnings();
      }
    } catch (error) {
      glassToast(error.response?.data?.message || "Failed to process settlement", "error");
    } finally {
      setIsProcessingPayout(false);
    }
  };

  const filteredOrders = useMemo(() => {
    return (recentOrders || []).filter((ord) => {
      const q = searchQuery.toLowerCase();
      const matchSearch =
        ord.orderId?.toLowerCase().includes(q) ||
        ord.customerName?.toLowerCase().includes(q);

      const matchPayment =
        paymentFilter === "all" ||
        ord.paymentMethod?.toLowerCase() === paymentFilter.toLowerCase();

      return matchSearch && matchPayment;
    });
  }, [recentOrders, searchQuery, paymentFilter]);

  const displayEarnings = useMemo(() => {
    const data = earningsData || defaultEarnings;
    switch (timeframe) {
      case "today":
        return {
          label: "Today's Net Earnings",
          amount: data.todayEarnings ?? 0,
          orders: data.todayOrdersCount ?? 0,
        };
      case "week":
        return {
          label: "Last 7 Days Net Earnings",
          amount: data.weekEarnings ?? 0,
          orders: (dailyBreakdown || []).reduce(
            (acc, d) => acc + (d.orders || 0),
            0
          ),
        };
      case "month":
        return {
          label: "Last 30 Days Net Earnings",
          amount: data.monthEarnings ?? 0,
          orders: data.deliveredOrdersCount ?? 0,
        };
      case "all":
      default:
        return {
          label: "All-Time Net Earnings",
          amount: data.netEarnings ?? 0,
          orders: data.deliveredOrdersCount ?? 0,
        };
    }
  }, [timeframe, earningsData, dailyBreakdown]);

  const maxDailyEarnings = useMemo(() => {
    if (!dailyBreakdown || dailyBreakdown.length === 0) return 100;
    return Math.max(...dailyBreakdown.map((d) => d.earnings || 0), 100);
  }, [dailyBreakdown]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] dark:bg-zinc-950">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-[#ff4d2d] border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-widest">
            Loading Merchant Financials...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full min-h-full bg-[#F8FAFC] dark:bg-zinc-950 text-slate-800 dark:text-zinc-100 transition-colors duration-200 font-sans pb-16">
      <div className="bg-white/90 dark:bg-zinc-900/90 border-b border-slate-200/80 dark:border-zinc-800/80 px-4 sm:px-8 py-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate("/")}
            className="p-2.5 rounded-xl bg-slate-100 dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 text-slate-600 dark:text-zinc-300 hover:bg-slate-200 dark:hover:bg-zinc-800 transition cursor-pointer shrink-0"
            title="Go to Restaurant Dashboard"
          >
            <FiArrowLeft size={17} />
          </button>

          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-600 flex items-center justify-center text-white shadow-sm shadow-emerald-500/20 shrink-0">
              <FiDollarSign size={20} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-black text-base sm:text-lg tracking-tight text-slate-900 dark:text-white truncate">
                  {shopInfo?.name || "Restaurant"}
                </span>
                <span className="text-[10px] uppercase font-extrabold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/40">
                  Merchant Payouts
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 hidden sm:block">
                Vingo Partner Financial Ledger & Earnings Settlement
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {myShops && myShops.length > 1 && (
            <div className="hidden md:flex items-center gap-1.5 px-3 h-10 bg-slate-100/80 dark:bg-zinc-900 rounded-xl border border-slate-200/80 dark:border-zinc-800">
              <MdStorefront size={15} className="text-[#ff4d2d]" />
              <select
                value={activeShopId || ""}
                onChange={(e) => setSearchParams({ shopId: e.target.value })}
                className="bg-transparent text-xs font-bold text-slate-800 dark:text-zinc-200 focus:outline-none cursor-pointer"
              >
                {myShops.map((s) => (
                  <option key={s._id} value={s._id} className="dark:bg-zinc-900">
                    {s.name} ({s.city})
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            type="button"
            onClick={() => fetchEarnings(true)}
            disabled={refreshing}
            className="w-10 h-10 rounded-xl flex items-center justify-center bg-slate-100/80 dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 hover:bg-slate-200 dark:hover:bg-zinc-800 transition cursor-pointer"
            title="Refresh Financials"
          >
            <FiRefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
          </button>

          <button
            type="button"
            onClick={() => setShowPayoutModal(true)}
            className="h-10 px-4 bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-extrabold text-xs rounded-xl shadow-sm shadow-emerald-500/20 hover:from-emerald-700 hover:to-teal-700 transition active:scale-95 cursor-pointer flex items-center gap-1.5"
          >
            <MdOutlineAccountBalance size={16} />
            <span className="hidden sm:inline">Bank Settlement</span>
            <span className="sm:hidden">Settle</span>
          </button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        <div className="p-6 sm:p-7 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/40 text-xs font-bold mb-2.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Live Settlement Active
            </div>
            <p className="text-xs font-extrabold text-slate-400 dark:text-zinc-500 uppercase tracking-widest">
              {displayEarnings.label}
            </p>
            <h1 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight mt-1 tabular-nums">
              ₹{(displayEarnings.amount ?? 0).toLocaleString()}
            </h1>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1.5">
              Generated from{" "}
              <span className="font-extrabold text-emerald-600 dark:text-emerald-400">
                {displayEarnings.orders}
              </span>{" "}
              fulfilled orders
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-100/80 dark:bg-zinc-800/80 rounded-2xl border border-slate-200/70 dark:border-zinc-700/60">
            {[
              { id: "today", label: "Today" },
              { id: "week", label: "Last 7 Days" },
              { id: "month", label: "Last 30 Days" },
              { id: "all", label: "All Time" },
            ].map((tf) => (
              <button
                key={tf.id}
                type="button"
                onClick={() => setTimeframe(tf.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${timeframe === tf.id
                    ? "bg-[#ff4d2d] text-white shadow-xs"
                    : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
              >
                {tf.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 dark:text-zinc-400">
                Gross Sales + Packing
              </span>
              <div className="p-2 rounded-xl bg-orange-50 dark:bg-orange-950/40 text-[#ff4d2d]">
                <FiShoppingBag size={17} />
              </div>
            </div>
            <div className="mt-3">
              <h3 className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
                ₹{(earningsData?.grossRevenue ?? 0).toLocaleString()}
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                Food ₹{(earningsData?.grossItemSales ?? 0).toLocaleString()} + Packing ₹{(earningsData?.totalPackingFees ?? 0).toLocaleString()}
                {(earningsData?.totalOwnerDiscounts ?? 0) > 0 && ` − Coupon ₹${earningsData.totalOwnerDiscounts.toLocaleString()}`}
                {(earningsData?.totalOwnerGoldDiscounts ?? 0) > 0 && ` − Gold ₹${earningsData.totalOwnerGoldDiscounts.toLocaleString()}`}
              </p>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 dark:text-zinc-400">
                Net Take-Home ({100 - (earningsData?.commissionRate ?? 20)}% Base)
              </span>
              <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600">
                <FaMoneyBillWave size={17} />
              </div>
            </div>
            <div className="mt-3">
              <h3 className="text-2xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                ₹{(earningsData?.netEarnings ?? 0).toLocaleString()}
              </h3>
              <p className="text-[11px] text-emerald-600/80 dark:text-emerald-400/80 font-semibold mt-0.5 tabular-nums">
                Withdrawable: ₹{(earningsData?.availableBalance ?? earningsData?.netEarnings ?? 0).toLocaleString()} • Settled: ₹{(earningsData?.totalPaidOut ?? 0).toLocaleString()}
              </p>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 dark:text-zinc-400">
                Zomato-Style Deductions
              </span>
              <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-500">
                <FiAlertCircle size={17} />
              </div>
            </div>
            <div className="mt-3">
              <h3 className="text-2xl font-black text-rose-500 tabular-nums">
                -₹{(earningsData?.totalDeductions ?? earningsData?.totalCommission ?? 0).toLocaleString()}
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                {earningsData?.commissionRate ?? 20}% Comm ₹{(earningsData?.totalCommission ?? 0).toLocaleString()} • 18% GST ₹{(earningsData?.totalCommissionGst ?? 0).toLocaleString()} • PG ₹{(earningsData?.totalPgFees ?? 0).toLocaleString()}
              </p>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 dark:text-zinc-400">
                Avg Basket & Govt. GST
              </span>
              <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600">
                <FiTrendingUp size={17} />
              </div>
            </div>
            <div className="mt-3">
              <h3 className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
                ₹{earningsData?.aov ?? 0}
              </h3>
              <p className="text-[11px] text-blue-600 dark:text-blue-400 font-semibold mt-0.5 tabular-nums">
                Food GST remitted by Vingo: ₹{(earningsData?.totalFoodGstCollected ?? 0).toLocaleString()}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
              <div>
                <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                  <FiTrendingUp className="text-[#ff4d2d]" />
                  Last 7 Days Revenue Trend
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Daily net merchant payout & order volume
                </p>
              </div>
              <span className="text-xs font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1 rounded-xl tabular-nums">
                This Week: ₹{(earningsData?.weekEarnings ?? 0).toLocaleString()}
              </span>
            </div>

            <div className="pt-6 pb-2">
              <div className="grid grid-cols-7 gap-2 sm:gap-4 items-end h-52">
                {(dailyBreakdown || []).map((d, index) => {
                  const barHeightPct =
                    maxDailyEarnings > 0
                      ? Math.min(
                        100,
                        Math.max(
                          12,
                          Math.round(
                            ((d.earnings || 0) / maxDailyEarnings) * 100
                          )
                        )
                      )
                      : 12;

                  return (
                    <div
                      key={d.date || index}
                      className="flex flex-col items-center justify-end h-full group relative"
                    >
                      <div className="absolute -top-11 opacity-0 group-hover:opacity-100 transition-opacity duration-200 bg-slate-900 text-white text-[10px] font-bold py-1 px-2.5 rounded-lg pointer-events-none whitespace-nowrap z-20 shadow-lg">
                        ₹{(d.earnings || 0).toLocaleString()} ({d.orders || 0} orders)
                      </div>

                      <div className="w-full max-w-[44px] bg-slate-100 dark:bg-zinc-800 rounded-xl overflow-hidden flex flex-col justify-end p-1 h-full">
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: `${barHeightPct}%` }}
                          transition={{ duration: 0.5, delay: index * 0.05 }}
                          className={`w-full rounded-lg transition-all ${d.earnings > 0
                              ? "bg-gradient-to-t from-[#ff4d2d] to-orange-400 group-hover:from-emerald-500 group-hover:to-teal-400 shadow-sm"
                              : "bg-slate-200 dark:bg-zinc-700"
                            }`}
                        />
                      </div>

                      <span className="text-[11px] font-bold text-slate-500 dark:text-zinc-400 mt-2">
                        {d.day}
                      </span>
                      <span className="text-[10px] font-semibold text-slate-400 tabular-nums">
                        ₹{d.earnings > 0 ? `${(d.earnings / 1000).toFixed(1)}k` : "0"}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 shadow-xs space-y-4">
              <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <FiCreditCard className="text-indigo-500" />
                Payment Channels
              </h3>

              <div className="space-y-3">
                <div className="p-3.5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/30 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-indigo-950 dark:text-indigo-200">
                      Online (UPI / Razorpay)
                    </p>
                    <p className="text-[10px] text-indigo-600 dark:text-indigo-400">
                      Direct digital settlements
                    </p>
                  </div>
                  <span className="text-base font-black text-indigo-600 dark:text-indigo-400 tabular-nums">
                    ₹{(earningsData?.onlineEarnings ?? 0).toLocaleString()}
                  </span>
                </div>

                <div className="p-3.5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-900/30 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-amber-950 dark:text-amber-200">
                      Cash on Delivery (COD)
                    </p>
                    <p className="text-[10px] text-amber-600 dark:text-amber-400">
                      Collected by delivery partner
                    </p>
                  </div>
                  <span className="text-base font-black text-amber-600 dark:text-amber-400 tabular-nums">
                    ₹{(earningsData?.codEarnings ?? 0).toLocaleString()}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 shadow-xs space-y-3">
              <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <FaUtensils className="text-[#ff4d2d]" size={14} />
                Top Revenue Dishes
              </h3>

              <div className="space-y-2">
                {(topDishes || []).length > 0 ? (
                  topDishes.map((dish, i) => (
                    <div
                      key={dish.name || i}
                      className="flex items-center justify-between p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-zinc-800/40 transition"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-xs font-black text-slate-400 w-5">
                          #{i + 1}
                        </span>
                        <div className="truncate">
                          <p className="text-xs font-bold text-slate-900 dark:text-white truncate max-w-[140px]">
                            {dish.name}
                          </p>
                          <p className="text-[10px] text-slate-400">
                            {dish.quantity || 0} units sold
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-black text-slate-800 dark:text-zinc-200 tabular-nums">
                        ₹{(dish.totalRevenue || 0).toLocaleString()}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-400 text-center py-4">
                    Fulfilled orders will rank top dishes here
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-3 border-b border-slate-100 dark:border-zinc-800">
            <div>
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <FiClock className="text-[#ff4d2d]" />
                Fulfilled Order Financial Ledger
              </h3>
              <p className="text-xs text-slate-400">
                Item subtotal, platform commission, and net payout per order
              </p>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-64">
                <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search order ID or customer..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-9 pl-9 pr-3 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl text-xs text-slate-800 dark:text-zinc-100 focus:outline-none focus:border-[#ff4d2d]"
                />
              </div>

              <select
                value={paymentFilter}
                onChange={(e) => setPaymentFilter(e.target.value)}
                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-bold text-slate-700 dark:text-zinc-300"
              >
                <option value="all">All Channels</option>
                <option value="online">Online / UPI</option>
                <option value="cod">Cash on Delivery</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-50 dark:bg-zinc-800/60 text-slate-500 dark:text-zinc-400 uppercase text-[10px] font-black border-b border-slate-100 dark:border-zinc-800">
                <tr>
                  <th className="px-4 py-3">Order ID</th>
                  <th className="px-4 py-3">Date & Time</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Items Sold</th>
                  <th className="px-4 py-3">Gross (Food + Pack)</th>
                  <th className="px-4 py-3">Deductions (Comm + GST + PG)</th>
                  <th className="px-4 py-3 text-emerald-600 dark:text-emerald-400 font-black">
                    Net Restaurant Payout
                  </th>
                  <th className="px-4 py-3">Channel</th>
                  <th className="px-4 py-3 text-right">Track</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                {(filteredOrders || []).length > 0 ? (
                  filteredOrders.map((ord) => (
                    <tr
                      key={ord.orderId}
                      className="hover:bg-slate-50/80 dark:hover:bg-zinc-800/40 transition"
                    >
                      <td className="px-4 py-3.5 font-mono font-bold text-slate-900 dark:text-white">
                        #{ord.orderId?.slice(-6).toUpperCase()}
                      </td>

                      <td className="px-4 py-3.5 text-slate-500 dark:text-zinc-400">
                        {ord.deliveredAt
                          ? new Date(ord.deliveredAt).toLocaleDateString([], {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                          : ord.createdAt
                            ? new Date(ord.createdAt).toLocaleDateString()
                            : "Recently"}
                      </td>

                      <td className="px-4 py-3.5 font-semibold text-slate-800 dark:text-zinc-200">
                        {ord.customerName}
                      </td>

                      <td className="px-4 py-3.5">
                        <span className="font-bold text-slate-700 dark:text-zinc-300">
                          {ord.itemsCount ?? ord.itemCount ?? 0} items
                        </span>
                      </td>

                      <td className="px-4 py-3.5 font-bold text-slate-900 dark:text-white tabular-nums">
                        <div>₹{ord.grossAmount ?? ord.subtotal ?? 0}</div>
                        {(ord.packingFee ?? 0) > 0 && (
                          <div className="text-[10px] font-medium text-amber-600 dark:text-amber-400">
                            incl. ₹{ord.packingFee} pack
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-rose-500 font-semibold tabular-nums">
                        <div>-₹{ord.platformFee ?? ord.commission ?? 0}</div>
                        <div className="text-[10px] text-slate-400 font-normal">
                          Comm ₹{ord.commission ?? 0} + GST ₹{ord.commissionGst ?? 0}
                          {(ord.pgFee ?? 0) > 0 ? ` + PG ₹${ord.pgFee}` : ""}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 font-black text-emerald-600 dark:text-emerald-400 text-sm tabular-nums">
                        ₹{ord.netEarnings ?? ord.netAmount ?? 0}
                      </td>

                      <td className="px-4 py-3.5">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${ord.paymentMethod?.toLowerCase() === "cod"
                              ? "bg-amber-50 dark:bg-amber-950/40 text-amber-600 border border-amber-200 dark:border-amber-800/40"
                              : "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 border border-indigo-200 dark:border-indigo-800/40"
                            }`}
                        >
                          {ord.paymentMethod || "COD"}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => navigate(`/track-order/${ord.orderId}`)}
                          className="p-1.5 rounded-lg bg-slate-100 dark:bg-zinc-800 hover:bg-[#ff4d2d] hover:text-white text-slate-500 dark:text-zinc-400 transition cursor-pointer"
                          title="View Order"
                        >
                          <FiChevronRight size={14} />
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-slate-400">
                      No fulfilled orders matching search criteria
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {showPayoutModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setShowPayoutModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-zinc-900 rounded-3xl p-6 shadow-2xl border border-slate-200/80 dark:border-zinc-800 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
              <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <MdOutlineAccountBalance className="text-emerald-600" size={20} />
                Instant Merchant Settlement
              </h3>
              <button
                type="button"
                onClick={() => setShowPayoutModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleRequestPayout} className="space-y-4 text-xs sm:text-sm">
              <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/40">
                <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                  Available for Instant Payout:
                </span>
                <h4 className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
                  ₹{(earningsData?.availableBalance ?? earningsData?.netEarnings ?? 0).toLocaleString()}
                </h4>
                <p className="text-[11px] text-emerald-700 dark:text-emerald-400/80 mt-1">
                  Already Settled: ₹{(earningsData?.totalPaidOut ?? 0).toLocaleString()} • Zero transfer fee
                </p>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-zinc-300 mb-1">
                  Settlement Amount (₹) *
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  max={earningsData?.availableBalance ?? earningsData?.netEarnings ?? 0}
                  placeholder={`Max ₹${(earningsData?.availableBalance ?? earningsData?.netEarnings ?? 0).toLocaleString()}`}
                  value={payoutAmount}
                  onChange={(e) => setPayoutAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-800 dark:text-zinc-100 focus:outline-none focus:border-emerald-500 font-bold text-sm"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-zinc-300 mb-1">
                  Merchant UPI ID / Bank VPA *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. restaurantname@okaxis"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-800 dark:text-zinc-100 focus:outline-none focus:border-emerald-500 font-mono text-sm"
                />
              </div>

              {payoutHistory.length > 0 && (
                <div className="pt-2 border-t border-slate-100 dark:border-zinc-800 max-h-32 overflow-y-auto space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Recent Settlements
                  </p>
                  {payoutHistory.slice(0, 4).map((p) => (
                    <div
                      key={p._id || p.referenceId}
                      className="flex items-center justify-between text-[11px] bg-slate-50 dark:bg-zinc-800/60 px-3 py-1.5 rounded-lg"
                    >
                      <span className="font-mono text-slate-500 dark:text-zinc-400 truncate">
                        {p.accountDetails} • {new Date(p.processedAt || p.createdAt).toLocaleDateString()}
                      </span>
                      <span className="font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                        ₹{Number(p.amount).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowPayoutModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 font-bold text-xs cursor-pointer hover:bg-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    isProcessingPayout ||
                    (earningsData?.availableBalance ?? earningsData?.netEarnings ?? 0) <= 0
                  }
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-bold text-xs shadow-sm hover:from-emerald-700 hover:to-teal-700 transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isProcessingPayout ? "Processing Transfer..." : "Transfer to Bank Now"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ShopEarnings;
