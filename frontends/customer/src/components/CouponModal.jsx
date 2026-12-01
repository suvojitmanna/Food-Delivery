import { useState, useEffect, useMemo, useRef } from "react";
import axios from "axios";
import {
  FiTag,
  FiX,
  FiCheck,
  FiCopy,
  FiPercent,
  FiAlertCircle,
  FiInfo,
  FiZap,
  FiAward,
} from "react-icons/fi";
import {
  calculateCouponDiscount,
  normalizeCoupons,
  getMostValuableCoupon,
} from "../utils/dummyCoupons";
import { serverUrl, glassToast } from "../config";

const CouponModal = ({
  isOpen,
  onClose,
  shopId = null,
  shopIds = "",
  shopSubtotals = null,
  cartTotal = 0,
  appliedCoupon = null,
  onApplyCoupon,
  onRemoveCoupon,
  onCouponsLoaded,
}) => {
  const [inputCode, setInputCode] = useState("");
  const [filter, setFilter] = useState("all"); 
  const [copiedCode, setCopiedCode] = useState("");
  const [expandedTerms, setExpandedTerms] = useState({});
  const [serverCoupons, setServerCoupons] = useState([]);
  const [applying, setApplying] = useState(false);
  const onCouponsLoadedRef = useRef(onCouponsLoaded);

  useEffect(() => {
    onCouponsLoadedRef.current = onCouponsLoaded;
  }, [onCouponsLoaded]);

  const serializedSubtotals = useMemo(
    () => (shopSubtotals ? JSON.stringify(shopSubtotals) : ""),
    [shopSubtotals]
  );

  useEffect(() => {
    if (!isOpen) return;
    let ignore = false;
    const fetchLiveCoupons = async () => {
      try {
        const { data } = await axios.get(
          `${serverUrl}/api/coupon/available`,
          {
            params: {
              shopId: shopId || "",
              shopIds: shopIds || "",
              cartTotal: cartTotal || 0,
              ...(serializedSubtotals ? { shopSubtotals: serializedSubtotals } : {}),
            },
            withCredentials: true,
          }
        );
        if (!ignore && data.success && data.coupons) {
          setServerCoupons(data.coupons);
          onCouponsLoadedRef.current?.(data.coupons);
        }
      } catch {
        if (!ignore) {
          setServerCoupons([]);
        }
      }
    };
    fetchLiveCoupons();
    const handleRefresh = () => fetchLiveCoupons();
    window.addEventListener("coupons-updated", handleRefresh);
    return () => {
      ignore = true;
      window.removeEventListener("coupons-updated", handleRefresh);
    };
  }, [isOpen, shopId, shopIds, serializedSubtotals, cartTotal]);

  const combinedCoupons = useMemo(() => {
    return normalizeCoupons(serverCoupons);
  }, [serverCoupons]);

  const numCartTotal = Number(cartTotal) || 0;

  const getCouponEffectiveTotal = (coupon) => {
    if (coupon?.scope === "shop" && shopSubtotals) {
      const cShopId = (coupon.shop?._id || coupon.shop)?.toString();
      if (cShopId && shopSubtotals[cShopId] != null) {
        return Number(shopSubtotals[cShopId]) || 0;
      }
    }
    return numCartTotal;
  };

  const mostValuable = useMemo(() => {
    return getMostValuableCoupon(combinedCoupons, numCartTotal, shopSubtotals);
  }, [combinedCoupons, numCartTotal, shopSubtotals]);

  const applicableCoupons = useMemo(() => {
    return combinedCoupons.filter((c) => {
      const effTotal =
        c.scope === "shop" && shopSubtotals && (c.shop?._id || c.shop)
          ? Number(shopSubtotals[(c.shop?._id || c.shop).toString()] ?? numCartTotal)
          : numCartTotal;
      return effTotal >= (Number(c.minOrderValue) || 0);
    });
  }, [combinedCoupons, numCartTotal, shopSubtotals]);

  const applicableCount = applicableCoupons.length;

  const filteredCoupons = useMemo(() => {
    const effTotal = (c) => {
      if (c.scope === "shop" && shopSubtotals) {
        const sid = (c.shop?._id || c.shop)?.toString();
        if (sid && shopSubtotals[sid] != null) return Number(shopSubtotals[sid]) || 0;
      }
      return numCartTotal;
    };
    let list = [...combinedCoupons];

    if (filter === "applicable") {
      list = list.filter((c) => effTotal(c) >= (Number(c.minOrderValue) || 0));
    } else if (filter === "best") {
      list.sort((a, b) => {
        const discA = calculateCouponDiscount(a, numCartTotal, shopSubtotals);
        const discB = calculateCouponDiscount(b, numCartTotal, shopSubtotals);
        if (discB !== discA) return discB - discA;
        return (Number(a.minOrderValue) || 0) - (Number(b.minOrderValue) || 0);
      });
      return list;
    } else if (filter === "percentage") {
      list = list.filter((c) => c.discountType === "percentage");
    } else if (filter === "flat") {
      list = list.filter((c) => c.discountType === "flat");
    }

    list.sort((a, b) => {
      const canA = effTotal(a) >= (Number(a.minOrderValue) || 0);
      const canB = effTotal(b) >= (Number(b.minOrderValue) || 0);
      if (canA && !canB) return -1;
      if (!canA && canB) return 1;
      if (canA && canB) {
        const discA = calculateCouponDiscount(a, numCartTotal, shopSubtotals);
        const discB = calculateCouponDiscount(b, numCartTotal, shopSubtotals);
        return discB - discA;
      }
      const shortA = (Number(a.minOrderValue) || 0) - effTotal(a);
      const shortB = (Number(b.minOrderValue) || 0) - effTotal(b);
      return shortA - shortB;
    });

    return list;
  }, [combinedCoupons, filter, numCartTotal, shopSubtotals]);

  if (!isOpen) return null;

  const handleManualApply = async (e) => {
    e?.preventDefault();
    const code = inputCode.trim().toUpperCase();
    if (!code) {
      glassToast("Please enter a coupon code.", "error");
      return;
    }

    try {
      setApplying(true);
      const { data } = await axios.post(
        `${serverUrl}/api/coupon/apply`,
        { code, cartTotal: numCartTotal, shopId, shopIds, shopSubtotals },
        { withCredentials: true }
      );

      if (data.success && data.coupon) {
        onApplyCoupon(data.coupon, data.coupon.discount);
        glassToast(data.message || `🎉 "${data.coupon.code}" applied!`, "success");
        setInputCode("");
        onClose();
        return;
      }
      glassToast(data.message || `"${code}" is not a valid coupon.`, "error");
    } catch (error) {
      const serverMsg = error.response?.data?.message;
      glassToast(serverMsg || `"${code}" is not a valid coupon.`, "error");
    } finally {
      setApplying(false);
    }
  };

  const handleApplyCard = async (coupon) => {
    const minVal = Number(coupon.minOrderValue) || 0;
    const effectiveCartVal = getCouponEffectiveTotal(coupon);
    if (effectiveCartVal < minVal) {
      const shortfall = minVal - effectiveCartVal;
      glassToast(
        `Add items worth ₹${shortfall} more${coupon.scope === "shop" && coupon.shop?.name ? ` from ${coupon.shop.name}` : ""} to unlock "${coupon.code}".`,
        "error"
      );
      return;
    }

    try {
      setApplying(true);
      const { data } = await axios.post(
        `${serverUrl}/api/coupon/apply`,
        { code: coupon.code, cartTotal: numCartTotal, shopId, shopIds, shopSubtotals },
        { withCredentials: true }
      );

      if (data.success && data.coupon) {
        onApplyCoupon(data.coupon, data.coupon.discount);
        glassToast(data.message || `🎉 "${data.coupon.code}" applied!`, "success");
        onClose();
        return;
      }
      glassToast(data.message || `Could not apply "${coupon.code}".`, "error");
    } catch (error) {
      const serverMsg = error.response?.data?.message;
      glassToast(serverMsg || `Could not apply "${coupon.code}".`, "error");
    } finally {
      setApplying(false);
    }
  };

  const handleCopy = (code, e) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    glassToast(`Code "${code}" copied to clipboard!`, "success");
    setTimeout(() => setCopiedCode(""), 2000);
  };

  const toggleTerms = (id, e) => {
    e.stopPropagation();
    setExpandedTerms((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-xs animate-fadeIn"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[92vh] bg-white dark:bg-zinc-950 rounded-3xl shadow-2xl border border-gray-100 dark:border-zinc-800 flex flex-col overflow-hidden transition-all duration-300"
      >
        <div className="p-5 sm:p-6 pb-4 border-b border-gray-100 dark:border-zinc-800/80 flex items-center justify-between bg-gradient-to-r from-red-50/60 via-white to-orange-50/60 dark:from-rose-950/25 dark:via-zinc-950 dark:to-orange-950/20">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-[#E23744] to-[#ff6b6b] text-white flex items-center justify-center shadow-lg shadow-rose-500/20 shrink-0">
              <FiTag size={20} />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black text-gray-900 dark:text-white tracking-tight flex items-center gap-2">
                Coupons & Offers
                <span className="text-[10px] font-black uppercase tracking-wider bg-red-100 dark:bg-rose-500/15 border border-transparent dark:border-rose-500/25 text-[#E23744] dark:text-rose-400 px-2.5 py-0.5 rounded-full">
                  Live Deals
                </span>
              </h2>
              <p className="text-xs text-gray-500 dark:text-zinc-400 font-medium">
                Apply exclusive promo codes & unlock instant discounts
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-gray-100 dark:bg-zinc-800/80 hover:bg-gray-200 dark:hover:bg-zinc-700 text-gray-600 dark:text-zinc-300 dark:hover:text-white border border-transparent dark:border-zinc-700/60 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Close coupons"
          >
            <FiX size={18} />
          </button>
        </div>

        <div className="p-5 sm:p-6 pb-2 space-y-3.5">
          <form
            onSubmit={handleManualApply}
            className="flex items-center gap-2 bg-gray-50 dark:bg-zinc-800/50 p-1.5 rounded-2xl border border-gray-200 dark:border-zinc-700/70 focus-within:border-[#E23744] dark:focus-within:border-rose-500 focus-within:ring-2 focus-within:ring-[#E23744]/20 transition-all"
          >
            <div className="pl-3 text-gray-400 dark:text-zinc-500">
              <FiPercent size={18} />
            </div>
            <input
              type="text"
              placeholder="ENTER COUPON CODE..."
              value={inputCode}
              onChange={(e) => setInputCode(e.target.value.toUpperCase())}
              className="w-full bg-transparent text-sm font-bold tracking-wider placeholder:tracking-normal text-gray-800 dark:text-zinc-100 placeholder:text-gray-400 dark:placeholder:text-zinc-500 focus:outline-none uppercase py-2 px-1"
            />
            <button
              type="submit"
              disabled={!inputCode.trim() || applying}
              className={`px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all duration-200 shrink-0 ${
                inputCode.trim() && !applying
                  ? "bg-gradient-to-r from-[#E23744] to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white shadow-md shadow-rose-500/20 active:scale-95 cursor-pointer"
                  : "bg-gray-200 dark:bg-zinc-800 text-gray-400 dark:text-zinc-500 cursor-not-allowed border border-transparent dark:border-zinc-700/40"
              }`}
            >
              {applying ? "..." : "Apply"}
            </button>
          </form>

          {appliedCoupon && (
            <div className="p-3.5 rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/30 dark:to-teal-950/20 border border-emerald-200 dark:border-emerald-700/40 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-600 dark:bg-emerald-500 text-white flex items-center justify-center text-xs shadow-xs shrink-0">
                  <FiCheck size={16} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-black text-xs text-emerald-900 dark:text-emerald-300 uppercase tracking-wider">
                      {appliedCoupon.code}
                    </span>
                    <span className="text-[10px] font-black bg-emerald-200/80 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-transparent dark:border-emerald-500/30 px-2 py-0.5 rounded-full">
                      Applied
                    </span>
                  </div>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400/90 font-medium">
                    Saving ₹{calculateCouponDiscount(appliedCoupon, numCartTotal)} on this order
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onRemoveCoupon}
                className="text-xs font-black text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 px-3 py-1.5 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
              >
                Remove
              </button>
            </div>
          )}

          {!appliedCoupon && mostValuable && (
            <div className="p-3.5 sm:p-4 rounded-2xl bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-rose-500/15 dark:from-amber-500/10 dark:via-zinc-800 dark:to-rose-950/30 border border-amber-300 dark:border-amber-500/30 flex items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-500 to-orange-500 text-white flex items-center justify-center font-black text-sm shadow-sm shrink-0">
                  <FiAward size={18} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-black uppercase tracking-wider bg-amber-200 dark:bg-amber-500/20 text-amber-900 dark:text-amber-200 border border-amber-300/60 dark:border-amber-500/30 px-2 py-0.5 rounded-md">
                      ⭐ Maximum Savings
                    </span>
                    <span className="text-xs font-black text-gray-900 dark:text-white uppercase tracking-wider">
                      {mostValuable.coupon.code}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-gray-700 dark:text-zinc-200 mt-0.5 truncate">
                    Save <span className="text-emerald-600 dark:text-emerald-400 font-black">₹{mostValuable.discount}</span> right now on this order!
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleApplyCard(mostValuable.coupon)}
                className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#E23744] to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white font-black text-xs uppercase tracking-wider shadow-sm active:scale-95 transition-all shrink-0 cursor-pointer"
              >
                Apply
              </button>
            </div>
          )}

          <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-1 pt-1">
            {[
              { id: "all", label: `All Offers (${combinedCoupons.length})` },
              {
                id: "applicable",
                label: `Applicable (${applicableCount})`,
                badge: applicableCount > 0 ? "🔥" : null,
              },
              { id: "best", label: "⭐ Best Savings" },
              { id: "percentage", label: "Percentage %" },
              { id: "flat", label: "Flat ₹ OFF" },
            ].map((tab) => {
              const isActive = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 shrink-0 ${
                    isActive
                      ? "bg-gradient-to-r from-[#E23744] to-rose-600 text-white shadow-md shadow-rose-500/20"
                      : "bg-gray-100 dark:bg-zinc-800/80 text-gray-600 dark:text-zinc-300 hover:bg-gray-200 dark:hover:bg-zinc-700 border border-transparent dark:border-zinc-700/60"
                  }`}
                >
                  {tab.badge && <span>{tab.badge}</span>}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-5 sm:p-6 pt-2 overflow-y-auto space-y-4 flex-1">
          {filteredCoupons.length === 0 ? (
            <div className="p-8 text-center bg-gray-50 dark:bg-zinc-800/40 rounded-2xl border border-gray-100 dark:border-zinc-800">
              <div className="w-12 h-12 mx-auto rounded-full bg-amber-100 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center text-xl mb-3">
                <FiZap />
              </div>
              <h3 className="text-sm font-black text-gray-800 dark:text-zinc-200">
                {combinedCoupons.length === 0
                  ? "No active coupons available"
                  : "No coupons in this category"}
              </h3>
              <p className="text-xs text-gray-500 dark:text-zinc-400 mt-1 max-w-xs mx-auto">
                {combinedCoupons.length === 0
                  ? "There are no live promo codes right now. If you have a promo code, enter it above to apply."
                  : filter === "applicable"
                  ? `No coupons currently unlocked for cart value ₹${numCartTotal}. Add more items to unlock available deals!`
                  : "Switch to 'All Offers' to see all available discounts."}
              </p>
              {combinedCoupons.length > 0 && filter !== "all" && (
                <button
                  type="button"
                  onClick={() => setFilter("all")}
                  className="mt-3 text-xs font-black text-[#E23744] dark:text-rose-400 hover:underline cursor-pointer"
                >
                  Show All Offers
                </button>
              )}
            </div>
          ) : (
            filteredCoupons.map((coupon) => {
              const isApplied = appliedCoupon?.code === coupon.code;
              const minVal = Number(coupon.minOrderValue) || 0;
              const effectiveCartVal = getCouponEffectiveTotal(coupon);
              const canApply = effectiveCartVal >= minVal;
              const shortfall = Math.max(0, minVal - effectiveCartVal);
              const discountAmount = calculateCouponDiscount(coupon, numCartTotal, shopSubtotals);
              const isTermsOpen = Boolean(expandedTerms[coupon.id]);
              const isBest = mostValuable?.coupon?.code === coupon.code && canApply;
              const unlockPercent = minVal > 0 ? Math.min(100, Math.round((effectiveCartVal / minVal) * 100)) : 100;

              return (
                <div
                  key={coupon.id}
                  className={`relative rounded-2xl border transition-all duration-200 overflow-hidden ${
                    isApplied
                      ? "border-emerald-300 dark:border-emerald-700/50 bg-emerald-50/40 dark:bg-emerald-950/25 shadow-sm ring-1 ring-emerald-400/30"
                      : isBest
                      ? "border-amber-300 dark:border-amber-500/40 bg-gradient-to-r from-amber-50/40 via-white to-amber-50/30 dark:from-amber-950/20 dark:via-zinc-800/50 dark:to-zinc-800/40 shadow-sm"
                      : canApply
                      ? "border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-800/40 hover:border-gray-300 dark:hover:border-zinc-700 hover:dark:bg-zinc-800/70 shadow-xs hover:shadow-md"
                      : "border-gray-200/70 dark:border-zinc-800/60 bg-gray-50/60 dark:bg-zinc-900/50 opacity-85"
                  }`}
                >
                  <div className="absolute -left-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-white dark:bg-zinc-950 border-r border-gray-200 dark:border-zinc-800 pointer-events-none" />
                  <div className="absolute -right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-white dark:bg-zinc-950 border-l border-gray-200 dark:border-zinc-800 pointer-events-none" />

                  <div className="p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-3 mb-2.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl border-2 border-dashed border-[#E23744]/70 dark:border-rose-500/50 bg-red-50/80 dark:bg-rose-500/10 text-[#E23744] dark:text-rose-400 font-black text-xs tracking-wider uppercase">
                          <span>{coupon.icon || "🏷️"}</span>
                          <span>{coupon.code}</span>
                          <button
                            type="button"
                            onClick={(e) => handleCopy(coupon.code, e)}
                            title="Copy coupon code"
                            className="ml-1 text-gray-500 hover:text-[#E23744] dark:text-zinc-400 dark:hover:text-rose-300 cursor-pointer"
                          >
                            {copiedCode === coupon.code ? (
                              <FiCheck size={12} className="text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <FiCopy size={12} />
                            )}
                          </button>
                        </div>

                        {isBest && (
                          <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-xs flex items-center gap-1">
                            ⭐ BEST VALUE
                          </span>
                        )}

                        {coupon.tag && !isBest && (
                          <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-500/15 border border-transparent dark:border-amber-500/25 text-amber-800 dark:text-amber-300">
                            {coupon.tag}
                          </span>
                        )}
                        {coupon.scope === "shop" && coupon.shop?.name && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300">
                            {coupon.shop.name}
                          </span>
                        )}
                      </div>

                      {isApplied ? (
                        <span className="text-xs font-black text-emerald-600 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-950/80 px-3 py-1.5 rounded-xl flex items-center gap-1">
                          <FiCheck size={14} /> APPLIED
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleApplyCard(coupon)}
                          className={`text-xs font-black px-4 py-2 rounded-xl uppercase tracking-wider transition-all duration-200 cursor-pointer shrink-0 ${
                            canApply
                              ? "bg-gradient-to-r from-[#E23744] to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white shadow-md shadow-rose-500/20 active:scale-95"
                              : "bg-gray-100 dark:bg-zinc-800 text-gray-500 dark:text-zinc-400 border border-gray-200/50 dark:border-zinc-700/50 hover:bg-gray-200 dark:hover:bg-zinc-700"
                          }`}
                        >
                          {canApply ? "APPLY" : `Min ₹${minVal}`}
                        </button>
                      )}
                    </div>

                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-sm sm:text-base font-black text-gray-900 dark:text-zinc-50 tracking-tight">
                        {coupon.title}
                      </h3>
                      {canApply && discountAmount > 0 && !isApplied && (
                        <span className="text-xs font-black text-emerald-600 dark:text-emerald-400 shrink-0">
                          Save ₹{discountAmount}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-600 dark:text-zinc-300 font-medium mt-1">
                      {coupon.description}
                    </p>

                    {!canApply && (
                      <div className="mt-3 p-2.5 rounded-xl bg-amber-500/10 dark:bg-amber-500/[0.08] border border-amber-500/20 dark:border-amber-500/20 space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-semibold text-amber-900 dark:text-amber-200">
                          <div className="flex items-center gap-1.5">
                            <FiAlertCircle size={14} className="shrink-0 text-amber-600 dark:text-amber-400" />
                            <span>
                              Add items worth <span className="font-black text-amber-950 dark:text-amber-100">₹{shortfall}</span> more to unlock
                            </span>
                          </div>
                          <span className="text-[10px] font-black uppercase text-amber-800 dark:text-amber-300">
                            ₹{numCartTotal} / ₹{minVal}
                          </span>
                        </div>
                        <div className="w-full bg-amber-200/60 dark:bg-zinc-800 rounded-full h-1.5 overflow-hidden">
                          <div
                            className="bg-gradient-to-r from-amber-500 to-orange-500 h-1.5 rounded-full transition-all duration-300"
                            style={{ width: `${Math.max(6, unlockPercent)}%` }}
                          />
                        </div>
                      </div>
                    )}

                    <div className="mt-3 pt-2.5 border-t border-gray-100 dark:border-zinc-800/80 flex items-center justify-between text-[11px] text-gray-500 dark:text-zinc-400">
                      <span className="font-medium">{coupon.expiry}</span>
                      <button
                        type="button"
                        onClick={(e) => toggleTerms(coupon.id, e)}
                        className="font-bold text-[#E23744] dark:text-rose-400 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <FiInfo size={12} />
                        {isTermsOpen ? "Hide Terms & Conditions" : "Terms & Conditions"}
                      </button>
                    </div>

                    {isTermsOpen && (
                      <div className="mt-2 p-2.5 rounded-xl bg-gray-50 dark:bg-zinc-800/80 text-[11px] text-gray-600 dark:text-zinc-300 border border-gray-200/80 dark:border-zinc-700/60 animate-fadeIn">
                        <p className="font-semibold whitespace-pre-line leading-relaxed">{coupon.terms}</p>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="p-4 bg-gray-50 dark:bg-[#121214] border-t border-gray-100 dark:border-zinc-800/80 flex items-center justify-between text-xs text-gray-500 dark:text-zinc-400">
          <span>
            Current Cart Total:{" "}
            <span className="font-black text-gray-900 dark:text-zinc-100 text-sm">
              ₹{numCartTotal}
            </span>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-gray-200 dark:bg-zinc-800 text-gray-800 dark:text-zinc-200 hover:bg-gray-300 dark:hover:bg-zinc-700 font-bold transition-all cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

export default CouponModal;
