import { useState, useEffect } from "react";
import axios from "axios";
import {
  FiTag,
  FiX,
  FiCheck,
  FiCopy,
  FiPercent,
  FiAlertCircle,
  FiInfo,
} from "react-icons/fi";
import {
  DUMMY_COUPONS,
  calculateCouponDiscount,
  findCouponByCode,
} from "../utils/dummyCoupons";
import { serverUrl, glassToast } from "../config";

const CouponModal = ({
  isOpen,
  onClose,
  shopId = null,
  cartTotal = 0,
  appliedCoupon = null,
  onApplyCoupon,
  onRemoveCoupon,
}) => {
  const [inputCode, setInputCode] = useState("");
  const [filter, setFilter] = useState("all");
  const [copiedCode, setCopiedCode] = useState("");
  const [expandedTerms, setExpandedTerms] = useState({});
  const [serverCoupons, setServerCoupons] = useState([]);
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let ignore = false;
    const fetchLiveCoupons = async () => {
      try {
        const { data } = await axios.get(
          `${serverUrl}/api/coupon/available`,
          {
            params: { shopId: shopId || "", cartTotal: cartTotal || 0 },
            withCredentials: true,
          }
        );
        if (!ignore && data.success && data.coupons) {
          setServerCoupons(data.coupons);
        }
      } catch {
        if (!ignore) {
          setServerCoupons([]);
        }
      }
    };
    fetchLiveCoupons();
    return () => {
      ignore = true;
    };
  }, [isOpen, shopId, cartTotal]);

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
        { code, cartTotal, shopId },
        { withCredentials: true }
      );

      if (data.success && data.coupon) {
        onApplyCoupon(data.coupon, data.coupon.discount);
        glassToast(data.message || `🎉 "${data.coupon.code}" applied!`, "success");
        setInputCode("");
        onClose();
        return;
      }
    } catch (error) {
      const serverMsg = error.response?.data?.message;
      const matchedCoupon = findCouponByCode(code);
      if (!matchedCoupon) {
        glassToast(serverMsg || `"${code}" is not a valid coupon.`, "error");
        return;
      }

      if (cartTotal < matchedCoupon.minOrderValue) {
        const shortfall = matchedCoupon.minOrderValue - cartTotal;
        glassToast(
          `Add items worth ₹${shortfall} more to apply ${matchedCoupon.code}.`,
          "error"
        );
        return;
      }

      const discount = calculateCouponDiscount(matchedCoupon, cartTotal);
      onApplyCoupon(matchedCoupon, discount);
      glassToast(`🎉 "${matchedCoupon.code}" applied! You saved ₹${discount}!`, "success");
      setInputCode("");
      onClose();
    } finally {
      setApplying(false);
    }
  };

  const handleApplyCard = async (coupon) => {
    try {
      setApplying(true);
      const { data } = await axios.post(
        `${serverUrl}/api/coupon/apply`,
        { code: coupon.code, cartTotal, shopId },
        { withCredentials: true }
      );

      if (data.success && data.coupon) {
        onApplyCoupon(data.coupon, data.coupon.discount);
        glassToast(data.message || `🎉 "${data.coupon.code}" applied!`, "success");
        onClose();
        return;
      }
    } catch {
      if (cartTotal < coupon.minOrderValue) {
        const shortfall = coupon.minOrderValue - cartTotal;
        glassToast(
          `Add items worth ₹${shortfall} more to unlock "${coupon.code}".`,
          "error"
        );
        return;
      }

      const discount = calculateCouponDiscount(coupon, cartTotal);
      onApplyCoupon(coupon, discount);
      glassToast(`🎉 "${coupon.code}" applied! You saved ₹${discount}!`, "success");
      onClose();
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

  const combinedCoupons = [
    ...serverCoupons.map((c) => ({
      id: c._id || c.code,
      code: c.code,
      title: c.title,
      description: c.description || (c.discountType === "percentage" ? `${c.discountValue}% OFF up to ₹${c.maxDiscount || "no cap"}` : `Flat ₹${c.discountValue} OFF`),
      discountType: c.discountType,
      discountValue: c.discountValue,
      maxDiscount: c.maxDiscount,
      minOrderValue: c.minOrderValue,
      tag: c.scope === "global" ? "GLOBAL DEAL" : "RESTAURANT OFFER",
      expiry: `Valid till ${new Date(c.expiryDate).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`,
      icon: c.scope === "global" ? "🌐" : "🍽️",
      terms: `Valid on orders above ₹${c.minOrderValue}. Maximum discount: ₹${c.maxDiscount || c.discountValue}.`,
      isServer: true,
    })),
    ...DUMMY_COUPONS.filter((d) => !serverCoupons.some((s) => s.code.toUpperCase() === d.code.toUpperCase())),
  ];

  const filteredCoupons = combinedCoupons.filter((coupon) => {
    if (filter === "percentage") return coupon.discountType === "percentage";
    if (filter === "flat") return coupon.discountType === "flat";
    if (filter === "freedel") return coupon.id === "freedel";
    return true;
  });

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-xs animate-fadeIn"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[90vh] bg-white dark:bg-[#151518] rounded-3xl shadow-2xl border border-gray-100 dark:border-zinc-800 flex flex-col overflow-hidden transition-all duration-300"
      >
        <div className="p-5 sm:p-6 pb-4 border-b border-gray-100 dark:border-zinc-800/80 flex items-center justify-between bg-gradient-to-r from-red-50/50 via-white to-orange-50/50 dark:from-rose-950/25 dark:via-[#151518] dark:to-orange-950/20">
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

        <div className="p-5 sm:p-6 pb-2 space-y-4">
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
                <div className="w-7 h-7 rounded-full bg-emerald-600 dark:bg-emerald-500 text-white flex items-center justify-center text-xs shadow-xs">
                  <FiCheck size={14} />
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
                    Saving ₹{calculateCouponDiscount(appliedCoupon, cartTotal)} on this order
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

          <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-1">
            {[
              { id: "all", label: "All Coupons" },
              { id: "percentage", label: "Percentage %" },
              { id: "flat", label: "Flat ₹ OFF" },
              { id: "freedel", label: "Free Delivery" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  filter === tab.id
                    ? "bg-gradient-to-r from-[#E23744] to-rose-600 text-white shadow-md shadow-rose-500/20"
                    : "bg-gray-100 dark:bg-zinc-800/80 text-gray-600 dark:text-zinc-300 hover:bg-gray-200 dark:hover:bg-zinc-700 border border-transparent dark:border-zinc-700/60"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-5 sm:p-6 pt-2 overflow-y-auto space-y-4 flex-1">
          {filteredCoupons.map((coupon) => {
            const isApplied = appliedCoupon?.code === coupon.code;
            const canApply = cartTotal >= coupon.minOrderValue;
            const shortfall = coupon.minOrderValue - cartTotal;
            const discountAmount = calculateCouponDiscount(coupon, cartTotal);
            const isTermsOpen = Boolean(expandedTerms[coupon.id]);

            return (
              <div
                key={coupon.id}
                className={`relative rounded-2xl border transition-all duration-200 overflow-hidden ${
                  isApplied
                    ? "border-emerald-300 dark:border-emerald-700/50 bg-emerald-50/40 dark:bg-emerald-950/25 shadow-sm"
                    : canApply
                    ? "border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-800/40 hover:border-gray-300 dark:hover:border-zinc-700 hover:dark:bg-zinc-800/70 shadow-xs hover:shadow-md"
                    : "border-gray-200/70 dark:border-zinc-800/60 bg-gray-50/60 dark:bg-zinc-900/50 opacity-80"
                }`}
              >
                <div className="absolute -left-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-white dark:bg-[#151518] border-r border-gray-200 dark:border-zinc-800 pointer-events-none" />
                <div className="absolute -right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-white dark:bg-[#151518] border-l border-gray-200 dark:border-zinc-800 pointer-events-none" />

                <div className="p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-3 mb-2.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl border-2 border-dashed border-[#E23744]/70 dark:border-rose-500/50 bg-red-50/80 dark:bg-rose-500/10 text-[#E23744] dark:text-rose-400 font-black text-xs tracking-wider uppercase">
                        <span>{coupon.icon}</span>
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

                      {coupon.tag && (
                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-500/15 border border-transparent dark:border-amber-500/25 text-amber-800 dark:text-amber-300">
                          {coupon.tag}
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
                        className={`text-xs font-black px-4 py-2 rounded-xl uppercase tracking-wider transition-all duration-200 cursor-pointer ${
                          canApply
                            ? "bg-gradient-to-r from-[#E23744] to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white shadow-md shadow-rose-500/20 active:scale-95"
                            : "bg-gray-100 dark:bg-zinc-800 text-gray-500 dark:text-zinc-400 border border-gray-200/50 dark:border-zinc-700/50"
                        }`}
                      >
                        {canApply ? (
                          `APPLY (Save ₹${discountAmount})`
                        ) : (
                          `Min ₹${coupon.minOrderValue}`
                        )}
                      </button>
                    )}
                  </div>

                  <h3 className="text-sm sm:text-base font-black text-gray-900 dark:text-zinc-50 tracking-tight">
                    {coupon.title}
                  </h3>
                  <p className="text-xs text-gray-600 dark:text-zinc-300 font-medium mt-1">
                    {coupon.description}
                  </p>

                  {!canApply && (
                    <div className="mt-2.5 p-2 rounded-xl bg-amber-500/10 dark:bg-amber-500/[0.08] border border-amber-500/20 dark:border-amber-500/20 flex items-center gap-1.5 text-xs text-amber-900 dark:text-amber-200/90 font-semibold">
                      <FiAlertCircle size={14} className="shrink-0 text-amber-600 dark:text-amber-400" />
                      <span>
                        Add items worth <span className="font-black text-amber-950 dark:text-amber-100">₹{shortfall}</span> more to unlock this coupon!
                      </span>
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
                      {isTermsOpen ? "Hide Terms" : "View T&C"}
                    </button>
                  </div>

                  {isTermsOpen && (
                    <div className="mt-2 p-2.5 rounded-xl bg-gray-50 dark:bg-zinc-800/80 text-[11px] text-gray-600 dark:text-zinc-300 border border-gray-200/80 dark:border-zinc-700/60 animate-fadeIn">
                      <p className="font-semibold">{coupon.terms}</p>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="p-4 bg-gray-50 dark:bg-[#121214] border-t border-gray-100 dark:border-zinc-800/80 flex items-center justify-between text-xs text-gray-500 dark:text-zinc-400">
          <span>
            Current Cart Total:{" "}
            <span className="font-black text-gray-900 dark:text-zinc-100 text-sm">
              ₹{cartTotal}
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
