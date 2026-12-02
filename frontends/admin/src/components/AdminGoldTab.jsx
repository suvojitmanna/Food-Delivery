import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import {
  FiCheck,
  FiRefreshCw,
  FiUsers,
  FiDollarSign,
  FiShoppingBag,
  FiAward,
  FiPlus,
  FiXCircle,
} from "react-icons/fi";
import { FaCrown } from "react-icons/fa6";
import { serverUrl, glassToast } from "../config";
import socket from "../socket";

const AdminGoldTab = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [grantEmail, setGrantEmail] = useState("");
  const [grantPlanId, setGrantPlanId] = useState("gold_1m");
  const [grantDays, setGrantDays] = useState("30");
  const [granting, setGranting] = useState(false);
  const [updatingMemberId, setUpdatingMemberId] = useState(null);
  const [stats, setStats] = useState({
    activeMembersCount: 0,
    totalSubscribersCount: 0,
    paidSubscriptionsCount: 0,
    totalSubscriptionRevenue: 0,
    goldOrdersCount: 0,
    totalGoldDeliveryWaived: 0,
    totalGoldExtraDiscounts: 0,
  });
  const [goldConfig, setGoldConfig] = useState({
    enabled: true,
    minOrderValue: 199,
    maxFreeDeliveryKm: 7,
    rushVipPriority: true,
    dineOutDefaultDiscount: 25,
    plans: [],
  });
  const [members, setMembers] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);

  const fetchGoldOverview = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const { data } = await axios.get(`${serverUrl}/api/admin/gold`, {
        withCredentials: true,
      });
      if (data?.success) {
        setStats(data.stats || {});
        setGoldConfig(data.goldConfig || {});
        setMembers(data.members || []);
        setSubscriptions(data.subscriptions || []);
      }
    } catch (error) {
      console.error("Failed to fetch Gold overview:", error);
      if (!silent) {
        glassToast(
          error.response?.data?.message || "Failed to load Gold membership analytics",
          "error"
        );
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    const initLoad = async () => {
      try {
        const { data } = await axios.get(`${serverUrl}/api/admin/gold`, {
          withCredentials: true,
        });
        if (!ignore && data?.success) {
          setStats(data.stats || {});
          setGoldConfig(data.goldConfig || {});
          setMembers(data.members || []);
          setSubscriptions(data.subscriptions || []);
        }
      } catch (error) {
        if (!ignore) {
          console.error("Failed to fetch Gold overview:", error);
          glassToast(
            error.response?.data?.message || "Failed to load Gold membership analytics",
            "error"
          );
        }
      } finally {
        if (!ignore) setLoading(false);
      }
    };
    initLoad();
    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    if (!socket) return;

    const handlePlatformSettingsUpdated = (data) => {
      if (data?.goldConfig) {
        setGoldConfig(data.goldConfig);
      }
    };

    const handleGoldAdminUpdated = () => {
      fetchGoldOverview(true);
    };

    socket.on("platform-settings-updated", handlePlatformSettingsUpdated);
    socket.on("gold-admin-updated", handleGoldAdminUpdated);
    socket.on("gold-subscription-updated", handleGoldAdminUpdated);
    socket.on("gold-membership-updated", handleGoldAdminUpdated);

    return () => {
      socket.off("platform-settings-updated", handlePlatformSettingsUpdated);
      socket.off("gold-admin-updated", handleGoldAdminUpdated);
      socket.off("gold-subscription-updated", handleGoldAdminUpdated);
      socket.off("gold-membership-updated", handleGoldAdminUpdated);
    };
  }, [fetchGoldOverview]);

  const handleGrantMember = async (e) => {
    e.preventDefault();
    if (!grantEmail.trim() || granting) return;
    try {
      setGranting(true);
      const selectedPlan = (goldConfig.plans || []).find((p) => p.id === grantPlanId);
      const { data } = await axios.post(
        `${serverUrl}/api/admin/gold/members`,
        {
          email: grantEmail.trim(),
          planId: grantPlanId !== "custom" ? grantPlanId : "admin_grant",
          durationDays:
            grantPlanId === "custom"
              ? Math.max(1, Number(grantDays) || 30)
              : selectedPlan?.durationDays || 30,
        },
        { withCredentials: true }
      );
      if (data?.success) {
        glassToast(data.message || "Gold membership granted!", "success");
        setGrantEmail("");
        fetchGoldOverview(true);
      }
    } catch (error) {
      glassToast(
        error.response?.data?.message || "Failed to grant Gold membership",
        "error"
      );
    } finally {
      setGranting(false);
    }
  };

  const handleMemberAction = async (userId, action, durationDays = 30) => {
    if (!userId || updatingMemberId) return;
    try {
      setUpdatingMemberId(userId);
      const { data } = await axios.put(
        `${serverUrl}/api/admin/gold/members/${userId}`,
        { action, durationDays },
        { withCredentials: true }
      );
      if (data?.success) {
        glassToast(
          data.message || "Member updated",
          action === "cancel" ? "info" : "success"
        );
        fetchGoldOverview(true);
      }
    } catch (error) {
      glassToast(
        error.response?.data?.message || "Failed to update Gold member",
        "error"
      );
    } finally {
      setUpdatingMemberId(null);
    }
  };

  const handlePlanChange = (index, field, value) => {
    setGoldConfig((prev) => ({
      ...prev,
      plans: (prev.plans || []).map((p, idx) =>
        idx === index ? { ...p, [field]: value } : p
      ),
    }));
  };

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      const { data } = await axios.put(
        `${serverUrl}/api/admin/settings`,
        {
          goldConfig: {
            enabled: Boolean(goldConfig.enabled),
            minOrderValue: Math.max(0, Number(goldConfig.minOrderValue) || 0),
            maxFreeDeliveryKm: Math.max(1, Number(goldConfig.maxFreeDeliveryKm) || 7),
            rushVipPriority: Boolean(goldConfig.rushVipPriority),
            dineOutDefaultDiscount: Math.max(
              0,
              Math.min(60, Number(goldConfig.dineOutDefaultDiscount) || 0)
            ),
            plans: (goldConfig.plans || []).map((p) => ({
              ...p,
              durationDays: Math.max(1, Number(p.durationDays) || 30),
              price: Math.max(1, Number(p.price) || 49),
              originalPrice: Math.max(1, Number(p.originalPrice) || Number(p.price) || 99),
              isActive: p.isActive !== false,
            })),
          },
        },
        { withCredentials: true }
      );
      if (data?.success) {
        if (data.platformSettings?.goldConfig) {
          setGoldConfig(data.platformSettings.goldConfig);
        }
        glassToast("👑 Vingo Gold configuration saved & synced live!", "success");
      }
    } catch (error) {
      console.error("Save Gold config error:", error);
      glassToast(
        error.response?.data?.message || "Failed to save Gold settings",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white flex items-center gap-2">
            <FaCrown className="text-amber-500" />
            <span>Vingo Gold Membership Control</span>
          </h2>
          <p className="text-xs text-gray-500 dark:text-zinc-400 mt-0.5">
            Configure Zomato-style Gold rules, subscription tiers, and inspect member revenue
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchGoldOverview(false)}
          disabled={loading}
          className="px-4 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 text-xs font-bold text-gray-700 dark:text-zinc-200 hover:bg-gray-50 flex items-center gap-1.5 cursor-pointer"
        >
          <FiRefreshCw className={loading ? "animate-spin" : ""} size={13} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-gradient-to-br from-amber-50 via-yellow-50/90 to-amber-100/70 dark:from-zinc-950 dark:via-[#1f1607] dark:to-zinc-950 border border-amber-300 dark:border-amber-400/40 text-amber-950 dark:text-white shadow-sm">
          <div className="flex items-center justify-between text-amber-800 dark:text-amber-300 text-xs font-bold">
            <span>Active Gold Members</span>
            <FiUsers />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-amber-900 dark:text-amber-300 mt-2 tabular-nums">
            {stats.activeMembersCount || 0}
          </p>
          <p className="text-[11px] text-amber-800/80 dark:text-zinc-400 mt-1">
            {stats.totalSubscribersCount || 0} total lifetime subscribers
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm">
          <div className="flex items-center justify-between text-emerald-600 text-xs font-bold">
            <span className="text-gray-500 dark:text-zinc-400">Subscription Revenue</span>
            <FiDollarSign />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400 mt-2 tabular-nums">
            ₹{(stats.totalSubscriptionRevenue || 0).toLocaleString("en-IN")}
          </p>
          <p className="text-[11px] text-gray-400 mt-1">
            {stats.paidSubscriptionsCount || 0} paid subscriptions
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm">
          <div className="flex items-center justify-between text-blue-600 text-xs font-bold">
            <span className="text-gray-500 dark:text-zinc-400">Gold Orders Placed</span>
            <FiShoppingBag />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white mt-2 tabular-nums">
            {stats.goldOrdersCount || 0}
          </p>
          <p className="text-[11px] text-gray-400 mt-1">VIP prioritized orders</p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm">
          <div className="flex items-center justify-between text-amber-500 text-xs font-bold">
            <span className="text-gray-500 dark:text-zinc-400">Gold Savings Delivered</span>
            <FiAward />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-amber-600 dark:text-amber-400 mt-2 tabular-nums">
            ₹{(
              (stats.totalGoldDeliveryWaived || 0) + (stats.totalGoldExtraDiscounts || 0)
            ).toLocaleString("en-IN")}
          </p>
          <p className="text-[11px] text-gray-400 mt-1">
            ₹{stats.totalGoldDeliveryWaived || 0} delivery + ₹{stats.totalGoldExtraDiscounts || 0} extra off
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSaveConfig}
        className="rounded-3xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 p-5 sm:p-6 shadow-sm space-y-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-gray-100 dark:border-zinc-800">
          <div>
            <h3 className="font-black text-base text-gray-900 dark:text-white">
              Global Gold Program Rules
            </h3>
            <p className="text-xs text-gray-500 dark:text-zinc-400">
              Changes apply live across customer checkout and order calculation.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setGoldConfig((prev) => ({ ...prev, enabled: !prev.enabled }))
            }
            className={`px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer ${goldConfig.enabled
                ? "bg-emerald-600 text-white shadow-xs"
                : "bg-rose-600 text-white shadow-xs"
              }`}
          >
            {goldConfig.enabled ? "Vingo Gold: ENABLED" : "Vingo Gold: PAUSED"}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div>
            <label className="block font-bold text-gray-700 dark:text-zinc-300 mb-1.5">
              Min Order Value (MOV ₹)
            </label>
            <input
              type="number"
              min="0"
              value={goldConfig.minOrderValue ?? 199}
              onChange={(e) =>
                setGoldConfig((p) => ({ ...p, minOrderValue: e.target.value }))
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-900 dark:text-white font-bold focus:outline-none focus:border-amber-500"
            />
          </div>

          <div>
            <label className="block font-bold text-gray-700 dark:text-zinc-300 mb-1.5">
              Free Delivery Max Radius (km)
            </label>
            <input
              type="number"
              min="1"
              step="0.5"
              value={goldConfig.maxFreeDeliveryKm ?? 7}
              onChange={(e) =>
                setGoldConfig((p) => ({ ...p, maxFreeDeliveryKm: e.target.value }))
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-900 dark:text-white font-bold focus:outline-none focus:border-amber-500"
            />
          </div>

          <div>
            <label className="block font-bold text-gray-700 dark:text-zinc-300 mb-1.5">
              Default Dine-Out Discount (%)
            </label>
            <input
              type="number"
              min="0"
              max="60"
              value={goldConfig.dineOutDefaultDiscount ?? 25}
              onChange={(e) =>
                setGoldConfig((p) => ({
                  ...p,
                  dineOutDefaultDiscount: e.target.value,
                }))
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-900 dark:text-white font-bold focus:outline-none focus:border-amber-500"
            />
          </div>

          <div className="flex flex-col justify-end">
            <button
              type="button"
              onClick={() =>
                setGoldConfig((p) => ({
                  ...p,
                  rushVipPriority: !p.rushVipPriority,
                }))
              }
              className={`h-[42px] px-3.5 rounded-xl border font-bold text-xs flex items-center justify-between cursor-pointer ${goldConfig.rushVipPriority
                  ? "bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300"
                  : "bg-gray-50 dark:bg-zinc-800 border-gray-200 dark:border-zinc-700 text-gray-600 dark:text-zinc-400"
                }`}
            >
              <span>VIP Rush Priority</span>
              <span className="font-black">
                {goldConfig.rushVipPriority ? "ON" : "OFF"}
              </span>
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <h4 className="font-black text-xs uppercase tracking-wider text-gray-500 dark:text-zinc-400">
            Subscription Tiers
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(goldConfig.plans || []).map((plan, idx) => (
              <div
                key={plan.id}
                className="p-4 rounded-2xl bg-gray-50 dark:bg-zinc-950/60 border border-gray-200 dark:border-zinc-800 space-y-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={plan.name}
                    onChange={(e) => handlePlanChange(idx, "name", e.target.value)}
                    className="font-black text-sm bg-transparent border-b border-transparent focus:border-amber-500 outline-none text-gray-900 dark:text-white flex-1 min-w-0"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      handlePlanChange(idx, "isActive", !(plan.isActive !== false))
                    }
                    className={`px-2 py-0.5 rounded-full text-[10px] font-black cursor-pointer ${plan.isActive !== false
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                        : "bg-gray-200 text-gray-500 dark:bg-zinc-800 dark:text-zinc-400"
                      }`}
                  >
                    {plan.isActive !== false ? "ACTIVE" : "HIDDEN"}
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[10px] font-bold text-gray-400 block">
                      Price ₹
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={plan.price}
                      onChange={(e) => handlePlanChange(idx, "price", e.target.value)}
                      className="w-full mt-0.5 px-2 py-1.5 rounded-lg border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 font-bold text-gray-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-gray-400 block">
                      MRP ₹
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={plan.originalPrice}
                      onChange={(e) =>
                        handlePlanChange(idx, "originalPrice", e.target.value)
                      }
                      className="w-full mt-0.5 px-2 py-1.5 rounded-lg border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 font-bold text-gray-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-gray-400 block">
                      Days
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={plan.durationDays}
                      onChange={(e) =>
                        handlePlanChange(idx, "durationDays", e.target.value)
                      }
                      className="w-full mt-0.5 px-2 py-1.5 rounded-lg border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 font-bold text-gray-900 dark:text-white"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 text-zinc-950 font-black text-xs flex items-center gap-2 shadow cursor-pointer disabled:opacity-60"
          >
            <FiCheck size={15} />
            <span>{saving ? "Saving..." : "Save Gold Configuration"}</span>
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-black text-sm text-gray-900 dark:text-white">
              Gold Members ({members.length})
            </h3>
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Live Synced
            </span>
          </div>

          <form
            onSubmit={handleGrantMember}
            className="p-3 rounded-xl bg-amber-50/70 dark:bg-zinc-950/60 border border-amber-200/80 dark:border-amber-500/20 flex flex-col sm:flex-row gap-2 text-xs"
          >
            <input
              type="email"
              required
              placeholder="Customer email to grant / extend Gold..."
              value={grantEmail}
              onChange={(e) => setGrantEmail(e.target.value)}
              className="flex-1 px-3 py-2 rounded-lg border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-900 dark:text-white font-semibold focus:outline-none focus:border-amber-500"
            />
            <select
              value={grantPlanId}
              onChange={(e) => setGrantPlanId(e.target.value)}
              className="px-2.5 py-2 rounded-lg border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-900 dark:text-white font-bold focus:outline-none"
            >
              {(goldConfig.plans || []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.durationDays}d)
                </option>
              ))}
              <option value="custom">Custom Days</option>
            </select>
            {grantPlanId === "custom" && (
              <input
                type="number"
                min="1"
                value={grantDays}
                onChange={(e) => setGrantDays(e.target.value)}
                className="w-20 px-2.5 py-2 rounded-lg border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-900 dark:text-white font-bold focus:outline-none"
                placeholder="Days"
              />
            )}
            <button
              type="submit"
              disabled={granting}
              className="px-3.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-500 text-zinc-950 font-black flex items-center justify-center gap-1 cursor-pointer shrink-0 disabled:opacity-60"
            >
              <FiPlus size={13} />
              <span>{granting ? "Adding..." : "Grant Gold"}</span>
            </button>
          </form>

          <div className="space-y-2.5 max-h-80 overflow-y-auto">
            {members.length > 0 ? (
              members.map((m) => (
                <div
                  key={m._id}
                  className="p-3 rounded-xl bg-gray-50 dark:bg-zinc-800/50 border border-gray-100 dark:border-zinc-800 flex flex-col gap-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-gray-900 dark:text-white truncate">
                        {m.fullName}
                      </p>
                      <p className="text-[11px] text-gray-500 dark:text-zinc-400 truncate">
                        {m.email} • {m.membership?.planName || "Vingo Gold"}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${m.membership?.isActive
                            ? "bg-amber-400 text-zinc-950"
                            : "bg-gray-200 dark:bg-zinc-700 text-gray-600 dark:text-zinc-300"
                          }`}
                      >
                        {m.membership?.isActive
                          ? `${m.membership.daysRemaining}d left`
                          : m.membership?.status || "expired"}
                      </span>
                      <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold mt-0.5">
                        Saved ₹{m.membership?.totalSaved || 0} ({m.membership?.goldOrdersCount || 0} orders)
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-1.5 pt-1.5 border-t border-gray-200/70 dark:border-zinc-700/60">
                    <button
                      type="button"
                      disabled={updatingMemberId === m._id}
                      onClick={() => handleMemberAction(m._id, "extend", 30)}
                      className="px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50 text-[10px] font-black hover:bg-emerald-100 cursor-pointer disabled:opacity-50"
                    >
                      +30d Extend
                    </button>
                    {m.membership?.isActive ? (
                      <>
                        <button
                          type="button"
                          disabled={updatingMemberId === m._id}
                          onClick={() => handleMemberAction(m._id, "toggle_auto_renew")}
                          className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border border-slate-200 dark:border-zinc-700 text-[10px] font-bold cursor-pointer disabled:opacity-50"
                        >
                          Auto-Renew: {m.membership?.autoRenew ? "ON" : "OFF"}
                        </button>
                        <button
                          type="button"
                          disabled={updatingMemberId === m._id}
                          onClick={() => handleMemberAction(m._id, "cancel")}
                          className="px-2 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/50 text-[10px] font-black inline-flex items-center gap-1 hover:bg-rose-100 cursor-pointer disabled:opacity-50"
                        >
                          <FiXCircle size={11} />
                          <span>Revoke</span>
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={updatingMemberId === m._id}
                        onClick={() => handleMemberAction(m._id, "reactivate", 30)}
                        className="px-2 py-1 rounded-lg bg-amber-100 dark:bg-amber-950/50 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-700 text-[10px] font-black cursor-pointer disabled:opacity-50"
                      >
                        Reactivate
                      </button>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs text-gray-400 py-6 text-center">
                No Gold subscribers yet
              </p>
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 p-5 shadow-sm space-y-3">
          <h3 className="font-black text-sm text-gray-900 dark:text-white">
            Recent Subscription Payments ({subscriptions.length})
          </h3>
          <div className="space-y-2.5 max-h-80 overflow-y-auto">
            {subscriptions.length > 0 ? (
              subscriptions.map((sub) => (
                <div
                  key={sub._id}
                  className="p-3 rounded-xl bg-gray-50 dark:bg-zinc-800/50 border border-gray-100 dark:border-zinc-800 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-gray-900 dark:text-white truncate">
                      {sub.user?.fullName || "Customer"} — {sub.planName}
                    </p>
                    <p className="text-[11px] text-gray-500 dark:text-zinc-400 truncate">
                      {new Date(sub.createdAt).toLocaleDateString("en-IN")} •{" "}
                      {sub.razorpayPaymentId || sub.razorpayOrderId || "Checkout"}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-black text-gray-900 dark:text-white">
                      ₹{sub.amountPaid}
                    </p>
                    <span
                      className={`text-[10px] font-black uppercase ${sub.paymentStatus === "paid"
                          ? "text-emerald-600"
                          : sub.paymentStatus === "failed"
                            ? "text-rose-500"
                            : "text-amber-500"
                        }`}
                    >
                      {sub.paymentStatus}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs text-gray-400 py-6 text-center">
                No subscription transactions yet
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminGoldTab;
