import { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";
import {
  FiArrowLeft,
  FiTrendingUp,
  FiCalendar,
  FiDownload,
  FiRefreshCw,
  FiCheckCircle,
  FiCreditCard,
  FiShoppingBag,
  FiSearch,
  FiChevronRight,
  FiPieChart,
  FiShield,
} from "react-icons/fi";
import {
  MdStorefront,
  MdOutlineAccountBalance,
  MdOutlineDeliveryDining,
  MdPayments,
  MdOutlineReceiptLong,
} from "react-icons/md";
import { FaCrown, FaMoneyBillWave, FaMotorcycle } from "react-icons/fa6";
import { serverUrl, glassToast } from "../config";
import AdminSidebar from "../components/AdminSidebar";
import AdminTopbar from "../components/AdminTopbar";
import socket from "../socket";

const VingoEarnings = () => {
  const navigate = useNavigate();

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [timeframe, setTimeframe] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [activeTab, setActiveTab] = useState("ledger");

  const [summaryData, setSummaryData] = useState({
    totalGMV: 0,
    totalItemSales: 0,
    totalPackingFees: 0,
    totalPlatformRevenue: 0,
    totalPlatformGrossIntake: 0,
    totalCommission: 0,
    totalCommissionGst: 0,
    totalFoodGst: 0,
    totalTaxPool: 0,
    totalPgFees: 0,
    totalPlatformFees: 0,
    totalCustomerDeliveryFees: 0,
    totalDeliveryFees: 0,
    totalDeliverySubsidy: 0,
    totalTips: 0,
    totalAdminCouponCost: 0,
    totalOwnerCouponCost: 0,
    totalMerchantPayouts: 0,
    totalDeliveryPayouts: 0,
    totalCodCashCollected: 0,
    totalCodCashDeposited: 0,
    totalCodCashOutstanding: 0,
    merchantSettled: 0,
    merchantPending: 0,
    riderWithdrawn: 0,
    platformWithdrawn: 0,
    availablePlatformProfit: 0,
    deliveredOrdersCount: 0,
    pendingGMV: 0,
    pendingOrdersCount: 0,
    averageOrderValue: 0,
    takeRate: 0,
    today: { gmv: 0, platformRevenue: 0, orders: 0 },
    week: { gmv: 0, platformRevenue: 0, orders: 0 },
    month: { gmv: 0, platformRevenue: 0, orders: 0 },
    paymentSplit: {
      onlineGMV: 0,
      codGMV: 0,
      onlineRevenue: 0,
      codRevenue: 0,
      onlinePercent: 50,
      codPercent: 50,
    },
  });

  const [last7Days, setLast7Days] = useState([]);
  const [topShops, setTopShops] = useState([]);
  const [topDeliveryPartners, setTopDeliveryPartners] = useState([]);
  const [recentLedger, setRecentLedger] = useState([]);
  const [, setPayoutHistory] = useState([]);

  const [showPayoutModal, setShowPayoutModal] = useState(false);
  const [payoutType, setPayoutType] = useState("platform_reserve");
  const [payoutAmount, setPayoutAmount] = useState("");
  const [accountDetails, setAccountDetails] = useState("vingo.treasury@icici");
  const [payoutNote, setPayoutNote] = useState("Company Platform Reserve Withdrawal");
  const [isProcessingPayout, setIsProcessingPayout] = useState(false);

  const fetchEarnings = useCallback(async (isManualRefresh = false) => {
    try {
      if (isManualRefresh) setRefreshing(true);
      const { data } = await axios.get(`${serverUrl}/api/admin/earnings`, {
        withCredentials: true,
      });

      if (data.success) {
        setSummaryData(data.summary || {});
        setLast7Days(data.last7Days || []);
        setTopShops(data.topShops || []);
        setTopDeliveryPartners(data.topDeliveryPartners || []);
        setRecentLedger(data.recentLedger || []);
        setPayoutHistory(data.payoutHistory || []);
      }
    } catch (error) {
      console.error("Failed to load platform earnings:", error);
      glassToast(
        error.response?.data?.message || "Failed to load Vingo platform earnings",
        "error"
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    const initFetch = async () => {
      try {
        const { data } = await axios.get(`${serverUrl}/api/admin/earnings`, {
          withCredentials: true,
        });
        if (!ignore && data.success) {
          setSummaryData(data.summary || {});
          setLast7Days(data.last7Days || []);
          setTopShops(data.topShops || []);
          setTopDeliveryPartners(data.topDeliveryPartners || []);
          setRecentLedger(data.recentLedger || []);
          setPayoutHistory(data.payoutHistory || []);
        }
      } catch (error) {
        if (!ignore) {
          console.error("Failed to load platform earnings:", error);
          glassToast(
            error.response?.data?.message || "Failed to load Vingo platform earnings",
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
  }, []);

  useEffect(() => {
    if (!socket) return;
    const handleLiveRefresh = () => {
      fetchEarnings(false);
    };

    socket.on("gold-admin-updated", handleLiveRefresh);
    socket.on("gold-subscription-updated", handleLiveRefresh);
    socket.on("newOrder", handleLiveRefresh);
    socket.on("orderPaymentUpdated", handleLiveRefresh);
    socket.on("update-status", handleLiveRefresh);
    socket.on("order-cancelled", handleLiveRefresh);

    return () => {
      socket.off("gold-admin-updated", handleLiveRefresh);
      socket.off("gold-subscription-updated", handleLiveRefresh);
      socket.off("newOrder", handleLiveRefresh);
      socket.off("orderPaymentUpdated", handleLiveRefresh);
      socket.off("update-status", handleLiveRefresh);
      socket.off("order-cancelled", handleLiveRefresh);
    };
  }, [fetchEarnings]);

  const currentKPI = useMemo(() => {
    if (timeframe === "today") {
      return {
        gmv: summaryData.today?.gmv || 0,
        revenue: summaryData.today?.platformRevenue || 0,
        orders: summaryData.today?.orders || 0,
        label: "Today's",
      };
    }
    if (timeframe === "week") {
      return {
        gmv: summaryData.week?.gmv || 0,
        revenue: summaryData.week?.platformRevenue || 0,
        orders: summaryData.week?.orders || 0,
        label: "Last 7 Days",
      };
    }
    if (timeframe === "month") {
      return {
        gmv: summaryData.month?.gmv || 0,
        revenue: summaryData.month?.platformRevenue || 0,
        orders: summaryData.month?.orders || 0,
        label: "Last 30 Days",
      };
    }
    return {
      gmv: summaryData.totalGMV || 0,
      revenue: summaryData.totalPlatformRevenue || 0,
      orders: summaryData.deliveredOrdersCount || 0,
      label: "All-Time",
    };
  }, [timeframe, summaryData]);

  const filteredLedger = useMemo(() => {
    return recentLedger.filter((item) => {
      const q = searchQuery.toLowerCase().trim();
      const matchSearch =
        !q ||
        item.orderId?.toLowerCase().includes(q) ||
        item.customer?.name?.toLowerCase().includes(q) ||
        item.customer?.email?.toLowerCase().includes(q) ||
        item.shop?.name?.toLowerCase().includes(q) ||
        item.deliveryBoy?.name?.toLowerCase().includes(q);

      const matchPayment =
        paymentFilter === "all" ||
        item.paymentMethod?.toLowerCase() === paymentFilter.toLowerCase();

      return matchSearch && matchPayment;
    });
  }, [recentLedger, searchQuery, paymentFilter]);

  const handleExportCSV = () => {
    if (!filteredLedger.length) {
      glassToast("No transaction records available to export", "info");
      return;
    }

    const headers = [
      "Order ID",
      "Date",
      "Customer",
      "Restaurant",
      "Delivery Partner",
      "GMV (Customer Paid)",
      "Food Subtotal",
      "Packing Fee",
      "Food GST",
      "Commission (20%)",
      "Comm GST (18%)",
      "PG Fee (2%)",
      "Platform Fee",
      "Rider Delivery Cost",
      "Delivery Subsidy",
      "Admin Coupon Cost",
      "Vingo Net Platform Earning",
      "Merchant Payout",
      "Rider Total Payout",
      "Rider Tip",
      "Payment Mode",
      "Payment Status",
      "Order Status",
    ];

    const sanitizeCsvCell = (value) => {
      let str = String(value ?? "");
      if (/^[=+\-@\t\r]/.test(str)) {
        str = `'${str}`;
      }
      return `"${str.replace(/"/g, '""')}"`;
    };

    const rows = filteredLedger.map((o) => [
      sanitizeCsvCell(o.orderId),
      sanitizeCsvCell(new Date(o.date).toLocaleString()),
      sanitizeCsvCell(o.customer?.name || "Guest"),
      sanitizeCsvCell(o.shop?.name || "Restaurant"),
      sanitizeCsvCell(o.deliveryBoy?.name || "Unassigned"),
      o.totalAmount || 0,
      o.itemTotal || 0,
      o.packingFee || 0,
      o.foodGst || 0,
      o.merchantCommission || 0,
      o.commissionGst || 0,
      o.pgFee || 0,
      o.platformFee || 0,
      o.riderDeliveryCost || o.deliveryFee || 0,
      o.deliverySubsidy || 0,
      o.adminCouponDiscount || 0,
      o.platformNetEarning || 0,
      o.merchantPayout || 0,
      o.riderTotalPayout || (o.deliveryFee || 0) + (o.tipAmount || 0),
      o.tipAmount || 0,
      sanitizeCsvCell(o.paymentMethod || "cod"),
      sanitizeCsvCell(o.paymentStatus || "paid"),
      sanitizeCsvCell(o.orderStatus || "delivered"),
    ]);

    const csvString = [
      headers.map(sanitizeCsvCell).join(","),
      ...rows.map((row) => row.join(",")),
    ].join("\n");

    const blob = new Blob([csvString], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute(
      "download",
      `vingo-platform-financial-ledger-${new Date().toISOString().split("T")[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    glassToast("Exported platform financial ledger to CSV", "success");
  };

  const handleProcessPayout = async (e) => {
    e.preventDefault();
    const amount = Number(payoutAmount);
    if (!amount || amount <= 0) {
      glassToast("Please enter a valid settlement amount", "error");
      return;
    }
    if (!accountDetails.trim()) {
      glassToast("Please provide target Bank Account or UPI VPA", "error");
      return;
    }

    try {
      setIsProcessingPayout(true);
      const { data } = await axios.post(
        `${serverUrl}/api/admin/payout`,
        {
          amount,
          type: payoutType,
          accountDetails,
          note: payoutNote,
        },
        { withCredentials: true }
      );

      if (data.success) {
        glassToast(data.message, "success");
        setShowPayoutModal(false);
        setPayoutAmount("");
        fetchEarnings();
      }
    } catch (error) {
      console.error("Payout error:", error);
      glassToast(error.response?.data?.message || "Failed to process payout", "error");
    } finally {
      setIsProcessingPayout(false);
    }
  };

  const maxChartValue = useMemo(() => {
    const values = last7Days.map((d) => d.gmv || 0);
    return Math.max(...values, 100);
  }, [last7Days]);

  if (loading) {
    return (
      <div className="w-full min-h-screen flex bg-[#FAF9F6] dark:bg-[black] text-gray-900 dark:text-zinc-100">
        <AdminSidebar
          activeKey="treasury"
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
        />
        <div className="flex-1 min-w-0 flex flex-col">
          <AdminTopbar
            onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
            icon={FaCrown}
            title="Vingo Platform Treasury"
            subtitle="Global GMV, Commission Revenue & Multi-Merchant Settlements"
            badgeText="Super Admin HQ"
            liveLabel="Live Platform Feed"
          />
          <div className="flex-1 flex items-center justify-center p-6">
            <div className="flex flex-col items-center gap-3">
              <div className="w-10 h-10 border-4 border-[#E23744] border-t-transparent rounded-full animate-spin"></div>
              <p className="text-xs font-bold text-gray-500 dark:text-zinc-400 uppercase tracking-widest">
                Loading Platform Treasury...
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full min-h-screen flex bg-[#FAF9F6] dark:bg-[black] text-gray-900 dark:text-zinc-100 transition-colors duration-300">
      <AdminSidebar
        activeKey="treasury"
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col pb-20">
        <AdminTopbar
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          icon={FaCrown}
          title="Vingo Platform Treasury"
          subtitle="Global GMV, Commission Revenue & Multi-Merchant Settlements"
          badgeText="Super Admin HQ"
          liveLabel="Live Platform Feed"
          onRefresh={() => fetchEarnings(true)}
          refreshing={refreshing}
          leftExtra={
            <motion.button
              type="button"
              whileHover={{ x: -2 }}
              whileTap={{ scale: 0.94 }}
              onClick={() => navigate("/vingo-owner")}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-slate-100/90 dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 hover:border-[#E23744]/50 text-slate-700 dark:text-zinc-300 flex items-center justify-center transition cursor-pointer shrink-0"
              title="Back to Vingo Control Center"
            >
              <FiArrowLeft size={17} />
            </motion.button>
          }
          rightActions={
            <>
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.96 }}
                onClick={handleExportCSV}
                className="hidden sm:flex items-center gap-1.5 px-3.5 h-9 sm:h-10 rounded-xl bg-slate-100/90 dark:bg-zinc-900 hover:bg-slate-200/70 dark:hover:bg-zinc-800 text-slate-800 dark:text-zinc-200 text-xs font-bold transition cursor-pointer border border-slate-200/80 dark:border-zinc-800"
              >
                <FiDownload size={14} />
                <span>Export CSV</span>
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => {
                  setPayoutAmount(summaryData.availablePlatformProfit ?? summaryData.totalPlatformRevenue ?? "");
                  setShowPayoutModal(true);
                }}
                className="flex items-center gap-2 px-3.5 sm:px-4 h-9 sm:h-10 rounded-xl bg-gradient-to-r from-[#E23744] via-rose-600 to-amber-600 hover:from-rose-600 hover:to-amber-500 text-white text-xs font-black shadow-md shadow-rose-500/25 transition cursor-pointer whitespace-nowrap"
              >
                <MdOutlineAccountBalance size={16} />
                <span className="hidden sm:inline">Disburse / Settle</span>
                <span className="sm:hidden">Settle</span>
              </motion.button>
            </>
          }
        />

        <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-3xl bg-white dark:bg-zinc-900 border border-gray-200/80 dark:border-zinc-800/80 shadow-xs">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
                Reporting Window
              </span>
              <div className="text-sm font-extrabold text-gray-800 dark:text-zinc-200 flex items-center gap-2">
                <FiCalendar className="text-[#E23744]" />
                <span>
                  {timeframe === "today"
                    ? "Today (Last 24 Hours)"
                    : timeframe === "week"
                      ? "Past 7 Days Aggregated"
                      : timeframe === "month"
                        ? "Past 30 Days Aggregated"
                        : "All-Time Platform Operations"}
                </span>
              </div>
            </div>

            <div className="flex bg-gray-100 dark:bg-zinc-800/80 p-1.5 rounded-2xl gap-1 shrink-0">
              {[
                { id: "today", label: "Today" },
                { id: "week", label: "Last 7 Days" },
                { id: "month", label: "Last 30 Days" },
                { id: "all", label: "All Time" },
              ].map((tf) => (
                <button
                  key={tf.id}
                  onClick={() => setTimeframe(tf.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${timeframe === tf.id
                      ? "bg-white dark:bg-zinc-700 text-[#E23744] dark:text-white shadow-xs"
                      : "text-gray-600 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-zinc-200"
                    }`}
                >
                  {tf.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <motion.div
              whileHover={{ y: -3 }}
              className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-gray-200/80 dark:border-zinc-800/80 shadow-xs relative overflow-hidden"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                  <FiShoppingBag size={22} />
                </div>
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-900/40">
                  {currentKPI.orders} Orders
                </span>
              </div>
              <p className="text-xs font-bold text-gray-500 dark:text-zinc-400 uppercase tracking-wider">
                {currentKPI.label} Gross Volume (GMV)
              </p>
              <h3 className="text-2xl sm:text-3xl font-black tracking-tight text-gray-900 dark:text-white mt-1">
                ₹{currentKPI.gmv.toLocaleString()}
              </h3>
              <p className="text-[11px] text-gray-400 dark:text-zinc-500 mt-2 flex items-center gap-1">
                <span>Total order value processed on Vingo</span>
              </p>
              <div className="absolute -bottom-6 -right-6 w-20 h-20 rounded-full bg-blue-500/5 pointer-events-none"></div>
            </motion.div>

            <motion.div
              whileHover={{ y: -3 }}
              className="p-5 rounded-3xl bg-gradient-to-br from-white to-emerald-50/30 dark:from-zinc-900 dark:to-emerald-950/20 border border-emerald-200/80 dark:border-emerald-900/50 shadow-xs relative overflow-hidden"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <FiTrendingUp size={22} />
                </div>
                <span className="text-[11px] font-black px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                  {summaryData.takeRate}% Take Rate
                </span>
              </div>
              <p className="text-xs font-bold text-emerald-800 dark:text-emerald-400 uppercase tracking-wider">
                {currentKPI.label} Net Vingo Profit
              </p>
              <h3 className="text-2xl sm:text-3xl font-black tracking-tight text-emerald-600 dark:text-emerald-400 mt-1">
                ₹{currentKPI.revenue.toLocaleString()}
              </h3>
              <p className="text-[11px] text-gray-500 dark:text-zinc-400 mt-2">
                Comm + ₹8 Fee + Gold Subs (₹{(summaryData.totalGoldSubscriptionRevenue || 0).toLocaleString()}) − Subsidy − Coupons
              </p>
              <div className="absolute -bottom-6 -right-6 w-20 h-20 rounded-full bg-emerald-500/10 pointer-events-none"></div>
            </motion.div>

            <motion.div
              whileHover={{ y: -3 }}
              className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-gray-200/80 dark:border-zinc-800/80 shadow-xs relative overflow-hidden"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-[#E23744] dark:text-rose-400 flex items-center justify-center">
                  <MdStorefront size={22} />
                </div>
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-400">
                  Net After Comm/Tax/PG
                </span>
              </div>
              <p className="text-xs font-bold text-gray-500 dark:text-zinc-400 uppercase tracking-wider">
                Merchant Disbursements
              </p>
              <h3 className="text-2xl sm:text-3xl font-black tracking-tight text-gray-900 dark:text-white mt-1">
                ₹{(summaryData.totalMerchantPayouts || 0).toLocaleString()}
              </h3>
              <p className="text-[11px] text-gray-400 dark:text-zinc-500 mt-2">
                Settled ₹{(summaryData.merchantSettled || 0).toLocaleString()} • Due ₹{(summaryData.merchantPending || 0).toLocaleString()}
              </p>
              <div className="absolute -bottom-6 -right-6 w-20 h-20 rounded-full bg-rose-500/5 pointer-events-none"></div>
            </motion.div>

            <motion.div
              whileHover={{ y: -3 }}
              className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-gray-200/80 dark:border-zinc-800/80 shadow-xs relative overflow-hidden"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <MdOutlineDeliveryDining size={24} />
                </div>
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-900/40">
                  Fleet Dues
                </span>
              </div>
              <p className="text-xs font-bold text-gray-500 dark:text-zinc-400 uppercase tracking-wider">
                Rider Trip Payouts & Tips
              </p>
              <h3 className="text-2xl sm:text-3xl font-black tracking-tight text-amber-600 dark:text-amber-400 mt-1">
                ₹{(summaryData.totalDeliveryPayouts || 0).toLocaleString()}
              </h3>
              <p className="text-[11px] text-gray-400 dark:text-zinc-500 mt-2">
                ₹{summaryData.totalDeliveryFees?.toLocaleString() || 0} trip pay + ₹
                {summaryData.totalTips?.toLocaleString() || 0} tips
              </p>
              <div className="absolute -bottom-6 -right-6 w-20 h-20 rounded-full bg-amber-500/5 pointer-events-none"></div>
            </motion.div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3 p-4 rounded-3xl bg-white dark:bg-zinc-900 border border-gray-200/80 dark:border-zinc-800/80 shadow-xs">
            <div className="p-3 rounded-2xl bg-gray-50 dark:bg-zinc-800/50">
              <span className="text-[11px] font-bold text-gray-400 dark:text-zinc-500 uppercase">
                Avg Order Value
              </span>
              <div className="text-lg font-black text-gray-900 dark:text-white mt-0.5">
                ₹{summaryData.averageOrderValue || 0}
              </div>
            </div>
            <div className="p-3 rounded-2xl bg-gray-50 dark:bg-zinc-800/50">
              <span className="text-[11px] font-bold text-gray-400 dark:text-zinc-500 uppercase">
                Platform Fees (₹8)
              </span>
              <div className="text-lg font-black text-indigo-600 dark:text-indigo-400 mt-0.5">
                ₹{(summaryData.totalPlatformFees || 0).toLocaleString()}
              </div>
            </div>
            <div className="p-3 rounded-2xl bg-gray-50 dark:bg-zinc-800/50">
              <span className="text-[11px] font-bold text-gray-400 dark:text-zinc-500 uppercase">
                20% Commission
              </span>
              <div className="text-lg font-black text-[#E23744] dark:text-rose-400 mt-0.5">
                ₹{(summaryData.totalCommission || 0).toLocaleString()}
              </div>
            </div>
            <div className="p-3 rounded-2xl bg-gray-50 dark:bg-zinc-800/50">
              <span className="text-[11px] font-bold text-gray-400 dark:text-zinc-500 uppercase">
                Govt. Tax Pool (GST)
              </span>
              <div className="text-lg font-black text-purple-600 dark:text-purple-400 mt-0.5">
                ₹{(summaryData.totalTaxPool || 0).toLocaleString()}
              </div>
            </div>
            <div className="p-3 rounded-2xl bg-gray-50 dark:bg-zinc-800/50">
              <span className="text-[11px] font-bold text-gray-400 dark:text-zinc-500 uppercase">
                Delivery Subsidy
              </span>
              <div className="text-lg font-black text-amber-600 dark:text-amber-400 mt-0.5">
                -₹{(summaryData.totalDeliverySubsidy || 0).toLocaleString()}
              </div>
            </div>
            <div className="p-3 rounded-2xl bg-gray-50 dark:bg-zinc-800/50">
              <span className="text-[11px] font-bold text-gray-400 dark:text-zinc-500 uppercase">
                Gold Subs ({summaryData.activeGoldMembersCount || 0})
              </span>
              <div className="text-lg font-black text-amber-600 dark:text-amber-400 mt-0.5">
                ₹{(summaryData.totalGoldSubscriptionRevenue || 0).toLocaleString()}
              </div>
            </div>
            <div className="p-3 rounded-2xl bg-gray-50 dark:bg-zinc-800/50">
              <span className="text-[11px] font-bold text-gray-400 dark:text-zinc-500 uppercase">
                COD Cash Due
              </span>
              <div className="text-lg font-black text-blue-600 dark:text-blue-400 mt-0.5">
                ₹{(summaryData.totalCodCashOutstanding || 0).toLocaleString()}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-gray-200/80 dark:border-zinc-800/80 shadow-xs flex flex-col justify-between">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
                <div>
                  <h3 className="font-extrabold text-base sm:text-lg text-gray-900 dark:text-white flex items-center gap-2">
                    <FiPieChart className="text-[#E23744]" />
                    7-Day Platform GMV vs. Net Earnings
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-zinc-400">
                    Daily gross order flow vs. Vingo commission & platform fees
                  </p>
                </div>

                <div className="flex items-center gap-4 text-xs font-bold">
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-md bg-blue-500"></span>
                    <span className="text-gray-600 dark:text-zinc-400">GMV</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-md bg-emerald-500"></span>
                    <span className="text-gray-600 dark:text-zinc-400">Vingo Profit</span>
                  </div>
                </div>
              </div>

              <div className="h-56 sm:h-64 flex items-end justify-between gap-2 sm:gap-4 pt-6 pb-2 px-2 border-b border-gray-100 dark:border-zinc-800">
                {last7Days.map((day, idx) => {
                  const gmvHeight = Math.max(
                    Math.round(((day.gmv || 0) / maxChartValue) * 100),
                    8
                  );
                  const revHeight = Math.max(
                    Math.round(((day.platformRevenue || 0) / maxChartValue) * 100),
                    6
                  );

                  return (
                    <div key={idx} className="flex-1 flex flex-col items-center gap-2 group relative">
                      <div className="absolute -top-16 bg-gray-900 dark:bg-zinc-800 text-white text-[10px] py-1.5 px-2.5 rounded-xl shadow-lg opacity-0 group-hover:opacity-100 transition pointer-events-none z-20 whitespace-nowrap text-center">
                        <div className="font-bold text-zinc-300">
                          {day.day}, {day.date}
                        </div>
                        <div className="text-blue-300">GMV: ₹{day.gmv.toLocaleString()}</div>
                        <div className="text-emerald-300">
                          Profit: ₹{day.platformRevenue.toLocaleString()}
                        </div>
                        <div className="text-gray-400">{day.orders} orders</div>
                      </div>

                      <div className="w-full flex items-end justify-center gap-1 h-44 sm:h-48">
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: `${gmvHeight}%` }}
                          transition={{ duration: 0.5, delay: idx * 0.05 }}
                          className="w-1/2 max-w-[18px] bg-gradient-to-t from-blue-600 to-blue-400 rounded-t-lg group-hover:brightness-110 transition shadow-xs"
                        ></motion.div>
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: `${revHeight}%` }}
                          transition={{ duration: 0.5, delay: 0.1 + idx * 0.05 }}
                          className="w-1/2 max-w-[18px] bg-gradient-to-t from-emerald-600 to-emerald-400 rounded-t-lg group-hover:brightness-110 transition shadow-xs"
                        ></motion.div>
                      </div>

                      <span className="text-[11px] font-bold text-gray-500 dark:text-zinc-400">
                        {day.day}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-between text-xs text-gray-400 dark:text-zinc-500 pt-3">
                <span>Past 7 Days Timeline</span>
                <span>Updated in real-time</span>
              </div>
            </div>

            <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-gray-200/80 dark:border-zinc-800/80 shadow-xs flex flex-col justify-between">
              <div>
                <h3 className="font-extrabold text-base sm:text-lg text-gray-900 dark:text-white flex items-center gap-2 mb-1">
                  <MdPayments className="text-emerald-500" />
                  Payment Channels Split
                </h3>
                <p className="text-xs text-gray-500 dark:text-zinc-400 mb-6">
                  Online Razorpay / UPI vs Cash on Delivery (COD)
                </p>

                <div className="space-y-5">
                  <div>
                    <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                      <span className="flex items-center gap-1.5 text-blue-600 dark:text-blue-400">
                        <FiCreditCard /> Online / UPI (Instant Settlement)
                      </span>
                      <span className="text-gray-900 dark:text-white">
                        ₹{(summaryData.paymentSplit?.onlineGMV || 0).toLocaleString()} (
                        {summaryData.paymentSplit?.onlinePercent || 0}%)
                      </span>
                    </div>
                    <div className="w-full h-3 rounded-full bg-gray-100 dark:bg-zinc-800 overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{
                          width: `${summaryData.paymentSplit?.onlinePercent || 0}%`,
                        }}
                        transition={{ duration: 0.8 }}
                        className="h-full bg-gradient-to-r from-blue-600 to-indigo-500 rounded-full"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                      <span className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                        <FaMoneyBillWave /> Cash on Delivery (COD)
                      </span>
                      <span className="text-gray-900 dark:text-white">
                        ₹{(summaryData.paymentSplit?.codGMV || 0).toLocaleString()} (
                        {summaryData.paymentSplit?.codPercent || 0}%)
                      </span>
                    </div>
                    <div className="w-full h-3 rounded-full bg-gray-100 dark:bg-zinc-800 overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{
                          width: `${summaryData.paymentSplit?.codPercent || 0}%`,
                        }}
                        transition={{ duration: 0.8 }}
                        className="h-full bg-gradient-to-r from-amber-500 to-orange-500 rounded-full"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-6 p-4 rounded-2xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/60 dark:border-rose-900/40 text-xs space-y-2">
                <div className="font-extrabold text-[#E23744] dark:text-rose-400 flex items-center gap-1.5">
                  <FiShield /> Vingo Treasury Model (Zomato Standard)
                </div>
                <p className="text-gray-600 dark:text-zinc-300 leading-relaxed text-[11px]">
                  Merchants earn Food + Packaging minus 20% commission, 18% GST on commission, and 2% online PG fee. Delivery partners receive ₹40 base + ₹10/km (&gt;2 km) + 100% tips, while COD collections track against rider cash-in-hand. Vingo retains Commission + ₹8 Platform Fee + Customer Delivery Fee − Rider Delivery Pay − Admin Coupons.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 border-b border-gray-200 dark:border-zinc-800 pb-3">
            <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide">
              {[
                {
                  id: "ledger",
                  label: "Platform Order Ledger",
                  icon: MdOutlineReceiptLong,
                  count: filteredLedger.length,
                },
                {
                  id: "topShops",
                  label: "Top Restaurants by GMV",
                  icon: MdStorefront,
                  count: topShops.length,
                },
                {
                  id: "topRiders",
                  label: "Top Delivery Partners",
                  icon: MdOutlineDeliveryDining,
                  count: topDeliveryPartners.length,
                },
              ].map((t) => {
                const Icon = t.icon;
                const isActive = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setActiveTab(t.id)}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl font-extrabold text-xs sm:text-sm transition-all whitespace-nowrap cursor-pointer ${isActive
                        ? "bg-[#E23744] text-white shadow-md shadow-rose-500/20"
                        : "bg-white dark:bg-zinc-900 text-gray-600 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800 border border-gray-200 dark:border-zinc-800"
                      }`}
                  >
                    <Icon size={16} />
                    <span>{t.label}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] ${isActive
                          ? "bg-white/20 text-white"
                          : "bg-gray-100 dark:bg-zinc-800 text-gray-500 dark:text-zinc-400"
                        }`}
                    >
                      {t.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {activeTab === "ledger" && (
            <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-gray-200/80 dark:border-zinc-800/80 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <FiSearch
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 dark:text-zinc-500"
                    size={16}
                  />
                  <input
                    type="text"
                    placeholder="Search Order ID, Customer, Restaurant or Rider..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 rounded-2xl bg-gray-50 dark:bg-zinc-800/80 border border-gray-200 dark:border-zinc-700 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#E23744]/30"
                  />
                </div>

                <div className="flex items-center gap-1.5 bg-gray-100 dark:bg-zinc-800 p-1 rounded-2xl shrink-0">
                  {[
                    { id: "all", label: "All Modes" },
                    { id: "online", label: "Online" },
                    { id: "cod", label: "COD" },
                  ].map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setPaymentFilter(f.id)}
                      className={`px-3 py-1 rounded-xl text-xs font-bold transition cursor-pointer ${paymentFilter === f.id
                          ? "bg-white dark:bg-zinc-700 text-[#E23744] dark:text-white shadow-xs"
                          : "text-gray-500 dark:text-zinc-400 hover:text-gray-900"
                        }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredLedger.length === 0 ? (
                <div className="text-center py-16 text-gray-400 dark:text-zinc-500 space-y-2">
                  <MdOutlineReceiptLong size={40} className="mx-auto text-gray-300 dark:text-zinc-600" />
                  <p className="font-bold text-sm">No financial transaction records matched</p>
                  <p className="text-xs">Delivered customer orders will automatically appear here.</p>
                </div>
              ) : (
                <div className="overflow-x-auto scrollbar-hide -mx-6 sm:mx-0">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-gray-100 dark:border-zinc-800 text-[11px] font-black uppercase text-gray-400 dark:text-zinc-500 tracking-wider">
                        <th className="py-3 px-4">Order ID & Date</th>
                        <th className="py-3 px-4">Customer</th>
                        <th className="py-3 px-4">Restaurant</th>
                        <th className="py-3 px-4">Rider</th>
                        <th className="py-3 px-4 text-right">GMV Total</th>
                        <th className="py-3 px-4 text-right">Merchant Net</th>
                        <th className="py-3 px-4 text-right">Rider Pay</th>
                        <th className="py-3 px-4 text-right text-emerald-600 dark:text-emerald-400">
                          Vingo Net
                        </th>
                        <th className="py-3 px-4 text-center">Payment</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-zinc-800/60 font-medium">
                      {filteredLedger.map((order) => (
                        <tr
                          key={order.orderId}
                          className="hover:bg-gray-50/80 dark:hover:bg-zinc-800/40 transition-colors"
                        >
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className="font-extrabold text-gray-900 dark:text-white">
                              #{order.orderId?.slice(-6).toUpperCase()}
                            </span>
                            <div className="text-[10px] text-gray-400 dark:text-zinc-500">
                              {new Date(order.date).toLocaleDateString("en-IN", {
                                day: "numeric",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </div>
                          </td>

                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="font-bold text-gray-800 dark:text-zinc-200">
                              {order.customer?.name || "Customer"}
                            </div>
                            <div className="text-[10px] text-gray-400 dark:text-zinc-500">
                              {order.customer?.mobile || order.customer?.email || "App User"}
                            </div>
                          </td>

                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="font-bold text-gray-800 dark:text-zinc-200 flex items-center gap-1">
                              <MdStorefront className="text-[#E23744]" />
                              <span>{order.shop?.name || "Restaurant"}</span>
                            </div>
                            <div className="text-[10px] text-gray-400 dark:text-zinc-500">
                              {order.shop?.city || "Jamalpur"}
                            </div>
                          </td>

                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="font-bold text-gray-700 dark:text-zinc-300 flex items-center gap-1">
                              <MdOutlineDeliveryDining className="text-amber-500" />
                              <span>{order.deliveryBoy?.name || "Assigned Partner"}</span>
                            </div>
                            <div className="text-[10px] text-gray-400 dark:text-zinc-500">
                              Trip: ₹{order.riderDeliveryCost ?? order.deliveryFee ?? 0}
                              {order.tipAmount > 0 && ` + Tip ₹${order.tipAmount}`}
                            </div>
                          </td>

                          <td className="py-3.5 px-4 text-right font-black text-gray-900 dark:text-white whitespace-nowrap">
                            <div>₹{order.totalAmount?.toLocaleString()}</div>
                            {(order.totalTaxPool ?? 0) > 0 && (
                              <div className="text-[10px] font-normal text-purple-500">
                                Tax Pool ₹{order.totalTaxPool}
                              </div>
                            )}
                          </td>

                          <td className="py-3.5 px-4 text-right text-gray-600 dark:text-zinc-300 whitespace-nowrap font-bold">
                            <div>₹{order.merchantPayout?.toLocaleString()}</div>
                            <div className="text-[10px] font-normal text-gray-400">
                              -{order.commissionRate ?? 20}% Comm
                            </div>
                          </td>

                          <td className="py-3.5 px-4 text-right text-amber-600 dark:text-amber-400 whitespace-nowrap font-bold">
                            ₹{(order.riderTotalPayout ?? ((order.deliveryFee || 0) + (order.tipAmount || 0))).toLocaleString()}
                          </td>

                          <td
                            className={`py-3.5 px-4 text-right whitespace-nowrap font-black ${(order.platformNetEarning ?? 0) >= 0
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-rose-500"
                              }`}
                          >
                            {(order.platformNetEarning ?? 0) >= 0 ? "+" : ""}₹{order.platformNetEarning?.toLocaleString()}
                          </td>

                          <td className="py-3.5 px-4 text-center whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${order.paymentMethod?.toLowerCase() === "online"
                                  ? "bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-900/40"
                                  : "bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-900/40"
                                }`}
                            >
                              {order.paymentMethod?.toUpperCase() || "COD"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {activeTab === "topShops" && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {topShops.map((shop, index) => (
                <motion.div
                  key={shop.shopId || index}
                  whileHover={{ y: -3 }}
                  className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-gray-200/80 dark:border-zinc-800/80 shadow-xs flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-12 h-12 rounded-2xl overflow-hidden bg-gray-100 dark:bg-zinc-800 shrink-0 border border-gray-200 dark:border-zinc-700">
                        {shop.image ? (
                          <img
                            src={shop.image}
                            alt={shop.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[#E23744]">
                            <MdStorefront size={22} />
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-amber-500 text-white font-black text-[10px] flex items-center justify-center">
                            #{index + 1}
                          </span>
                          <h4 className="font-extrabold text-sm text-gray-900 dark:text-white truncate">
                            {shop.name}
                          </h4>
                        </div>
                        <p className="text-xs text-gray-400 dark:text-zinc-500 mt-0.5">
                          {shop.city || "Jamalpur Hub"} • {shop.ordersCount || 0} Delivered
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2 py-3 border-y border-gray-100 dark:border-zinc-800 text-xs">
                      <div className="flex justify-between">
                        <span className="text-gray-500 dark:text-zinc-400">Total Food GMV:</span>
                        <span className="font-black text-gray-900 dark:text-white">
                          ₹{(shop.gmv || 0).toLocaleString()}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500 dark:text-zinc-400">
                          Vingo Commission ({shop.commissionRate ?? 20}%):
                        </span>
                        <span className="font-black text-emerald-600 dark:text-emerald-400">
                          +₹{(shop.commission || 0).toLocaleString()}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500 dark:text-zinc-400">Merchant Net Payout:</span>
                        <span className="font-bold text-gray-700 dark:text-zinc-300">
                          ₹{(shop.merchantPayout || 0).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 flex items-center justify-between text-xs">
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                      <FiCheckCircle size={13} /> Active Merchant
                    </span>
                    <button
                      onClick={() => navigate("/vingo-owner?tab=shops")}
                      className="text-[#E23744] hover:underline font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <span>Manage Shop</span>
                      <FiChevronRight size={13} />
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>
          )}

          {activeTab === "topRiders" && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {topDeliveryPartners.map((rider, index) => (
                <motion.div
                  key={rider.riderId || index}
                  whileHover={{ y: -3 }}
                  className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-gray-200/80 dark:border-zinc-800/80 shadow-xs flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                        <FaMotorcycle size={22} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-amber-500 text-white font-black text-[10px] flex items-center justify-center">
                            #{index + 1}
                          </span>
                          <h4 className="font-extrabold text-sm text-gray-900 dark:text-white truncate">
                            {rider.name}
                          </h4>
                        </div>
                        <p className="text-xs text-gray-400 dark:text-zinc-500 mt-0.5">
                          {rider.vehicleNumber || "Fleet Partner"} • {rider.mobile || ""}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2 py-3 border-y border-gray-100 dark:border-zinc-800 text-xs">
                      <div className="flex justify-between">
                        <span className="text-gray-500 dark:text-zinc-400">Completed Deliveries:</span>
                        <span className="font-black text-gray-900 dark:text-white">
                          {rider.ordersCompleted || 0} Orders
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500 dark:text-zinc-400">Total Rider Payout:</span>
                        <span className="font-black text-amber-600 dark:text-amber-400">
                          ₹{(rider.totalEarnings || 0).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 flex items-center justify-between text-xs">
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                      <FiCheckCircle size={13} /> Active Fleet
                    </span>
                    <button
                      onClick={() => navigate("/vingo-owner?tab=delivery")}
                      className="text-[#E23744] hover:underline font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <span>View Partner</span>
                      <FiChevronRight size={13} />
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </main>

        <AnimatePresence>
          {showPayoutModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 15 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 15 }}
                className="w-full max-w-lg bg-white dark:bg-zinc-900 rounded-3xl border border-gray-200 dark:border-zinc-800 shadow-2xl p-6 sm:p-7 space-y-5"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#E23744] to-amber-500 text-white flex items-center justify-center shadow-md">
                      <MdOutlineAccountBalance size={24} />
                    </div>
                    <div>
                      <h3 className="font-black text-lg text-gray-900 dark:text-white">
                        Platform Treasury Settlement
                      </h3>
                      <p className="text-xs text-gray-500 dark:text-zinc-400">
                        Disburse platform reserves or settle merchant/rider balances
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowPayoutModal(false)}
                    className="p-2 rounded-xl bg-gray-100 dark:bg-zinc-800 text-gray-400 hover:text-gray-700 dark:hover:text-zinc-200 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <form onSubmit={handleProcessPayout} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-zinc-300 mb-1.5">
                      Settlement Stream
                    </label>
                    <select
                      value={payoutType}
                      onChange={(e) => setPayoutType(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#E23744]"
                    >
                      <option value="platform_reserve">
                        Platform Profit Reserve Withdrawal (Company Account)
                      </option>
                      <option value="merchant_batch">Batch Restaurant Merchants Payout</option>
                      <option value="delivery_fleet">Delivery Fleet Trip Earnings Payout</option>
                    </select>
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-1.5">
                      <label className="block text-xs font-bold text-gray-700 dark:text-zinc-300">
                        Disbursement Amount (₹)
                      </label>
                      <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                        Available:{" "}
                        ₹
                        {(
                          (payoutType === "merchant_batch"
                            ? summaryData.merchantPending
                            : payoutType === "delivery_fleet"
                              ? summaryData.totalDeliveryPayouts
                              : summaryData.availablePlatformProfit ?? summaryData.totalPlatformRevenue) || 0
                        ).toLocaleString()}
                      </span>
                    </div>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-gray-400 text-base">
                        ₹
                      </span>
                      <input
                        type="number"
                        required
                        min="1"
                        placeholder="Enter amount..."
                        value={payoutAmount}
                        onChange={(e) => setPayoutAmount(e.target.value)}
                        className="w-full pl-9 pr-4 py-2.5 rounded-2xl bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 text-sm font-extrabold focus:outline-none focus:ring-2 focus:ring-[#E23744]"
                      />
                    </div>

                    <div className="flex gap-2 mt-2">
                      {[
                        { label: "₹5,000", val: 5000 },
                        { label: "₹10,000", val: 10000 },
                        { label: "₹25,000", val: 25000 },
                        {
                          label: "All Available",
                          val:
                            (payoutType === "merchant_batch"
                              ? summaryData.merchantPending
                              : payoutType === "delivery_fleet"
                                ? summaryData.totalDeliveryPayouts
                                : summaryData.availablePlatformProfit ?? summaryData.totalPlatformRevenue) || 0,
                        },
                      ].map((pill, i) => (
                        <button
                          type="button"
                          key={i}
                          onClick={() => setPayoutAmount(pill.val)}
                          className="px-2.5 py-1 rounded-xl bg-gray-100 dark:bg-zinc-800 text-[11px] font-bold text-gray-600 dark:text-zinc-400 hover:bg-gray-200 cursor-pointer"
                        >
                          {pill.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-zinc-300 mb-1.5">
                      Bank Account / UPI VPA Destination
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g., vingo.treasury@icici or 9876543210@paytm"
                      value={accountDetails}
                      onChange={(e) => setAccountDetails(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-2xl bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#E23744]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-zinc-300 mb-1.5">
                      Treasury Reference Note
                    </label>
                    <input
                      type="text"
                      value={payoutNote}
                      onChange={(e) => setPayoutNote(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-2xl bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#E23744]"
                    />
                  </div>

                  <div className="pt-2 flex items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setShowPayoutModal(false)}
                      className="px-4 py-2.5 rounded-2xl bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-400 text-xs font-bold hover:bg-gray-200 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isProcessingPayout}
                      className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-[#E23744] via-rose-600 to-amber-600 text-white text-xs sm:text-sm font-black shadow-md shadow-rose-500/25 hover:from-rose-600 hover:to-amber-500 transition active:scale-95 cursor-pointer disabled:opacity-50"
                    >
                      {isProcessingPayout ? (
                        <>
                          <FiRefreshCw className="animate-spin" size={15} />
                          <span>Processing Bank Wire...</span>
                        </>
                      ) : (
                        <>
                          <FiCheckCircle size={15} />
                          <span>Execute Settlement</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default VingoEarnings;
