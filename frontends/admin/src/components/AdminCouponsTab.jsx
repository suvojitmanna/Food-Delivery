import { useState, useEffect, useMemo, useCallback } from "react";
import axios from "axios";
import {
  FiTag,
  FiPlus,
  FiSearch,
  FiTrash2,
  FiCheck,
  FiPercent,
  FiX,
  FiRefreshCw,
} from "react-icons/fi";
import { serverUrl, glassToast } from "../config";

const AdminCouponsTab = ({ shops = [] }) => {
  const [coupons, setCoupons] = useState([]);
  const [fallbackShops, setFallbackShops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [scopeFilter, setScopeFilter] = useState("all");
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    code: "",
    title: "",
    description: "",
    terms: "",
    discountType: "percentage",
    discountValue: "",
    maxDiscount: "",
    minOrderValue: "",
    scope: "global",
    shopId: "",
    expiryDate: "",
    usageLimit: "",
    perUserLimit: 1,
  });

  const fetchCoupons = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await axios.get(`${serverUrl}/api/coupon/admin/all`, {
        withCredentials: true,
      });
      if (data.success) {
        setCoupons(data.coupons || []);
      }
    } catch (error) {
      glassToast(error.response?.data?.message || "Failed to load coupons", "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    const init = async () => {
      try {
        const { data } = await axios.get(`${serverUrl}/api/coupon/admin/all`, {
          withCredentials: true,
        });
        if (!ignore && data.success) {
          setCoupons(data.coupons || []);
        }
      } catch (error) {
        if (!ignore) {
          glassToast(error.response?.data?.message || "Failed to load coupons", "error");
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };
    init();
    return () => {
      ignore = true;
    };
  }, []);

  const handleToggleStatus = async (id) => {
    try {
      const { data } = await axios.put(
        `${serverUrl}/api/coupon/toggle/${id}`,
        {},
        { withCredentials: true }
      );
      if (data.success) {
        setCoupons((prev) =>
          prev.map((c) => (c._id === id ? { ...c, isActive: !c.isActive } : c))
        );
        glassToast(data.message, "success");
      }
    } catch (error) {
      glassToast(error.response?.data?.message || "Failed to update status", "error");
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to permanently delete this coupon?")) return;
    try {
      const { data } = await axios.delete(`${serverUrl}/api/coupon/${id}`, {
        withCredentials: true,
      });
      if (data.success) {
        setCoupons((prev) => prev.filter((c) => c._id !== id));
        glassToast(data.message, "success");
      }
    } catch (error) {
      glassToast(error.response?.data?.message || "Failed to delete coupon", "error");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.code.trim()) {
      glassToast("Please enter a valid coupon code", "error");
      return;
    }
    if (!formData.title.trim()) {
      glassToast("Please enter an offer title", "error");
      return;
    }
    if (!formData.discountValue || Number(formData.discountValue) <= 0) {
      glassToast("Please enter a valid discount value", "error");
      return;
    }
    if (formData.scope === "shop" && !formData.shopId) {
      glassToast("Please select a target restaurant", "error");
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        code: formData.code.trim().toUpperCase(),
        title: formData.title.trim(),
        description: formData.description.trim(),
        terms: formData.terms.trim(),
        discountType: formData.discountType,
        discountValue: Number(formData.discountValue),
        maxDiscount: formData.maxDiscount ? Number(formData.maxDiscount) : 0,
        minOrderValue: formData.minOrderValue ? Number(formData.minOrderValue) : 0,
        scope: formData.scope,
        shopId: formData.scope === "shop" ? formData.shopId : null,
        expiryDate: formData.expiryDate,
        usageLimit: formData.usageLimit ? Number(formData.usageLimit) : 0,
        perUserLimit: formData.perUserLimit ? Number(formData.perUserLimit) : 1,
      };

      const { data } = await axios.post(`${serverUrl}/api/coupon/create`, payload, {
        withCredentials: true,
      });

      if (data.success) {
        setCoupons((prev) => [data.coupon, ...prev]);
        setShowModal(false);
        setFormData({
          code: "",
          title: "",
          description: "",
          terms: "",
          discountType: "percentage",
          discountValue: "",
          maxDiscount: "",
          minOrderValue: "",
          scope: "global",
          shopId: "",
          expiryDate: "",
          usageLimit: "",
          perUserLimit: 1,
        });
        glassToast(data.message, "success");
      }
    } catch (error) {
      glassToast(error.response?.data?.message || "Failed to create coupon", "error");
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    if (Array.isArray(shops) && shops.length > 0) return;
    let ignore = false;
    const loadShops = async () => {
      try {
        const { data } = await axios.get(`${serverUrl}/api/admin/shops`, {
          withCredentials: true,
        });
        if (!ignore && data.success && Array.isArray(data.shops)) {
          setFallbackShops(data.shops);
        }
      } catch {
        // Ignore; parent VingoOwner also fetches shops
      }
    };
    loadShops();
    return () => {
      ignore = true;
    };
  }, [shops]);

  const availableShops = useMemo(() => {
    const source = Array.isArray(shops) && shops.length > 0 ? shops : fallbackShops;
    return [...source].sort((a, b) => (a.name || "").localeCompare(b.name || ""));
  }, [shops, fallbackShops]);

  const filteredCoupons = useMemo(() => {
    return coupons.filter((c) => {
      const q = searchQuery.toLowerCase();
      const matchSearch =
        c.code?.toLowerCase().includes(q) ||
        c.title?.toLowerCase().includes(q) ||
        c.shop?.name?.toLowerCase().includes(q);
      const matchScope =
        scopeFilter === "all" ||
        (scopeFilter === "global" && c.scope === "global") ||
        (scopeFilter === "shop" && c.scope === "shop");
      return matchSearch && matchScope;
    });
  }, [coupons, searchQuery, scopeFilter]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white flex items-center gap-2.5">
            <span className="p-2 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-[#E23744]">
              <FiTag size={20} />
            </span>
            Coupons & Promotional Offers
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-zinc-400 mt-1">
            Create site-wide vouchers and restaurant promotional discount campaigns
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchCoupons}
            className="p-3 rounded-2xl bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-300 hover:bg-gray-200 dark:hover:bg-zinc-700 transition cursor-pointer"
            title="Refresh coupons"
          >
            <FiRefreshCw size={16} className={loading ? "animate-spin" : ""} />
          </button>
          <button
            onClick={() => setShowModal(true)}
            className="flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-r from-[#E23744] to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white font-black text-xs sm:text-sm shadow-lg shadow-rose-500/25 active:scale-95 transition cursor-pointer"
          >
            <FiPlus size={18} />
            <span>Create New Coupon</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">
              Total Coupons
            </span>
            <p className="text-3xl font-black text-gray-900 dark:text-white mt-1">
              {coupons.length}
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 flex items-center justify-center">
            <FiTag size={22} />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">
              Live Active Deals
            </span>
            <p className="text-3xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
              {coupons.filter((c) => c.isActive).length}
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center">
            <FiCheck size={22} />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">
              Total Redemptions
            </span>
            <p className="text-3xl font-black text-purple-600 dark:text-purple-400 mt-1">
              {coupons.reduce((acc, c) => acc + (c.usedCount || 0), 0)}
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-purple-50 dark:bg-purple-950/40 text-purple-600 flex items-center justify-center">
            <FiPercent size={22} />
          </div>
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
          <input
            type="text"
            placeholder="Search code, title, or shop..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-xl text-xs sm:text-sm bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 text-gray-800 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <span className="text-xs font-bold text-gray-400">Scope:</span>
          <select
            value={scopeFilter}
            onChange={(e) => setScopeFilter(e.target.value)}
            className="px-3 py-2 rounded-xl text-xs sm:text-sm bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 text-gray-800 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
          >
            <option value="all">All Offers</option>
            <option value="global">Platform Global</option>
            <option value="shop">Restaurant Specific</option>
          </select>
        </div>
      </div>

      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-gray-100 dark:border-zinc-800 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-gray-50 dark:bg-zinc-800/60 text-gray-500 dark:text-zinc-400 font-bold border-b border-gray-100 dark:border-zinc-800">
              <tr>
                <th className="px-5 py-3.5">Coupon & Title</th>
                <th className="px-5 py-3.5">Discount</th>
                <th className="px-5 py-3.5">Scope & Target</th>
                <th className="px-5 py-3.5">Min Order</th>
                <th className="px-5 py-3.5">Usage</th>
                <th className="px-5 py-3.5">Expires</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-zinc-800 font-medium">
              {filteredCoupons.length > 0 ? (
                filteredCoupons.map((coupon) => (
                  <tr
                    key={coupon._id}
                    className="hover:bg-gray-50/60 dark:hover:bg-zinc-800/40 transition"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-[#E23744] font-black tracking-wider text-xs font-mono">
                          {coupon.code}
                        </div>
                        <div>
                          <p className="font-bold text-gray-900 dark:text-white leading-tight">
                            {coupon.title}
                          </p>
                          {coupon.description && (
                            <p className="text-[11px] text-gray-400 truncate max-w-xs mt-0.5">
                              {coupon.description}
                            </p>
                          )}
                          {coupon.terms && (
                            <p
                              className="text-[11px] text-amber-600 dark:text-amber-400 truncate max-w-xs mt-0.5"
                              title={coupon.terms}
                            >
                              T&C: {coupon.terms}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-4 font-bold text-gray-800 dark:text-zinc-200">
                      {coupon.discountType === "percentage" ? (
                        <span className="text-rose-600 dark:text-rose-400">
                          {coupon.discountValue}% OFF
                          {coupon.maxDiscount > 0 && (
                            <span className="text-[11px] text-gray-400 block font-normal">
                              Up to ₹{coupon.maxDiscount}
                            </span>
                          )}
                        </span>
                      ) : (
                        <span className="text-emerald-600 dark:text-emerald-400">
                          ₹{coupon.discountValue} FLAT OFF
                        </span>
                      )}
                    </td>

                    <td className="px-5 py-4">
                      {coupon.scope === "global" ? (
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 border border-purple-200 dark:border-purple-900/40">
                          🌐 Platform Global
                        </span>
                      ) : (
                        <div className="text-xs">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-900/40 block w-fit mb-1">
                            🍽️ Restaurant Only
                          </span>
                          <span className="font-semibold text-gray-800 dark:text-zinc-200">
                            {coupon.shop?.name || "Target Shop"}
                          </span>
                        </div>
                      )}
                    </td>

                    <td className="px-5 py-4 font-bold text-gray-700 dark:text-zinc-300">
                      {coupon.minOrderValue > 0 ? `₹${coupon.minOrderValue}` : "No min"}
                    </td>

                    <td className="px-5 py-4">
                      <span className="font-bold text-gray-900 dark:text-white">
                        {coupon.usedCount || 0}
                      </span>
                      <span className="text-gray-400 text-xs">
                        {" / "}
                        {coupon.usageLimit > 0 ? coupon.usageLimit : "∞"}
                      </span>
                    </td>

                    <td className="px-5 py-4 text-xs text-gray-500 dark:text-zinc-400">
                      {new Date(coupon.expiryDate).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </td>

                    <td className="px-5 py-4">
                      <button
                        onClick={() => handleToggleStatus(coupon._id)}
                        className={`px-3 py-1 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${coupon.isActive
                          ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 border border-emerald-200 dark:border-emerald-800"
                          : "bg-gray-100 dark:bg-zinc-800 text-gray-400 border border-gray-200 dark:border-zinc-700"
                          }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${coupon.isActive ? "bg-emerald-500 animate-pulse" : "bg-gray-400"
                            }`}
                        />
                        <span>{coupon.isActive ? "Active" : "Paused"}</span>
                      </button>
                    </td>

                    <td className="px-5 py-4 text-right">
                      <button
                        onClick={() => handleDelete(coupon._id)}
                        className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-[#E23744] hover:bg-rose-100 dark:hover:bg-rose-900/40 transition cursor-pointer"
                        title="Delete Coupon"
                      >
                        <FiTrash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-gray-400">
                    No coupons found matching your criteria
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-xl bg-white dark:bg-zinc-900 rounded-3xl p-6 sm:p-7 shadow-2xl border border-gray-100 dark:border-zinc-800 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-zinc-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-[#E23744] flex items-center justify-center font-bold">
                  <FiTag size={18} />
                </div>
                <div>
                  <h3 className="font-black text-base sm:text-lg text-gray-900 dark:text-white">
                    Create New Coupon Offer
                  </h3>
                  <p className="text-xs text-gray-400">
                    Configure platform or restaurant-specific promotional discount
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-xl text-gray-400 hover:text-gray-600 dark:hover:text-zinc-200 bg-gray-100 dark:bg-zinc-800 cursor-pointer"
              >
                <FiX size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-xs sm:text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 dark:text-zinc-300 mb-1">
                    Coupon Code *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. WELCOME150"
                    value={formData.code}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        code: e.target.value.toUpperCase().replace(/\s+/g, ""),
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-800 dark:text-zinc-100 font-mono font-bold tracking-wider focus:outline-none focus:border-[#E23744]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 dark:text-zinc-300 mb-1">
                    Offer Title *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Flat 50% Off On Feasts"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-800 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-700 dark:text-zinc-300 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  placeholder="e.g. Valid on all orders above ₹199. Max discount ₹120."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-800 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
                />
              </div>

              <div>
                <label className="block font-bold text-gray-700 dark:text-zinc-300 mb-1">
                  Terms & Conditions
                </label>
                <textarea
                  rows={3}
                  placeholder={"e.g. Valid once per user on orders above ₹199.\nNot combinable with other offers."}
                  value={formData.terms}
                  onChange={(e) => setFormData({ ...formData, terms: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-800 dark:text-zinc-100 focus:outline-none focus:border-[#E23744] resize-y"
                />
              </div>

              <div className="p-3.5 rounded-2xl bg-gray-50 dark:bg-zinc-800/50 border border-gray-200 dark:border-zinc-700 space-y-3">
                <span className="font-bold text-gray-700 dark:text-zinc-300 block">
                  Applicable Scope *
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, scope: "global", shopId: "" })}
                    className={`p-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-1 transition cursor-pointer ${formData.scope === "global"
                      ? "bg-rose-50 dark:bg-rose-950/40 border-[#E23744] text-[#E23744]"
                      : "bg-white dark:bg-zinc-800 border-gray-200 dark:border-zinc-700 text-gray-600 dark:text-zinc-400"
                      }`}
                  >
                    <span>🌐 Platform Global</span>
                    <span className="text-[10px] font-normal opacity-80">
                      Applies to all restaurants
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, scope: "shop" })}
                    className={`p-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-1 transition cursor-pointer ${formData.scope === "shop"
                      ? "bg-rose-50 dark:bg-rose-950/40 border-[#E23744] text-[#E23744]"
                      : "bg-white dark:bg-zinc-800 border-gray-200 dark:border-zinc-700 text-gray-600 dark:text-zinc-400"
                      }`}
                  >
                    <span>🍽️ Specific Restaurant</span>
                    <span className="text-[10px] font-normal opacity-80">
                      Target single food outlet
                    </span>
                  </button>
                </div>

                {formData.scope === "shop" && (
                  <div className="pt-2">
                    <label className="block font-bold text-gray-700 dark:text-zinc-300 mb-1">
                      Choose Target Restaurant *
                    </label>
                    <select
                      required
                      value={formData.shopId}
                      onChange={(e) => setFormData({ ...formData, shopId: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-800 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
                    >
                      <option value="">Select a Restaurant</option>
                      {availableShops.map((s) => {
                        const outletLabel =
                          s.outletName?.trim() ||
                          s.address?.split(",")[0]?.trim() ||
                          "";
                        return (
                          <option key={s._id} value={s._id}>
                            {s.name}
                            {outletLabel ? ` — ${outletLabel}` : ""} ({s.city || "N/A"})
                          </option>
                        );
                      })}
                    </select>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 dark:text-zinc-300 mb-1">
                    Discount Type *
                  </label>
                  <select
                    value={formData.discountType}
                    onChange={(e) => setFormData({ ...formData, discountType: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-800 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
                  >
                    <option value="percentage">Percentage (%) Off</option>
                    <option value="flat">Flat Amount (₹) Off</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-gray-700 dark:text-zinc-300 mb-1">
                    Discount Value *
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    placeholder={formData.discountType === "percentage" ? "50" : "100"}
                    value={formData.discountValue}
                    onChange={(e) => setFormData({ ...formData, discountValue: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-800 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 dark:text-zinc-300 mb-1">
                    Min Order Value (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="199"
                    value={formData.minOrderValue}
                    onChange={(e) => setFormData({ ...formData, minOrderValue: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-800 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
                  />
                </div>

                {formData.discountType === "percentage" ? (
                  <div>
                    <label className="block font-bold text-gray-700 dark:text-zinc-300 mb-1">
                      Max Discount Cap (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      placeholder="100 (0 for no limit)"
                      value={formData.maxDiscount}
                      onChange={(e) => setFormData({ ...formData, maxDiscount: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-800 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block font-bold text-gray-700 dark:text-zinc-300 mb-1">
                      Per User Limit
                    </label>
                    <input
                      type="number"
                      min="1"
                      placeholder="1"
                      value={formData.perUserLimit}
                      onChange={(e) => setFormData({ ...formData, perUserLimit: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-800 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 dark:text-zinc-300 mb-1">
                    Expiry Date *
                  </label>
                  <input
                    type="date"
                    required
                    min={new Date().toISOString().split("T")[0]}
                    value={formData.expiryDate}
                    onChange={(e) => setFormData({ ...formData, expiryDate: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-800 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 dark:text-zinc-300 mb-1">
                    Total Uses Cap (0 = ∞)
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={formData.usageLimit}
                    onChange={(e) => setFormData({ ...formData, usageLimit: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-800 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
                  />
                </div>
              </div>

              {formData.code && (
                <div className="p-3.5 rounded-2xl bg-rose-50/60 dark:bg-rose-950/20 border border-dashed border-rose-300 dark:border-rose-900/40 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-rose-500">
                      Customer Preview
                    </span>
                    <h5 className="font-bold text-gray-900 dark:text-white text-sm">
                      {formData.title || "Offer Title"}
                    </h5>
                    <p className="text-xs text-gray-500">
                      Use code <strong className="font-mono text-[#E23744]">{formData.code}</strong> to save{" "}
                      {formData.discountType === "percentage"
                        ? `${formData.discountValue || 0}%`
                        : `₹${formData.discountValue || 0}`}
                    </p>
                  </div>
                  <div className="px-3 py-1 rounded-xl bg-[#E23744] text-white text-xs font-bold">
                    APPLY
                  </div>
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-300 font-bold text-xs cursor-pointer hover:bg-gray-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#E23744] to-rose-600 text-white font-black text-xs shadow-md hover:from-rose-600 hover:to-rose-700 transition cursor-pointer disabled:opacity-50"
                >
                  {submitting ? "Publishing..." : "Create & Publish Coupon"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminCouponsTab;
