import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useSelector } from "react-redux";
import axios from "axios";
import {
  FiTag,
  FiPlus,
  FiTrash2,
  FiX,
  FiRefreshCw,
  FiRotateCcw,
} from "react-icons/fi";
import { serverUrl, glassToast } from "../config";
import {
  DRAFT_KEYS,
  clearDraft,
  readDraft,
  writeDraft,
} from "../utils/draftStorage";

const DEFAULT_COUPON_FORM = {
  code: "",
  title: "",
  description: "",
  terms: "",
  discountType: "percentage",
  discountValue: "",
  maxDiscount: "",
  minOrderValue: "",
  shopId: "",
  expiryDate: "",
  usageLimit: "",
  perUserLimit: 1,
};

const OwnerCouponModalInner = ({ isOpen, onClose, shopData }) => {
  const { myShops } = useSelector((state) => state.owner);
  const couponDraftKey = DRAFT_KEYS.coupon(shopData?._id);
  const [initialDraft] = useState(() => readDraft(couponDraftKey));
  const isSubmittedRef = useRef(false);

  const [coupons, setCoupons] = useState([]);
  const [ownedShopsFromApi, setOwnedShopsFromApi] = useState([]);
  const [shopFilter, setShopFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(() =>
    Boolean(initialDraft?.showCreateForm)
  );
  const [submitting, setSubmitting] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const availableShops = useMemo(() => {
    const map = new Map();
    [shopData, ...(Array.isArray(myShops) ? myShops : []), ...ownedShopsFromApi]
      .filter((s) => s && s._id)
      .forEach((s) => {
        if (!map.has(s._id.toString())) {
          map.set(s._id.toString(), s);
        }
      });
    return Array.from(map.values()).sort((a, b) =>
      (a.name || "").localeCompare(b.name || "")
    );
  }, [shopData, myShops, ownedShopsFromApi]);

  const [formData, setFormData] = useState(() => {
    const saved = initialDraft?.formData;
    const base =
      saved && typeof saved === "object"
        ? { ...DEFAULT_COUPON_FORM, ...saved }
        : { ...DEFAULT_COUPON_FORM };
    if (!base.shopId && shopData?._id) {
      base.shopId = shopData._id;
    }
    return base;
  });

  const defaultFormJson = useMemo(
    () => JSON.stringify(DEFAULT_COUPON_FORM),
    []
  );
  const currentFormJson = useMemo(() => JSON.stringify(formData), [formData]);
  const hasCouponDraft =
    Boolean(initialDraft) || showCreateForm || currentFormJson !== defaultFormJson;

  useEffect(() => {
    if (isSubmittedRef.current) {
      isSubmittedRef.current = false;
      return;
    }
    if (!hasCouponDraft) return;
    writeDraft(couponDraftKey, { showCreateForm, formData });
  }, [couponDraftKey, hasCouponDraft, showCreateForm, formData]);

  const fetchCoupons = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await axios.get(`${serverUrl}/api/coupon/owner/my-coupons`, {
        withCredentials: true,
      });
      if (data.success) {
        setCoupons(data.coupons || []);
        if (Array.isArray(data.ownedShops)) {
          setOwnedShopsFromApi(data.ownedShops);
        }
      }
    } catch (error) {
      glassToast(error.response?.data?.message || "Failed to load offers", "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    let ignore = false;
    const init = async () => {
      try {
        setLoading(true);
        const { data } = await axios.get(`${serverUrl}/api/coupon/owner/my-coupons`, {
          withCredentials: true,
        });
        if (!ignore && data.success) {
          setCoupons(data.coupons || []);
          if (Array.isArray(data.ownedShops)) {
            setOwnedShopsFromApi(data.ownedShops);
          }
        }
      } catch (error) {
        if (!ignore) {
          glassToast(error.response?.data?.message || "Failed to load offers", "error");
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
  }, [isOpen, shopData?._id]);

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
      glassToast(error.response?.data?.message || "Failed to update offer", "error");
    }
  };

  const handleDelete = async (id) => {
    try {
      const { data } = await axios.delete(`${serverUrl}/api/coupon/${id}`, {
        withCredentials: true,
      });
      if (data.success) {
        setCoupons((prev) => prev.filter((c) => c._id !== id));
        setConfirmDeleteId(null);
        glassToast(data.message, "success");
      }
    } catch (error) {
      glassToast(error.response?.data?.message || "Failed to delete coupon", "error");
    }
  };

  const handleCreateCoupon = async (e) => {
    e.preventDefault();
    if (!formData.code.trim()) {
      glassToast("Please enter a valid promo code", "error");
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

    const targetShopId = formData.shopId || shopData?._id || availableShops[0]?._id;
    if (!targetShopId) {
      glassToast("Please select a restaurant", "error");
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
        scope: "shop",
        shopId: targetShopId,
        expiryDate: formData.expiryDate,
        usageLimit: formData.usageLimit ? Number(formData.usageLimit) : 0,
        perUserLimit: formData.perUserLimit ? Number(formData.perUserLimit) : 1,
      };

      const { data } = await axios.post(`${serverUrl}/api/coupon/create`, payload, {
        withCredentials: true,
      });

      if (data.success) {
        isSubmittedRef.current = true;
        clearDraft(couponDraftKey);
        setCoupons((prev) => [data.coupon, ...prev]);
        setShowCreateForm(false);
        setFormData({
          ...DEFAULT_COUPON_FORM,
          shopId: shopData?._id || availableShops[0]?._id || "",
        });
        glassToast(data.message, "success");
      }
    } catch (error) {
      glassToast(error.response?.data?.message || "Failed to create promo code", "error");
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90vh] bg-white dark:bg-zinc-900 rounded-3xl shadow-2xl border border-slate-200/80 dark:border-zinc-800 flex flex-col overflow-hidden"
      >
        <div className="p-5 sm:p-6 pb-4 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between bg-gradient-to-r from-orange-50/70 via-white to-amber-50/50 dark:from-orange-950/20 dark:via-zinc-900 dark:to-amber-950/20">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-[#ff4d2d] to-amber-500 text-white flex items-center justify-center shadow-md shadow-orange-500/20">
              <FiTag size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
                  Restaurant Promo Offers
                </h2>
                <span className="text-[10px] font-extrabold uppercase tracking-wider bg-orange-100 dark:bg-orange-950/80 text-[#ff4d2d] dark:text-orange-400 px-2.5 py-0.5 rounded-full">
                  {shopData?.name}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-zinc-400 font-medium">
                Create & control custom discounts for diners ordering from this outlet
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-600 dark:text-zinc-300 flex items-center justify-center transition cursor-pointer"
          >
            <FiX size={18} />
          </button>
        </div>

        <div className="px-5 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-zinc-800/80 bg-slate-50/50 dark:bg-zinc-950/30">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-xs font-bold text-slate-500 dark:text-zinc-400">
              Active Offers:{" "}
              <strong className="text-slate-900 dark:text-white">
                {coupons.filter((c) => c.isActive).length}
              </strong>
            </span>
            {availableShops.length > 1 && (
              <select
                value={shopFilter}
                onChange={(e) => setShopFilter(e.target.value)}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 focus:outline-none focus:border-[#ff4d2d]"
              >
                <option value="all">All Restaurants ({availableShops.length})</option>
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
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchCoupons}
              className="p-2 rounded-xl bg-white dark:bg-zinc-800 border border-slate-200/80 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-700 transition cursor-pointer"
              title="Refresh"
            >
              <FiRefreshCw size={14} className={loading ? "animate-spin" : ""} />
            </button>
            <button
              type="button"
              onClick={() => setShowCreateForm(!showCreateForm)}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                showCreateForm
                  ? "bg-slate-200 dark:bg-zinc-700 text-slate-800 dark:text-zinc-100"
                  : "bg-[#ff4d2d] text-white shadow-sm shadow-orange-500/20 hover:bg-[#e03d1f]"
              }`}
            >
              {showCreateForm ? (
                <>
                  <FiX size={14} /> Close Form
                </>
              ) : (
                <>
                  <FiPlus size={14} /> Create New Offer
                </>
              )}
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-4 flex-1">
          {showCreateForm && (
            <div className="p-5 rounded-2xl bg-orange-50/50 dark:bg-zinc-800/60 border border-orange-200/80 dark:border-zinc-700 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                  <FiTag className="text-[#ff4d2d]" /> New Outlet Coupon
                </h4>
                <div className="flex items-center gap-2.5 flex-wrap">
                  {(Boolean(initialDraft) || currentFormJson !== defaultFormJson) && (
                    <button
                      type="button"
                      onClick={() => {
                        isSubmittedRef.current = true;
                        clearDraft(couponDraftKey);
                        setFormData({ ...DEFAULT_COUPON_FORM });
                        glassToast("Coupon draft cleared", "success");
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                    >
                      <FiRotateCcw size={12} /> Clear Draft
                    </button>
                  )}
                  <span className="text-[11px] font-bold text-orange-600 dark:text-orange-400">
                    {(availableShops.find((s) => s._id === (formData.shopId || shopData?._id)) || shopData)?.name || "Select Restaurant"}
                  </span>
                </div>
              </div>

              <form onSubmit={handleCreateCoupon} className="space-y-3.5 text-xs sm:text-sm">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-zinc-300 mb-1">
                    Select Restaurant * ({availableShops.length} available)
                  </label>
                  <select
                    required
                    value={formData.shopId || shopData?._id || ""}
                    onChange={(e) => setFormData({ ...formData, shopId: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-800 dark:text-zinc-100 focus:outline-none focus:border-[#ff4d2d]"
                  >
                    <option value="">Choose a Restaurant</option>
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
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-zinc-300 mb-1">
                      Coupon Code *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. TASTY20"
                      value={formData.code}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          code: e.target.value.toUpperCase().replace(/\s+/g, ""),
                        })
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-800 dark:text-zinc-100 font-mono font-bold tracking-wider focus:outline-none focus:border-[#ff4d2d]"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 dark:text-zinc-300 mb-1">
                      Offer Title *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. 20% Off Weekend Special"
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-800 dark:text-zinc-100 focus:outline-none focus:border-[#ff4d2d]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-zinc-300 mb-1">
                    Short Description
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Get 20% off on all pizzas and biryani above ₹249"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-800 dark:text-zinc-100 focus:outline-none focus:border-[#ff4d2d]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-zinc-300 mb-1">
                    Terms & Conditions
                  </label>
                  <textarea
                    rows={3}
                    placeholder={"e.g. Valid once per customer on orders above ₹199.\nApplicable on selected menu items."}
                    value={formData.terms}
                    onChange={(e) => setFormData({ ...formData, terms: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-800 dark:text-zinc-100 focus:outline-none focus:border-[#ff4d2d] resize-y"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-zinc-300 mb-1">
                      Discount Type *
                    </label>
                    <select
                      value={formData.discountType}
                      onChange={(e) => setFormData({ ...formData, discountType: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-800 dark:text-zinc-100 focus:outline-none focus:border-[#ff4d2d]"
                    >
                      <option value="percentage">Percentage (%) Off</option>
                      <option value="flat">Flat Amount (₹) Off</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 dark:text-zinc-300 mb-1">
                      Discount Value *
                    </label>
                    <input
                      type="number"
                      required
                      min="1"
                      placeholder={formData.discountType === "percentage" ? "20" : "50"}
                      value={formData.discountValue}
                      onChange={(e) => setFormData({ ...formData, discountValue: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-800 dark:text-zinc-100 focus:outline-none focus:border-[#ff4d2d]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-zinc-300 mb-1">
                      Min Order Value (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      placeholder="199"
                      value={formData.minOrderValue}
                      onChange={(e) => setFormData({ ...formData, minOrderValue: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-800 dark:text-zinc-100 focus:outline-none focus:border-[#ff4d2d]"
                    />
                  </div>

                  {formData.discountType === "percentage" ? (
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-zinc-300 mb-1">
                        Max Cap (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        placeholder="100 (0 for no limit)"
                        value={formData.maxDiscount}
                        onChange={(e) =>
                          setFormData({ ...formData, maxDiscount: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-800 dark:text-zinc-100 focus:outline-none focus:border-[#ff4d2d]"
                      />
                    </div>
                  ) : (
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-zinc-300 mb-1">
                        Per Customer Limit
                      </label>
                      <input
                        type="number"
                        min="1"
                        placeholder="1"
                        value={formData.perUserLimit}
                        onChange={(e) =>
                          setFormData({ ...formData, perUserLimit: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-800 dark:text-zinc-100 focus:outline-none focus:border-[#ff4d2d]"
                      />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-zinc-300 mb-1">
                      Offer Expiry Date *
                    </label>
                    <input
                      type="date"
                      required
                      min={new Date().toISOString().split("T")[0]}
                      value={formData.expiryDate}
                      onChange={(e) => setFormData({ ...formData, expiryDate: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-800 dark:text-zinc-100 focus:outline-none focus:border-[#ff4d2d]"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 dark:text-zinc-300 mb-1">
                      Total Uses Limit (0 = ∞)
                    </label>
                    <input
                      type="number"
                      min="0"
                      placeholder="0"
                      value={formData.usageLimit}
                      onChange={(e) => setFormData({ ...formData, usageLimit: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-800 dark:text-zinc-100 focus:outline-none focus:border-[#ff4d2d]"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowCreateForm(false)}
                    className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-zinc-700 text-slate-700 dark:text-zinc-200 font-bold text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2 rounded-xl bg-[#ff4d2d] text-white font-bold text-xs shadow-sm hover:bg-[#e03d1f] disabled:opacity-50 cursor-pointer"
                  >
                    {submitting ? "Publishing..." : "Publish Promo Offer"}
                  </button>
                </div>
              </form>
            </div>
          )}

          {coupons.filter((c) => shopFilter === "all" || (c.shop?._id || c.shop)?.toString() === shopFilter).length === 0 ? (
            <div className="py-12 text-center text-slate-400">
              <div className="w-16 h-16 rounded-3xl bg-orange-50 dark:bg-zinc-800 flex items-center justify-center mx-auto mb-3 text-orange-500">
                <FiTag size={28} />
              </div>
              <h3 className="font-bold text-slate-800 dark:text-zinc-200 text-sm">
                No active promo codes yet
              </h3>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                Boost your order volume! Click "Create New Offer" to give diners a great discount code.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {coupons
                .filter((c) => shopFilter === "all" || (c.shop?._id || c.shop)?.toString() === shopFilter)
                .map((coupon) => (
                <div
                  key={coupon._id}
                  className="p-4 rounded-2xl bg-white dark:bg-zinc-800/70 border border-slate-200/70 dark:border-zinc-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-2xs hover:border-orange-200 dark:hover:border-zinc-700 transition"
                >
                  <div className="flex items-start gap-3">
                    <div className="px-3 py-1.5 rounded-xl bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-900/60 text-[#ff4d2d] font-mono font-black text-xs uppercase tracking-wider shrink-0 mt-0.5">
                      {coupon.code}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                          {coupon.title}
                        </h4>
                        <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                          {coupon.discountType === "percentage"
                            ? `${coupon.discountValue}% OFF`
                            : `₹${coupon.discountValue} OFF`}
                        </span>
                        {coupon.shop?.name && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 border border-orange-200/70 dark:border-orange-900/50">
                            {coupon.shop.name}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                        {coupon.description || `Valid on orders above ₹${coupon.minOrderValue}`}
                      </p>
                      {coupon.terms && (
                        <p
                          className="text-[11px] text-amber-600 dark:text-amber-400 mt-0.5 line-clamp-1"
                          title={coupon.terms}
                        >
                          T&C: {coupon.terms}
                        </p>
                      )}
                      <div className="flex items-center gap-3 mt-1.5 text-[11px] text-slate-400">
                        <span>Min Order: ₹{coupon.minOrderValue}</span>
                        <span>•</span>
                        <span>
                          Used: <strong>{coupon.usedCount || 0}</strong>
                          {coupon.usageLimit > 0 ? ` / ${coupon.usageLimit}` : ""}
                        </span>
                        <span>•</span>
                        <span>
                          Expires:{" "}
                          {new Date(coupon.expiryDate).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                          })}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(coupon._id)}
                      className={`px-3 py-1 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                        coupon.isActive
                          ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 border border-emerald-200 dark:border-emerald-800"
                          : "bg-slate-100 dark:bg-zinc-800 text-slate-400 border border-slate-200 dark:border-zinc-700"
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          coupon.isActive ? "bg-emerald-500 animate-pulse" : "bg-slate-400"
                        }`}
                      />
                      <span>{coupon.isActive ? "Active" : "Paused"}</span>
                    </button>

                    {confirmDeleteId === coupon._id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleDelete(coupon._id)}
                          className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-zinc-700 text-slate-600 dark:text-zinc-200 text-[11px] font-bold cursor-pointer"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(coupon._id)}
                        className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-[#E23744] hover:bg-rose-100 transition cursor-pointer"
                        title="Delete Offer"
                      >
                        <FiTrash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 bg-slate-50 dark:bg-zinc-950 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
          <span>Target Outlet: {shopData?.name}</span>
          <button
            type="button"
            onClick={onClose}
            className="font-bold text-slate-700 dark:text-zinc-200 hover:underline cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

const OwnerCouponModal = ({ isOpen, onClose, shopData }) => {
  if (!isOpen || !shopData) return null;
  return (
    <OwnerCouponModalInner
      key={shopData._id || "default"}
      isOpen={isOpen}
      onClose={onClose}
      shopData={shopData}
    />
  );
};

export default OwnerCouponModal;
