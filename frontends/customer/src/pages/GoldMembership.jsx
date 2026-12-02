import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { motion } from "framer-motion";
import {
  FiArrowLeft,
  FiCheckCircle,
  FiClock,
  FiShield,
  FiZap,
  FiPercent,
  FiTrendingUp,
  FiAward,
  FiAlertCircle,
  FiRefreshCw,
} from "react-icons/fi";
import { FaCrown, FaUtensils } from "react-icons/fa6";
import { MdOutlineDeliveryDining } from "react-icons/md";
import { serverUrl, glassToast } from "../config";
import { setUserData, updateUserGoldMembership, setPlatformSettings } from "../redux/userSlice";
import { DEFAULT_GOLD_CONFIG, normalizeGoldConfig, sanitizeUserGold } from "../utils/goldMembership";
import Nav from "../components/Nav";

const upsertSubscription = (list, nextSub) => {
  if (!nextSub?._id) return list;
  const targetId = nextSub._id.toString();
  const idx = list.findIndex((s) => s._id?.toString() === targetId);
  if (idx >= 0) {
    return list.map((s) => (s._id?.toString() === targetId ? { ...s, ...nextSub } : s));
  }
  return [nextSub, ...list];
};

const GoldMembership = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { userData, platformSettings } = useSelector((state) => state.user);

  const [loading, setLoading] = useState(true);
  const [subscriptions, setSubscriptions] = useState([]);
  const [selectedPlanId, setSelectedPlanId] = useState("gold_3m");
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [togglingAutoRenew, setTogglingAutoRenew] = useState(false);
  const [cancellingMembership, setCancellingMembership] = useState(false);
  const [expiryNowTick, setExpiryNowTick] = useState(() => Date.now());

  const goldConfig = useMemo(
    () => normalizeGoldConfig(platformSettings?.goldConfig || DEFAULT_GOLD_CONFIG),
    [platformSettings?.goldConfig]
  );

  const membership = useMemo(
    () => sanitizeUserGold(userData, new Date(expiryNowTick)),
    [userData, expiryNowTick]
  );
  const activePlans = useMemo(
    () => (goldConfig?.plans || []).filter((p) => p.isActive !== false),
    [goldConfig]
  );

  const selectedPlan = useMemo(
    () => activePlans.find((p) => p.id === selectedPlanId) || activePlans[0] || null,
    [activePlans, selectedPlanId]
  );

  useEffect(() => {
    let ignore = false;
    const fetchGoldData = async () => {
      try {
        setLoading(true);
        const { data } = await axios.get(`${serverUrl}/api/gold/plans`, {
          withCredentials: true,
        });
        if (!ignore && data?.success) {
          const cfg = normalizeGoldConfig(data.goldConfig);
          dispatch(setPlatformSettings({ goldConfig: cfg }));
          setSubscriptions(data.subscriptions || []);
          const popular =
            cfg.plans.find((p) => p.isActive !== false && p.id === "gold_3m") ||
            cfg.plans.find((p) => p.isActive !== false);
          if (popular) setSelectedPlanId(popular.id);
          if (data.membership) {
            dispatch(updateUserGoldMembership(data.membership));
          }
        }
      } catch (err) {
        console.error("Failed to fetch Gold membership details:", err);
      } finally {
        if (!ignore) setLoading(false);
      }
    };
    fetchGoldData();
    return () => {
      ignore = true;
    };
  }, [dispatch]);

  useEffect(() => {
    const handleGoldSubEvent = (event) => {
      const sub = event?.detail?.subscription;
      if (sub?._id) {
        setSubscriptions((prev) => upsertSubscription(prev, sub));
      }
    };
    const handleGoldMemberEvent = (event) => {
      const detail = event?.detail;
      if (detail?.subscription?._id) {
        setSubscriptions((prev) => upsertSubscription(prev, detail.subscription));
      }
      setExpiryNowTick(Date.now());
    };
    const handlePlatformEvent = (event) => {
      const detail = event?.detail;
      if (detail?.goldConfigUpdated || detail?.updatedSection === "goldConfig" || detail?.goldConfig) {
        glassToast("👑 Vingo Gold plans & rules updated live!", "info");
      }
    };

    window.addEventListener("gold-subscription-updated", handleGoldSubEvent);
    window.addEventListener("gold-membership-updated", handleGoldMemberEvent);
    window.addEventListener("platform-settings-updated", handlePlatformEvent);
    return () => {
      window.removeEventListener("gold-subscription-updated", handleGoldSubEvent);
      window.removeEventListener("gold-membership-updated", handleGoldMemberEvent);
      window.removeEventListener("platform-settings-updated", handlePlatformEvent);
    };
  }, []);

  useEffect(() => {
    if (!membership.isActive || !membership.expiresAt) return;
    const msLeft = new Date(membership.expiresAt).getTime() - Date.now();
    if (msLeft > 0 && msLeft <= 24 * 60 * 60 * 1000) {
      const timer = setTimeout(() => {
        setExpiryNowTick(Date.now());
      }, msLeft + 500);
      return () => clearTimeout(timer);
    }
  }, [membership.isActive, membership.expiresAt]);

  const handleToggleAutoRenew = async () => {
    if (togglingAutoRenew || !membership.isActive) return;
    try {
      setTogglingAutoRenew(true);
      const { data } = await axios.patch(
        `${serverUrl}/api/gold/membership/auto-renew`,
        { autoRenew: !membership.autoRenew },
        { withCredentials: true }
      );
      if (data?.success) {
        if (data.user) {
          dispatch(setUserData(data.user));
        } else if (data.membership) {
          dispatch(updateUserGoldMembership(data.membership));
        }
        glassToast(data.message || "Auto-renew preference updated", "success");
      }
    } catch (err) {
      glassToast(err.response?.data?.message || "Failed to update auto-renew", "error");
    } finally {
      setTogglingAutoRenew(false);
    }
  };

  const handleCancelMembership = async () => {
    if (cancellingMembership || !membership.isActive) return;
    if (
      !window.confirm(
        "Cancel your active Vingo Gold membership? Gold benefits are non-refundable and will stop immediately."
      )
    ) {
      return;
    }
    try {
      setCancellingMembership(true);
      const { data } = await axios.post(
        `${serverUrl}/api/gold/membership/cancel`,
        {},
        { withCredentials: true }
      );
      if (data?.success) {
        if (data.user) {
          dispatch(setUserData(data.user));
        } else if (data.membership) {
          dispatch(updateUserGoldMembership(data.membership));
        }
        glassToast(data.message || "Gold membership cancelled.", "info");
      }
    } catch (err) {
      glassToast(err.response?.data?.message || "Failed to cancel membership", "error");
    } finally {
      setCancellingMembership(false);
    }
  };

  const handleJoinGold = async () => {
    if (!selectedPlan || isPurchasing) return;
    if (!goldConfig.enabled) {
      glassToast("Vingo Gold plans are temporarily paused.", "error");
      return;
    }
    if (!window.Razorpay) {
      glassToast("Razorpay SDK failed to load. Please refresh the page.", "error");
      return;
    }

    try {
      setIsPurchasing(true);
      const { data } = await axios.post(
        `${serverUrl}/api/gold/subscribe/create-order`,
        { planId: selectedPlan.id },
        { withCredentials: true }
      );

      if (!data?.success || !data?.razorpay) {
        glassToast(data?.message || "Failed to initiate Gold subscription", "error");
        setIsPurchasing(false);
        return;
      }

      const subscriptionId = data.subscription?._id;
      let handled = false;

      const markFailed = async () => {
        if (handled || !subscriptionId) return;
        handled = true;
        try {
          await axios.post(
            `${serverUrl}/api/gold/subscribe/payment-failed`,
            { subscriptionId },
            { withCredentials: true }
          );
        } catch (err) {
          console.error("Mark Gold payment failed error:", err);
        } finally {
          setIsPurchasing(false);
        }
      };

      const razorpayOptions = {
        key: data.razorpay.key,
        amount: data.razorpay.amount,
        currency: data.razorpay.currency,
        name: "Vingo Gold",
        description: `${selectedPlan.name} (${selectedPlan.durationDays} Days)`,
        order_id: data.razorpay.orderId,
        prefill: {
          name: userData?.fullName || "",
          email: userData?.email || "",
          contact: userData?.mobile || "",
        },
        theme: { color: "#D97706" },
        handler: async (response) => {
          handled = true;
          try {
            const verifyRes = await axios.post(
              `${serverUrl}/api/gold/subscribe/verify`,
              {
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                subscriptionId,
              },
              { withCredentials: true }
            );
            if (verifyRes?.data?.success) {
              if (verifyRes.data.user) {
                dispatch(setUserData(verifyRes.data.user));
              } else if (verifyRes.data.membership) {
                dispatch(updateUserGoldMembership(verifyRes.data.membership));
              }
              if (verifyRes.data.subscription) {
                setSubscriptions((prev) => [verifyRes.data.subscription, ...prev]);
              }
              glassToast(
                verifyRes.data.message || "Welcome to Vingo Gold! Membership is active.",
                "success"
              );
            }
          } catch (err) {
            console.error("Verify Gold payment error:", err);
            glassToast(
              err.response?.data?.message || "Failed to verify Gold membership payment.",
              "error"
            );
          } finally {
            setIsPurchasing(false);
          }
        },
        modal: {
          ondismiss: () => {
            markFailed();
          },
        },
      };

      const rzp = new window.Razorpay(razorpayOptions);
      rzp.on("payment.failed", () => {
        glassToast("Payment failed. Please try again.", "error");
        markFailed();
      });
      rzp.open();
    } catch (err) {
      console.error("Subscribe Gold error:", err);
      glassToast(
        err.response?.data?.message || "Could not start Gold checkout.",
        "error"
      );
      setIsPurchasing(false);
    }
  };

  const benefits = [
    {
      icon: <MdOutlineDeliveryDining size={22} />,
      title: "Unlimited Free Delivery",
      desc: `₹0 delivery fee on orders ₹${goldConfig.minOrderValue}+ within ${goldConfig.maxFreeDeliveryKm} km at Gold partner restaurants.`,
      accent: "from-amber-400 to-yellow-600",
    },
    {
      icon: <FiPercent size={20} />,
      title: "Up to 30% Extra Off",
      desc: "Additional Gold discounts stacked right on top of existing restaurant coupons.",
      accent: "from-yellow-400 to-amber-600",
    },
    {
      icon: <FiZap size={20} />,
      title: "VIP Rush Hour Priority",
      desc: "Priority queue placement during peak dinner rush and festival hours.",
      accent: "from-orange-400 to-amber-600",
    },
    {
      icon: <FaUtensils size={18} />,
      title: "Dining Out Privileges",
      desc: `Save up to ${goldConfig.dineOutDefaultDiscount}%–40% on dine-in bills at participating partner restaurants.`,
      accent: "from-amber-500 to-orange-600",
    },
  ];

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-slate-900 dark:bg-[#0B0B0E] dark:text-white font-sans pb-20 transition-colors">
      <Nav />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-18 space-y-6 sm:space-y-8">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden rounded-[32px] border border-amber-300/80 dark:border-amber-500/30 bg-gradient-to-br from-amber-50 via-yellow-50/80 to-orange-50 dark:from-[#1A1409] dark:via-[#121016] dark:to-[#0C0C0F] p-6 sm:p-8 lg:px-10 lg:py-5 shadow-[0_24px_60px_-20px_rgba(217,119,6,0.22)] dark:shadow-[0_24px_80px_-20px_rgba(245,158,11,0.28)]"
        >
          <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-amber-400/20 dark:bg-amber-500/15 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-yellow-400/20 dark:bg-yellow-500/10 blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="space-y-2 max-w-xl">
              <button
                type="button"
                onClick={() => navigate(-1)}
                aria-label="Go back"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/85 hover:bg-white dark:bg-zinc-900/75 dark:hover:bg-zinc-800 border border-amber-300/80 dark:border-amber-500/30 text-xs font-bold text-amber-800 hover:text-amber-950 dark:text-amber-200 dark:hover:text-amber-300 shadow-xs transition-all active:scale-95 cursor-pointer sm:-mt-10"
              >
                <FiArrowLeft size={14} />
                <span>Back</span>
              </button>
              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-100/10 dark:bg-gradient-to-r dark:from-amber-500/20 dark:to-yellow-500/10 border border-amber-300 dark:border-amber-400/40 text-amber-800 dark:text-amber-300 text-[11px] sm:text-xs font-black uppercase tracking-wider sm:tracking-widest">
                  <FaCrown className="text-amber-600 dark:text-amber-400" />
                  <span>Vingo Gold Membership</span>
                </div>
              </div>

              <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight text-slate-900 dark:text-white">
                <span className="bg-gradient-to-r from-amber-600 via-yellow-600 to-orange-600 dark:from-amber-200 dark:via-yellow-400 dark:to-amber-500 bg-clip-text text-transparent">
                  Unlimited Free Delivery
                </span>{" "}
                &amp; Extra VIP Discounts
              </h1>

              <p className="text-sm sm:text-base text-slate-600 dark:text-zinc-300 leading-relaxed">
                Pays for itself in just 2–3 orders. Enjoy ₹0 delivery fee on orders ₹
                {goldConfig.minOrderValue}+ within {goldConfig.maxFreeDeliveryKm} km, extra
                restaurant discounts, and priority VIP handling.
              </p>
            </div>

            {membership.isActive ? (
              <div className="w-full lg:w-[340px] rounded-3xl p-5 bg-gradient-to-br from-amber-400 via-yellow-500 to-amber-600 text-zinc-950 shadow-2xl shadow-amber-500/25 shrink-0">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-950 text-amber-300 text-[10px] font-black uppercase tracking-widest">
                    <FaCrown size={11} />
                    Active Member
                  </span>
                  <span className="text-xs font-black uppercase tracking-wider text-zinc-900">
                    {membership.daysRemaining} days left
                  </span>
                </div>

                <div className="mt-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-zinc-900/75">
                    {membership.planName || "Vingo Gold"}
                  </p>
                  <p className="text-xl font-black text-zinc-950 truncate mt-0.5">
                    {userData?.fullName || "Gold VIP"}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-zinc-950/15 grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase text-zinc-900/70">
                      Total Saved
                    </p>
                    <p className="text-lg font-black text-zinc-950 tabular-nums">
                      ₹{membership.totalSaved.toLocaleString("en-IN")}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase text-zinc-900/70">
                      Gold Orders
                    </p>
                    <p className="text-lg font-black text-zinc-950 tabular-nums">
                      {membership.goldOrdersCount}
                    </p>
                  </div>
                </div>

                {membership.expiresAt && (
                  <p className="mt-3 text-[11px] font-bold text-zinc-900/80 flex items-center gap-1.5">
                    <FiClock size={12} />
                    <span>
                      Valid till{" "}
                      {new Date(membership.expiresAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                  </p>
                )}

                <div className="mt-3 pt-3 border-t border-zinc-950/15 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={togglingAutoRenew}
                    onClick={handleToggleAutoRenew}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-950/15 hover:bg-zinc-950/25 text-zinc-950 text-[10px] font-black uppercase tracking-wider cursor-pointer transition disabled:opacity-60"
                  >
                    <FiRefreshCw size={10} className={togglingAutoRenew ? "animate-spin" : ""} />
                    <span>Auto-Renew: {membership.autoRenew ? "ON" : "OFF"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={cancellingMembership}
                    onClick={handleCancelMembership}
                    className="text-[10px] font-black uppercase tracking-wider text-zinc-900/70 hover:text-rose-900 underline cursor-pointer transition disabled:opacity-60"
                  >
                    {cancellingMembership ? "Cancelling..." : "Cancel"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="w-full lg:w-[320px] rounded-3xl p-5 bg-white/95 dark:bg-zinc-900/90 border border-amber-200 dark:border-amber-500/25 shadow-sm dark:shadow-none shrink-0 space-y-3">
                <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300 text-xs font-black uppercase tracking-wider">
                  <FiTrendingUp />
                  <span>Average Member Savings</span>
                </div>
                <p className="text-3xl font-black text-slate-900 dark:text-white tabular-nums">
                  ₹500+{" "}
                  <span className="text-sm font-semibold text-slate-500 dark:text-zinc-400">
                    / month
                  </span>
                </p>
                <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                  Save ₹25–₹65 on every delivery fee plus extra Gold partner discounts on food.
                </p>
                <div className="pt-1 flex items-center gap-2 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                  <FiCheckCircle />
                  <span>Instant activation via Razorpay</span>
                </div>
              </div>
            )}
          </div>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {benefits.map((b) => (
            <div
              key={b.title}
              className="rounded-2xl bg-white dark:bg-zinc-900/80 border border-amber-200/70 dark:border-zinc-800/90 p-5 space-y-3 hover:border-amber-400 dark:hover:border-amber-500/40 shadow-xs dark:shadow-none transition-colors"
            >
              <div
                className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${b.accent} text-zinc-950 flex items-center justify-center shadow-lg`}
              >
                {b.icon}
              </div>
              <h3 className="font-black text-sm text-slate-900 dark:text-white">{b.title}</h3>
              <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">{b.desc}</p>
            </div>
          ))}
        </div>

        <div className="rounded-[28px] bg-white dark:bg-zinc-900/70 border border-slate-200/90 dark:border-zinc-800 p-5 sm:p-8 shadow-sm dark:shadow-none space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
                <FiAward className="text-amber-500 dark:text-amber-400" />
                <span>
                  {membership.isActive ? "Extend Your Gold Plan" : "Choose Your Gold Plan"}
                </span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mt-1">
                {membership.isActive
                  ? "Buying another plan extends validity from your current expiry date."
                  : "No hidden charges. Benefits auto-apply at checkout on eligible restaurants."}
              </p>
            </div>
            {!goldConfig.enabled && (
              <span className="px-3 py-1 rounded-full bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-bold">
                New signups paused
              </span>
            )}
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[1, 2, 3].map((k) => (
                <div
                  key={k}
                  className="h-44 rounded-2xl bg-slate-100 dark:bg-zinc-800/60 animate-pulse border border-slate-200 dark:border-zinc-800"
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {activePlans.map((plan) => {
                const isSelected = selectedPlan?.id === plan.id;
                const savingsPct =
                  plan.originalPrice > plan.price
                    ? Math.round(((plan.originalPrice - plan.price) / plan.originalPrice) * 100)
                    : 0;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => setSelectedPlanId(plan.id)}
                    className={`relative text-left rounded-2xl p-5 border transition-all cursor-pointer flex flex-col justify-between gap-4 ${isSelected
                      ? "border-amber-500 dark:border-amber-400 bg-gradient-to-br from-amber-50 via-yellow-50/90 to-amber-100/70 dark:from-amber-500/15 dark:via-zinc-900 dark:to-yellow-500/10 ring-2 ring-amber-400/40 dark:ring-amber-400/30 shadow-xl shadow-amber-500/10"
                      : "border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60 hover:border-amber-300 dark:hover:border-zinc-700"
                      }`}
                  >
                    {plan.badge && (
                      <span
                        className={`self-start px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${isSelected
                          ? "bg-amber-400 text-zinc-950"
                          : "bg-amber-100 dark:bg-zinc-800 text-amber-800 dark:text-amber-300"
                          }`}
                      >
                        {plan.badge}
                      </span>
                    )}

                    <div>
                      <h3 className="text-base font-black text-slate-900 dark:text-white">
                        {plan.name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                        {plan.tagline}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-slate-200/80 dark:border-zinc-800/80 flex items-baseline justify-between gap-2">
                      <div className="flex items-baseline gap-2">
                        <span className="text-2xl font-black text-amber-700 dark:text-amber-300 tabular-nums">
                          ₹{plan.price}
                        </span>
                        {plan.originalPrice > plan.price && (
                          <span className="text-xs text-slate-400 dark:text-zinc-500 line-through tabular-nums">
                            ₹{plan.originalPrice}
                          </span>
                        )}
                      </div>
                      {savingsPct > 0 && (
                        <span className="text-[11px] font-extrabold text-emerald-600 dark:text-emerald-400">
                          {savingsPct}% OFF
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-zinc-400">
              <FiShield className="text-amber-500 dark:text-amber-400 shrink-0" />
              <span>
                Account-bound &amp; non-transferable • Non-refundable once activated
              </span>
            </div>

            <button
              type="button"
              disabled={!selectedPlan || isPurchasing || !goldConfig.enabled}
              onClick={handleJoinGold}
              className={`w-full sm:w-auto px-8 py-4 rounded-2xl font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-lg ${!selectedPlan || isPurchasing || !goldConfig.enabled
                ? "bg-slate-200 dark:bg-zinc-800 text-slate-400 dark:text-zinc-500 cursor-not-allowed shadow-none"
                : "bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 text-zinc-950 hover:brightness-105 active:scale-[0.98] cursor-pointer shadow-amber-500/25"
                }`}
            >
              <FaCrown />
              <span>
                {isPurchasing
                  ? "Opening Checkout..."
                  : selectedPlan
                    ? `${membership.isActive ? "Extend Gold" : "Join Vingo Gold"} • ₹${selectedPlan.price}`
                    : "Select Plan"}
              </span>
            </button>
          </div>
        </div>

        <div className="rounded-2xl bg-amber-50/70 dark:bg-zinc-900/50 border border-amber-200/80 dark:border-zinc-800/80 p-5 sm:p-6 space-y-3">
          <h3 className="text-sm font-black text-amber-800 dark:text-amber-300 flex items-center gap-2 uppercase tracking-wider">
            <FiAlertCircle />
            <span>Gold Membership Rules &amp; Terms</span>
          </h3>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
            <li className="flex items-start gap-2">
              <span className="text-amber-600 dark:text-amber-400 font-bold">•</span>
              <span>
                Free delivery applies on item subtotal of{" "}
                <strong className="text-slate-900 dark:text-zinc-200">
                  ₹{goldConfig.minOrderValue}+
                </strong>{" "}
                (excludes platform fee, GST, packaging &amp; tips).
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-amber-600 dark:text-amber-400 font-bold">•</span>
              <span>
                Free delivery covers partner restaurants within{" "}
                <strong className="text-slate-900 dark:text-zinc-200">
                  {goldConfig.maxFreeDeliveryKm} km
                </strong>{" "}
                radius of your delivery address.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-amber-600 dark:text-amber-400 font-bold">•</span>
              <span>
                Extra Gold discounts stack on top of restaurant coupons at participating
                Gold partner outlets.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-amber-600 dark:text-amber-400 font-bold">•</span>
              <span>
                Membership is bound to one Vingo account, non-transferable, and
                non-refundable after purchase.
              </span>
            </li>
          </ul>
        </div>

        {subscriptions.length > 0 && (
          <div className="rounded-2xl bg-white dark:bg-zinc-900/60 border border-slate-200/90 dark:border-zinc-800 p-5 sm:p-6 shadow-xs dark:shadow-none space-y-4">
            <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
              Membership Payment History
            </h3>
            <div className="space-y-2.5">
              {subscriptions.map((sub) => (
                <div
                  key={sub._id}
                  className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-950/70 border border-slate-200/80 dark:border-zinc-800/80 text-xs"
                >
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">{sub.planName}</p>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-500 mt-0.5">
                      {new Date(sub.createdAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}{" "}
                      • {sub.durationDays} days
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-black text-amber-700 dark:text-amber-300 tabular-nums">
                      ₹{sub.amountPaid}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${sub.paymentStatus === "paid"
                        ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30"
                        : sub.paymentStatus === "failed"
                          ? "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30"
                          : "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30"
                        }`}
                    >
                      {sub.paymentStatus}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default GoldMembership;
