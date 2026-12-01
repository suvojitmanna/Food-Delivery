import { useState, useEffect, useMemo } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import {
  FiArrowLeft,
  FiRefreshCw,
  FiTrendingUp,
  FiCheckCircle,
  FiDollarSign,
  FiAward,
  FiClock,
  FiNavigation,
  FiSearch,
  FiShield,
  FiCreditCard,
  FiX,
  FiTruck,
} from "react-icons/fi";
import { MdOutlineDeliveryDining, MdOutlineAccountBalanceWallet } from "react-icons/md";
import { serverUrl } from "../config";
import toast from "react-hot-toast";
import Nav from "../components/Nav";
import { RiderBottomNav } from "../components/deliveryBoyDashboard/index.js";

const DeliveryEarnings = () => {
  const navigate = useNavigate();
  const { userData } = useSelector((state) => state.user);

  const [period, setPeriod] = useState("today");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [earningsData, setEarningsData] = useState({
    summary: {
      totalEarnings: 0,
      totalBasePay: 0,
      totalDistancePay: 0,
      todayEarnings: 0,
      weekEarnings: 0,
      monthEarnings: 0,
      totalDeliveries: 0,
      todayDeliveries: 0,
      weekDeliveries: 0,
      monthDeliveries: 0,
      totalTips: 0,
      totalDistanceKm: 0,
      avgPerOrder: 0,
      inProgressCount: 0,
      codCashCollected: 0,
      codCashDeposited: 0,
      codCashInHand: 0,
      totalWithdrawn: 0,
      netWalletBalance: 0,
      availableForCashout: 0,
      codSettlementDue: 0,
    },
    last7Days: [],
    completedDeliveries: [],
    inProgressDeliveries: [],
    payoutHistory: [],
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [deliveryFilter, setDeliveryFilter] = useState("all");
  const [showPayoutModal, setShowPayoutModal] = useState(false);
  const [payoutProcessing, setPayoutProcessing] = useState(false);
  const [selectedUpi, setSelectedUpi] = useState("");

  const savedBank =
    earningsData.partner?.bankDetails || earningsData.deliveryPartner?.bankDetails || userData?.bankDetails || {};
  const payoutDestinations = [];
  if (savedBank?.upiId) {
    payoutDestinations.push({
      id: savedBank.upiId,
      label: "Saved UPI ID",
      sub: savedBank.upiId,
    });
  }
  if (savedBank?.accountNumber) {
    payoutDestinations.push({
      id: "bank_transfer",
      label: `${savedBank.bankName || "Bank"} Account`,
      sub: `A/C: ••••${savedBank.accountNumber.slice(-4)} (${savedBank.ifscCode || "IFSC"})`,
    });
  }
  if (payoutDestinations.length === 0) {
    payoutDestinations.push({
      id: "setup_required",
      label: "Bank / UPI Not Linked Yet",
      sub: "Add payout account in Rider Onboarding & KYC",
    });
  }

  const activePayoutId = payoutDestinations.some((d) => d.id === selectedUpi)
    ? selectedUpi
    : payoutDestinations[0]?.id || "";

  useEffect(() => {
    let ignore = false;
    const loadEarnings = async () => {
      try {
        const response = await axios.get(`${serverUrl}/api/order/delivery-earnings`, {
          withCredentials: true,
        });
        if (!ignore && response.data.success) {
          setEarningsData(response.data);
        }
      } catch (error) {
        if (!ignore) {
          console.error("Failed to load earnings:", error);
          toast.error(error.response?.data?.message || "Failed to load earnings details");
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };

    loadEarnings();
    return () => {
      ignore = true;
    };
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const response = await axios.get(`${serverUrl}/api/order/delivery-earnings`, {
        withCredentials: true,
      });
      if (response.data.success) {
        setEarningsData(response.data);
      }
    } catch (error) {
      console.error("Failed to refresh earnings:", error);
      toast.error("Failed to refresh earnings");
    } finally {
      setRefreshing(false);
    }
  };

  const summary = useMemo(() => earningsData.summary || {}, [earningsData.summary]);
  const completedDeliveries = useMemo(() => earningsData.completedDeliveries || [], [earningsData.completedDeliveries]);
  const inProgressDeliveries = useMemo(() => earningsData.inProgressDeliveries || [], [earningsData.inProgressDeliveries]);
  const last7Days = useMemo(() => earningsData.last7Days || [], [earningsData.last7Days]);

  const currentPeriodMetrics = useMemo(() => {
    if (period === "today") {
      return {
        earnings: summary.todayEarnings || 0,
        deliveries: summary.todayDeliveries || 0,
        label: "Today's Total Earning",
        subtext: "Calculated since midnight today",
      };
    }
    if (period === "week") {
      return {
        earnings: summary.weekEarnings || 0,
        deliveries: summary.weekDeliveries || 0,
        label: "This Week's Earning",
        subtext: "Monday to Sunday active cycle",
      };
    }
    if (period === "month") {
      return {
        earnings: summary.monthEarnings || 0,
        deliveries: summary.monthDeliveries || 0,
        label: "This Month's Earning",
        subtext: "Current billing month accumulation",
      };
    }
    return {
      earnings: summary.totalEarnings || 0,
      deliveries: summary.totalDeliveries || 0,
      label: "Lifetime Total Earning",
      subtext: "All completed deliveries on Vingo",
    };
  }, [period, summary]);

  const maxChartEarning = useMemo(() => {
    if (!last7Days.length) return 100;
    const max = Math.max(...last7Days.map((d) => d.earnings || 0));
    return max > 0 ? max : 100;
  }, [last7Days]);

  const filteredDeliveries = useMemo(() => {
    let list = completedDeliveries;

    if (deliveryFilter === "today") {
      const todayStr = new Date().toDateString();
      list = list.filter((del) => new Date(del.deliveredAt).toDateString() === todayStr);
    } else if (deliveryFilter === "inprogress") {
      list = inProgressDeliveries;
    }

    if (!searchQuery.trim()) return list;

    const query = searchQuery.toLowerCase().trim();
    return list.filter((del) =>
      del.orderId?.toLowerCase().includes(query) ||
      del.shopName?.toLowerCase().includes(query) ||
      del.customerName?.toLowerCase().includes(query) ||
      del.deliveryAddress?.toLowerCase().includes(query)
    );
  }, [completedDeliveries, inProgressDeliveries, deliveryFilter, searchQuery]);

  const handleTriggerPayout = async () => {
    const codDue = summary.codSettlementDue || 0;
    const available = summary.availableForCashout || 0;

    if (codDue > 0) {
      try {
        setPayoutProcessing(true);
        const { data } = await axios.post(
          `${serverUrl}/api/order/delivery-cod-settle`,
          {
            amount: codDue,
            accountDetails: "vingo.cod@icici",
          },
          { withCredentials: true }
        );
        if (data.success) {
          toast.success(data.message || `Deposited ₹${codDue} COD cash to Vingo!`);
          setShowPayoutModal(false);
          await handleRefresh();
        }
      } catch (error) {
        toast.error(error.response?.data?.message || "COD settlement failed");
      } finally {
        setPayoutProcessing(false);
      }
      return;
    }

    if (activePayoutId === "setup_required") {
      setShowPayoutModal(false);
      navigate("/partner-registration");
      return;
    }
    if (available <= 0) {
      toast.error("No withdrawable wallet balance available yet.");
      return;
    }
    const chosenLabel =
      payoutDestinations.find((d) => d.id === activePayoutId)?.sub ||
      activePayoutId;
    try {
      setPayoutProcessing(true);
      const { data } = await axios.post(
        `${serverUrl}/api/order/delivery-payout`,
        {
          amount: available,
          accountDetails: chosenLabel,
        },
        { withCredentials: true }
      );
      if (data.success) {
        toast.success(data.message || `₹${available} sent to ${chosenLabel}!`);
        setShowPayoutModal(false);
        await handleRefresh();
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to withdraw payout");
    } finally {
      setPayoutProcessing(false);
    }
  };

  const todayDeliveriesCount = summary.todayDeliveries || 0;
  const targetLevel1 = 5;
  const targetLevel2 = 10;
  const targetLevel3 = 15;
  const nextTarget = todayDeliveriesCount < targetLevel1 ? targetLevel1 : todayDeliveriesCount < targetLevel2 ? targetLevel2 : targetLevel3;
  const targetProgress = Math.min(100, Math.round((todayDeliveriesCount / nextTarget) * 100));

  return (
    <div className="w-full min-h-screen bg-[#F4F5F7] dark:bg-[black] text-slate-800 dark:text-zinc-100 transition-colors duration-200 pb-28 font-sans">
      <Nav />

      <main className="w-full max-w-5xl mx-auto px-4 sm:px-6 pt-24 sm:pt-18">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-gray-200 dark:border-zinc-800">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate("/")}
              className="p-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 text-gray-700 dark:text-zinc-200 hover:bg-gray-100 dark:hover:bg-zinc-800 transition cursor-pointer shadow-sm"
              aria-label="Back to deliveries"
            >
              <FiArrowLeft size={20} />
            </button>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight">
                  Partner Earnings
                </h1>
                {userData?.deliveryOnboardingStatus === "verified" ? (
                  <span
                    className={`flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${userData?.isDutyOnline !== false
                        ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/40"
                        : "bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-800/40"
                      }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${userData?.isDutyOnline !== false
                          ? "bg-emerald-500 animate-pulse"
                          : "bg-amber-500"
                        }`}
                    ></span>
                    {userData?.isDutyOnline !== false
                      ? "Verified • On Duty"
                      : "Verified • Off Duty"}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => navigate("/partner-registration")}
                    className="flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/40 text-[#E23744] border border-rose-200 dark:border-rose-800/40 cursor-pointer"
                  >
                    <FiShield size={11} />
                    <span>
                      {userData?.deliveryOnboardingStatus === "under_review"
                        ? "KYC Under Review"
                        : "Complete KYC"}
                    </span>
                  </button>
                )}
              </div>
              <p className="text-xs text-gray-500 dark:text-zinc-400 mt-0.5">
                {userData?.fullName || "Delivery Partner"} • Automatic weekly payouts every Tuesday
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={handleRefresh}
              disabled={refreshing || loading}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 text-xs font-bold text-gray-700 dark:text-zinc-300 hover:bg-gray-50 dark:hover:bg-zinc-800 transition cursor-pointer shadow-sm disabled:opacity-50"
            >
              <FiRefreshCw size={14} className={refreshing ? "animate-spin text-[#E23744]" : ""} />
              <span>{refreshing ? "Updating..." : "Refresh"}</span>
            </button>
            <button
              onClick={() => setShowPayoutModal(true)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-white text-xs font-bold transition shadow-sm active:scale-95 cursor-pointer ${(summary.codSettlementDue || 0) > 0
                  ? "bg-amber-600 hover:bg-amber-700"
                  : "bg-[#E23744] hover:bg-[#c92f3b]"
                }`}
            >
              <MdOutlineAccountBalanceWallet size={16} />
              <span>
                {(summary.codSettlementDue || 0) > 0
                  ? `Settle COD (₹${summary.codSettlementDue})`
                  : "Instant Cash Out"}
              </span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 mt-5 p-1 bg-gray-200/80 dark:bg-zinc-900 rounded-xl max-w-md">
          {[
            { id: "today", label: "Today" },
            { id: "week", label: "This Week" },
            { id: "month", label: "This Month" },
            { id: "all", label: "All Time" },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setPeriod(item.id)}
              className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer text-center ${period === item.id
                  ? "bg-white dark:bg-zinc-800 text-[#E23744] dark:text-white shadow-sm"
                  : "text-gray-600 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-zinc-200"
                }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mt-5">
          <div className="lg:col-span-2 bg-gradient-to-br from-gray-900 via-zinc-900 to-black text-white p-6 sm:p-7 rounded-3xl shadow-lg relative overflow-hidden border border-gray-800">
            <div className="absolute top-0 right-0 -mr-10 -mt-10 w-48 h-48 bg-[#E23744]/20 rounded-full blur-3xl pointer-events-none"></div>
            <div className="relative z-10 flex flex-col justify-between h-full gap-6">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase font-extrabold tracking-wider text-gray-400 flex items-center gap-1.5">
                    <FiTrendingUp className="text-[#E23744]" />
                    {currentPeriodMetrics.label}
                  </span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white/10 text-gray-300">
                    {currentPeriodMetrics.subtext}
                  </span>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <h2 className="text-4xl sm:text-5xl font-black text-white tracking-tight">
                    ₹{currentPeriodMetrics.earnings.toLocaleString("en-IN")}
                  </h2>
                  <span className="text-xs text-emerald-400 font-bold bg-emerald-950/60 border border-emerald-800/40 px-2 py-0.5 rounded-full">
                    +100% Guaranteed Payout
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 pt-4 border-t border-gray-800">
                <div className="bg-white/5 p-3 rounded-2xl border border-white/5">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">
                    Deliveries
                  </p>
                  <p className="text-lg font-black text-white mt-0.5">
                    {currentPeriodMetrics.deliveries}
                  </p>
                </div>
                <div className="bg-white/5 p-3 rounded-2xl border border-white/5">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">
                    Customer Tips
                  </p>
                  <p className="text-lg font-black text-amber-400 mt-0.5">
                    ₹{summary.totalTips || 0}
                  </p>
                </div>
                <div className="bg-white/5 p-3 rounded-2xl border border-white/5">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">
                    Avg / Order
                  </p>
                  <p className="text-lg font-black text-blue-400 mt-0.5">
                    ₹{summary.avgPerOrder || 0}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-zinc-900 rounded-3xl p-6 shadow-sm border border-gray-200 dark:border-zinc-800 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-zinc-800">
                <span className="text-xs font-black uppercase tracking-wider text-gray-500 dark:text-zinc-400 flex items-center gap-1.5">
                  <FiAward className="text-amber-500" />
                  Daily Target Bonus
                </span>
                <span className="text-xs font-bold text-[#E23744]">
                  {todayDeliveriesCount}/{nextTarget} Orders
                </span>
              </div>

              <div className="mt-4">
                <div className="flex justify-between items-center text-xs font-bold mb-1.5">
                  <span className="text-gray-700 dark:text-zinc-300">Progress to Next Tier</span>
                  <span className="text-emerald-600 dark:text-emerald-400">{targetProgress}%</span>
                </div>
                <div className="w-full h-3 bg-gray-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-400 to-[#E23744] transition-all duration-500 rounded-full"
                    style={{ width: `${targetProgress}%` }}
                  ></div>
                </div>
                <p className="text-[11px] text-gray-500 dark:text-zinc-400 mt-2">
                  Complete {Math.max(0, nextTarget - todayDeliveriesCount)} more orders today to unlock a <span className="font-bold text-gray-800 dark:text-zinc-200">₹{nextTarget === 5 ? "100" : nextTarget === 10 ? "250" : "500"} milestone bonus</span>!
                </p>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-gray-100 dark:border-zinc-800 flex items-center justify-between text-xs">
              <span className="text-gray-500 dark:text-zinc-400 flex items-center gap-1">
                <FiNavigation size={13} className="text-[#E23744]" /> Total Distance:
              </span>
              <span className="font-black text-gray-900 dark:text-white">
                {summary.totalDistanceKm || 0} km covered
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-5">
          <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 border border-gray-200 dark:border-zinc-800 shadow-sm">
            <div className="p-2 w-fit rounded-xl bg-red-50 dark:bg-rose-950/40 text-[#E23744]">
              <MdOutlineDeliveryDining size={20} />
            </div>
            <p className="text-[11px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider mt-3">
              Base Delivery Pay
            </p>
            <h3 className="text-xl font-black text-gray-900 dark:text-white mt-0.5">
              ₹{(summary.totalBasePay ?? (summary.totalDeliveries || 0) * 40).toLocaleString("en-IN")}
            </h3>
            <p className="text-[10px] text-gray-500 dark:text-zinc-400 mt-1">
              Guaranteed min ₹40 / drop
            </p>
          </div>

          <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 border border-gray-200 dark:border-zinc-800 shadow-sm">
            <div className="p-2 w-fit rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400">
              <FiNavigation size={20} />
            </div>
            <p className="text-[11px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider mt-3">
              Distance Bonus
            </p>
            <h3 className="text-xl font-black text-gray-900 dark:text-white mt-0.5">
              ₹{(summary.totalDistancePay ?? 0).toLocaleString("en-IN")}
            </h3>
            <p className="text-[10px] text-gray-500 dark:text-zinc-400 mt-1">
              ₹10 per extra km above 2 km
            </p>
          </div>

          <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 border border-gray-200 dark:border-zinc-800 shadow-sm">
            <div className="p-2 w-fit rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400">
              <FiDollarSign size={20} />
            </div>
            <p className="text-[11px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider mt-3">
              Customer Tips
            </p>
            <h3 className="text-xl font-black text-amber-500 mt-0.5">
              ₹{(summary.totalTips || 0).toLocaleString("en-IN")}
            </h3>
            <p className="text-[10px] text-gray-500 dark:text-zinc-400 mt-1">
              100% tips given to you
            </p>
          </div>

          <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 border border-gray-200 dark:border-zinc-800 shadow-sm">
            <div className="p-2 w-fit rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
              <FiCheckCircle size={20} />
            </div>
            <p className="text-[11px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider mt-3">
              {(summary.codSettlementDue || 0) > 0 ? "COD Cash to Deposit" : "Withdrawable Wallet"}
            </p>
            <h3
              className={`text-xl font-black mt-0.5 ${(summary.codSettlementDue || 0) > 0
                  ? "text-amber-600 dark:text-amber-400"
                  : "text-emerald-600 dark:text-emerald-400"
                }`}
            >
              ₹{((summary.codSettlementDue || 0) > 0
                ? summary.codSettlementDue
                : summary.availableForCashout ?? 0
              ).toLocaleString("en-IN")}
            </h3>
            <p className="text-[10px] text-gray-500 dark:text-zinc-400 mt-1">
              {(summary.codCashCollected || 0) > 0
                ? `COD Collected: ₹${(summary.codCashCollected || 0).toLocaleString("en-IN")}`
                : `${summary.totalDeliveries || 0} completed trips`}
            </p>
          </div>
        </div>

        <div className="bg-white dark:bg-zinc-900 rounded-3xl p-6 shadow-sm border border-gray-200 dark:border-zinc-800 mt-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
            <div>
              <h3 className="text-base font-black text-gray-900 dark:text-white">
                Weekly Earning Trend
              </h3>
              <p className="text-xs text-gray-500 dark:text-zinc-400 mt-0.5">
                Past 7 days earnings and daily completed deliveries
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs font-semibold text-gray-600 dark:text-zinc-300">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded bg-[#E23744]"></span> Earning (₹)
              </span>
            </div>
          </div>

          <div className="h-44 flex items-end justify-between gap-2 sm:gap-4 pt-6 px-2">
            {last7Days.map((item, index) => {
              const heightPercent = maxChartEarning > 0 ? Math.max(12, Math.round((item.earnings / maxChartEarning) * 100)) : 12;
              const isToday = index === last7Days.length - 1;

              return (
                <div key={item.date || index} className="flex-1 flex flex-col items-center gap-2 group h-full justify-end">
                  <div className="text-[10px] font-bold text-gray-500 dark:text-zinc-400 group-hover:text-[#E23744] transition">
                    ₹{item.earnings}
                  </div>
                  <div className="w-full max-w-[38px] bg-gray-100 dark:bg-zinc-800 rounded-xl overflow-hidden flex flex-col justify-end h-28 relative">
                    <div
                      className={`w-full rounded-xl transition-all duration-500 ${isToday
                          ? "bg-gradient-to-t from-[#E23744] to-rose-400"
                          : "bg-gray-300 dark:bg-zinc-700 hover:bg-[#E23744]/70"
                        }`}
                      style={{ height: `${heightPercent}%` }}
                    ></div>
                  </div>
                  <div className="text-[11px] font-bold text-gray-600 dark:text-zinc-400">
                    {item.day}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white dark:bg-zinc-900 rounded-3xl p-6 shadow-sm border border-gray-200 dark:border-zinc-800 mt-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-gray-100 dark:border-zinc-800">
            <div>
              <h3 className="text-base font-black text-gray-900 dark:text-white">
                Delivery Trip History
              </h3>
              <p className="text-xs text-gray-500 dark:text-zinc-400 mt-0.5">
                Breakdown of individual orders, payouts, customer tips, and distance
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
                <input
                  type="text"
                  placeholder="Search restaurant or order ID..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 pr-3 py-1.5 text-xs bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 rounded-xl focus:outline-none focus:border-[#E23744] text-gray-800 dark:text-zinc-100 w-52"
                />
              </div>

              <div className="flex items-center gap-1 bg-gray-100 dark:bg-zinc-800 p-1 rounded-xl">
                {[
                  { id: "all", label: `All (${completedDeliveries.length})` },
                  { id: "today", label: `Today (${summary.todayDeliveries || 0})` },
                  { id: "inprogress", label: `Active (${inProgressDeliveries.length})` },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setDeliveryFilter(tab.id)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${deliveryFilter === tab.id
                        ? "bg-white dark:bg-zinc-700 text-gray-900 dark:text-white shadow-xs"
                        : "text-gray-500 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-zinc-200"
                      }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-3">
            {loading ? (
              [1, 2, 3].map((s) => (
                <div
                  key={s}
                  className="p-4 rounded-2xl border border-gray-100 dark:border-zinc-800 animate-pulse bg-gray-50 dark:bg-zinc-800/50 h-24"
                ></div>
              ))
            ) : filteredDeliveries.length > 0 ? (
              filteredDeliveries.map((delivery, idx) => (
                <div
                  key={delivery.shopOrderId || delivery.orderId || idx}
                  className="p-4 rounded-2xl border border-gray-200 dark:border-zinc-800 hover:border-gray-300 dark:hover:border-zinc-700 bg-white dark:bg-zinc-900 transition flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-[#E23744] shrink-0 mt-0.5">
                      <FiTruck size={20} />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-bold text-gray-900 dark:text-zinc-100 text-sm">
                          {delivery.shopName}
                        </h4>
                        <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-300 border border-gray-200 dark:border-zinc-700">
                          #{delivery.orderId?.slice(-6).toUpperCase()}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${delivery.status === "delivered"
                              ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400"
                              : "bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400"
                            }`}
                        >
                          {delivery.status}
                        </span>
                      </div>

                      <p className="text-xs text-gray-500 dark:text-zinc-400 mt-1 flex items-center gap-1.5 flex-wrap">
                        <span className="font-semibold text-gray-700 dark:text-zinc-300">
                          Drop to {delivery.customerName}
                        </span>
                        • <span>{delivery.deliveryAddress || "Customer Location"}</span>
                      </p>

                      <div className="flex items-center gap-3 mt-2 text-[11px] font-medium text-gray-500 dark:text-zinc-400 flex-wrap">
                        <span className="flex items-center gap-1">
                          <FiClock size={12} className="text-gray-400" />
                          {new Date(delivery.deliveredAt).toLocaleTimeString("en-IN", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}{" "}
                          ({new Date(delivery.deliveredAt).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                          })})
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <FiNavigation size={12} className="text-blue-500" />
                          {delivery.distanceKm} km trip
                        </span>
                        <span>•</span>
                        <span>{delivery.itemCount} items</span>
                        <span>•</span>
                        <span className="uppercase text-[10px] font-bold px-1.5 py-0.2 rounded bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-400">
                          {delivery.paymentMethod === "cod" ? "COD Collected" : "Online Prepaid"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between border-t sm:border-t-0 pt-3 sm:pt-0 border-gray-100 dark:border-zinc-800">
                    <div className="text-right">
                      <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
                        Earning
                      </span>
                      <span className="text-xl font-black text-emerald-600 dark:text-emerald-400">
                        +₹{delivery.totalEarning}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] text-gray-500 dark:text-zinc-400 mt-1">
                      <span>Base: ₹{delivery.basePay}</span>
                      {delivery.distancePay > 0 && <span>+ Dist: ₹{delivery.distancePay}</span>}
                      {delivery.tip > 0 && <span className="text-amber-500 font-bold">+ Tip: ₹{delivery.tip}</span>}
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-14 text-center flex flex-col items-center justify-center gap-3">
                <div className="p-4 rounded-full bg-gray-100 dark:bg-zinc-800 text-gray-400">
                  <FiClock size={28} />
                </div>
                <h4 className="text-base font-bold text-gray-800 dark:text-zinc-200">
                  No deliveries recorded yet
                </h4>
                <p className="text-xs text-gray-500 dark:text-zinc-400 max-w-sm">
                  Orders you deliver will automatically be calculated and displayed here with trip details, base fee, and tips.
                </p>
                <button
                  onClick={() => navigate("/")}
                  className="mt-2 px-4 py-2 rounded-xl bg-[#E23744] text-white text-xs font-bold hover:bg-[#c92f3b] transition cursor-pointer"
                >
                  Go to Deliveries
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/40 rounded-3xl p-5 mt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="p-3 rounded-2xl bg-emerald-600 text-white shrink-0">
              <FiShield size={22} />
            </div>
            <div>
              <h4 className="font-black text-gray-900 dark:text-white text-sm">
                Vingo Partner Security & Fair Pay Guarantee
              </h4>
              <p className="text-xs text-gray-600 dark:text-zinc-400 mt-0.5">
                Every delivery includes guaranteed minimum base pay, surge compensation, and 100% tip pass-through with no commission deducted.
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowPayoutModal(true)}
            className="whitespace-nowrap px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer"
          >
            Manage Payout Account
          </button>
        </div>
      </main>

      {showPayoutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-zinc-900 rounded-3xl max-w-md w-full p-6 border border-gray-200 dark:border-zinc-800 shadow-2xl relative">
            <button
              onClick={() => setShowPayoutModal(false)}
              className="absolute top-4 right-4 p-2 rounded-full hover:bg-gray-100 dark:hover:bg-zinc-800 text-gray-500 cursor-pointer"
            >
              <FiX size={18} />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="p-3 rounded-2xl bg-[#E23744]/10 text-[#E23744]">
                <MdOutlineAccountBalanceWallet size={24} />
              </div>
              <div>
                <h3 className="text-lg font-black text-gray-900 dark:text-white">
                  {(summary.codSettlementDue || 0) > 0
                    ? "Settle COD Cash-in-Hand"
                    : "Instant Payout / Cashout"}
                </h3>
                <p className="text-xs text-gray-500 dark:text-zinc-400">
                  {(summary.codSettlementDue || 0) > 0
                    ? "Your collected COD cash exceeds trip earnings. Deposit net balance to Vingo."
                    : "Withdraw your available earnings directly to your bank account or UPI"}
                </p>
              </div>
            </div>

            <div className="bg-gray-50 dark:bg-zinc-800/60 p-4 rounded-2xl border border-gray-200 dark:border-zinc-700 my-4 space-y-1.5">
              <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wide">
                {(summary.codSettlementDue || 0) > 0
                  ? "Net COD Cash Due to Vingo"
                  : "Available Withdrawable Balance"}
              </span>
              <div className="text-3xl font-black text-gray-900 dark:text-white mt-1">
                ₹{((summary.codSettlementDue || 0) > 0
                  ? summary.codSettlementDue
                  : summary.availableForCashout ?? 0
                ).toLocaleString("en-IN")}
              </div>
              <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                Earned: ₹{(summary.totalEarnings || 0).toLocaleString("en-IN")} • COD Cash Held: ₹{(summary.codCashInHand || 0).toLocaleString("en-IN")} • Withdrawn: ₹{(summary.totalWithdrawn || 0).toLocaleString("en-IN")}
              </p>
            </div>

            {(summary.codSettlementDue || 0) === 0 && (
              <div className="space-y-2 mb-5">
                <label className="text-xs font-bold text-gray-700 dark:text-zinc-300 block">
                  Select Destination
                </label>
                {payoutDestinations.map((acc) => (
                  <div
                    key={acc.id}
                    onClick={() => setSelectedUpi(acc.id)}
                    className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition ${activePayoutId === acc.id
                        ? "border-[#E23744] bg-red-50/50 dark:bg-rose-950/20 text-gray-900 dark:text-white"
                        : "border-gray-200 dark:border-zinc-800 hover:border-gray-300 dark:hover:border-zinc-700"
                      }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <FiCreditCard className={activePayoutId === acc.id ? "text-[#E23744]" : "text-gray-400"} />
                      <div>
                        <p className="text-xs font-bold leading-tight">{acc.label}</p>
                        <p className="text-[10px] text-gray-500 dark:text-zinc-400">{acc.sub}</p>
                      </div>
                    </div>
                    <div
                      className={`w-4 h-4 rounded-full border flex items-center justify-center ${activePayoutId === acc.id ? "border-[#E23744] bg-[#E23744]" : "border-gray-300 dark:border-zinc-700"
                        }`}
                    >
                      {activePayoutId === acc.id && <div className="w-1.5 h-1.5 bg-white rounded-full"></div>}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex gap-3">
              <button
                onClick={() => setShowPayoutModal(false)}
                className="flex-1 py-3 rounded-xl border border-gray-200 dark:border-zinc-700 font-bold text-xs text-gray-700 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-zinc-800 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleTriggerPayout}
                disabled={
                  payoutProcessing ||
                  ((summary.codSettlementDue || 0) === 0 &&
                    (summary.availableForCashout || 0) <= 0 &&
                    activePayoutId !== "setup_required")
                }
                className="flex-1 py-3 rounded-xl bg-[#E23744] hover:bg-[#c92f3b] text-white font-bold text-xs transition cursor-pointer shadow-md disabled:opacity-50"
              >
                {payoutProcessing
                  ? "Processing..."
                  : (summary.codSettlementDue || 0) > 0
                    ? `Deposit ₹${summary.codSettlementDue}`
                    : activePayoutId === "setup_required"
                      ? "Add Payout Account"
                      : "Confirm & Transfer"}
              </button>
            </div>
          </div>
        </div>
      )}

      <RiderBottomNav
        isDutyOnline={
          userData?.deliveryOnboardingStatus === "verified" &&
          userData?.isDutyOnline !== false
        }
      />
    </div>
  );
};

export default DeliveryEarnings;
