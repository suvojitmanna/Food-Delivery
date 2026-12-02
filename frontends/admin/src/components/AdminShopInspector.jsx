import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FiArrowLeft,
  FiCheckCircle,
  FiXCircle,
  FiAlertTriangle,
  FiMapPin,
  FiClock,
  FiPhone,
  FiMail,
  FiUser,
  FiShield,
  FiCreditCard,
  FiFileText,
  FiExternalLink,
  FiShoppingBag,
  FiLayers,
  FiSearch,
  FiTrash2,
  FiSliders,
} from "react-icons/fi";
import { MdStorefront, MdOutlineDeliveryDining } from "react-icons/md";
import { FaUtensils, FaCrown } from "react-icons/fa6";
import { SHOP_INSPECT_NAV_SECTIONS } from "../constants/adminNav";
import { getAdminShopStatusMeta } from "../utils/scheduleHelper";

const getVerificationMeta = (status) => {
  if (status === "under_review") {
    return {
      label: "Pending Verification (Not Live)",
      badgeClass:
        "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60",
    };
  }
  if (status === "rejected") {
    return {
      label: "Rejected (Not Live)",
      badgeClass:
        "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60",
    };
  }
  if (status === "draft") {
    return {
      label: "Draft (Not Live)",
      badgeClass:
        "bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 border-slate-200 dark:border-zinc-700",
    };
  }
  return {
    label: "Verified Partner (Live)",
    badgeClass:
      "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60",
  };
};

const DocLinkRow = ({ label, value, url }) => (
  <div className="p-3.5 rounded-2xl bg-gray-50 dark:bg-zinc-800/60 border border-gray-100 dark:border-zinc-800 flex items-center justify-between gap-3">
    <div className="min-w-0">
      <p className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400">
        {label}
      </p>
      <p className="text-xs font-bold text-gray-900 dark:text-zinc-100 mt-0.5 truncate tabular-nums">
        {value || "Not provided"}
      </p>
    </div>
    {url ? (
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className="px-3 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 text-[11px] font-bold text-[#E23744] hover:bg-rose-50 dark:hover:bg-zinc-800 flex items-center gap-1 shrink-0 transition"
      >
        <span>View Doc</span>
        <FiExternalLink size={11} />
      </a>
    ) : (
      <span className="text-[10px] font-semibold text-gray-400 shrink-0">
        No file
      </span>
    )}
  </div>
);

const AdminShopInspector = ({
  loading,
  details,
  activeTab,
  onSelectTab,
  onBack,
  backLabel = "Back to All Shops",
  onVerifyAction,
  onToggleShopStatus,
  onToggleShopCod,
  onToggleShopGold,
  onUpdateShopGoldSettings,
  platformCodEnabled = true,
  onSelectShopId,
  onToggleItemAvailability,
  onDeleteItem,
  onUpdateOrderStatus,
  actionLoading,
}) => {
  const [adminNote, setAdminNote] = useState("");
  const [menuSearch, setMenuSearch] = useState("");
  const [menuStockFilter, setMenuStockFilter] = useState("all");
  const [orderSearch, setOrderSearch] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState("all");
  const [showGoldEditor, setShowGoldEditor] = useState(false);
  const [goldForm, setGoldForm] = useState({
    isGoldPartner: true,
    goldExtraDiscountPercent: 10,
    goldExtraDiscountMaxCap: 100,
    goldMinOrderValue: 199,
    goldDineOutDiscountPercent: 25,
  });
  const [savingGoldSettings, setSavingGoldSettings] = useState(false);

  const shop = details?.shop;

  const openGoldEditorWithShop = () => {
    if (!showGoldEditor && shop) {
      setGoldForm({
        isGoldPartner: shop.isGoldPartner !== false,
        goldExtraDiscountPercent: shop.goldExtraDiscountPercent ?? 10,
        goldExtraDiscountMaxCap: shop.goldExtraDiscountMaxCap ?? 100,
        goldMinOrderValue: shop.goldMinOrderValue ?? 199,
        goldDineOutDiscountPercent: shop.goldDineOutDiscountPercent ?? 25,
      });
    }
    setShowGoldEditor((prev) => !prev);
  };
  const owner = details?.owner || shop?.owner;
  const ownerShops = useMemo(
    () => details?.ownerShops || [],
    [details?.ownerShops]
  );
  const orders = useMemo(() => details?.orders || [], [details?.orders]);
  const items = useMemo(() => shop?.items || [], [shop?.items]);

  const orderStats = shop?.orderStats || {
    totalOrders: 0,
    deliveredOrders: 0,
    activeOrders: 0,
    cancelledOrders: 0,
    grossRevenue: 0,
    platformCommission: 0,
    netPayout: 0,
  };

  const verificationMeta = getVerificationMeta(shop?.onboardingStatus);
  const shopStatusMeta = getAdminShopStatusMeta(shop);
  const isVerified = !["draft", "under_review", "rejected"].includes(
    shop?.onboardingStatus
  );

  const inStockCount = useMemo(
    () => items.filter((item) => item.isAvailable !== false).length,
    [items]
  );

  const filteredMenuItems = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    return items.filter((item) => {
      const matchesQuery =
        !q ||
        item.name?.toLowerCase().includes(q) ||
        item.category?.toLowerCase().includes(q) ||
        item.type?.toLowerCase().includes(q);
      const isAvail = item.isAvailable !== false;
      const matchesStock =
        menuStockFilter === "all" ||
        (menuStockFilter === "in_stock" && isAvail) ||
        (menuStockFilter === "out_of_stock" && !isAvail);
      return matchesQuery && matchesStock;
    });
  }, [items, menuSearch, menuStockFilter]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((ord) => {
      const matchesStatus =
        orderStatusFilter === "all" || ord.status === orderStatusFilter;
      const orderIdMatch = ord._id?.toLowerCase().includes(q);
      const customerMatch =
        ord.customer?.fullName?.toLowerCase().includes(q) ||
        ord.deliveryAddress?.receiverName?.toLowerCase().includes(q) ||
        ord.customer?.mobile?.toLowerCase().includes(q) ||
        ord.deliveryAddress?.mobileNumber?.toLowerCase().includes(q);
      const itemMatch = ord.items?.some((it) =>
        it.name?.toLowerCase().includes(q)
      );
      return matchesStatus && (!q || orderIdMatch || customerMatch || itemMatch);
    });
  }, [orders, orderSearch, orderStatusFilter]);

  const inspectCounts = {
    menuCount: items.length,
    ordersCount: orderStats.totalOrders,
    ownerShopsCount: ownerShops.length,
  };

  if (loading && !details) {
    return (
      <div className="p-12 rounded-3xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm flex flex-col items-center justify-center gap-3">
        <div className="w-9 h-9 border-4 border-[#E23744] border-t-transparent rounded-full animate-spin" />
        <p className="text-sm font-bold text-gray-500 dark:text-zinc-400">
          Loading A–Z restaurant, menu, bank & order details...
        </p>
      </div>
    );
  }

  if (!shop && ownerShops.length === 0) {
    return (
      <div className="p-10 rounded-3xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-[#E23744] flex items-center justify-center">
          <MdStorefront size={26} />
        </div>
        <div className="space-y-1">
          <p className="text-base font-black text-gray-900 dark:text-white">
            This restaurant owner has not registered any shop yet.
          </p>
          <p className="text-xs text-gray-500 dark:text-zinc-400">
            Account: {owner?.fullName || "N/A"} ({owner?.email || "N/A"})
          </p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gray-900 dark:bg-zinc-800 text-white text-xs font-bold hover:opacity-90 transition cursor-pointer"
        >
          <FiArrowLeft size={14} />
          <span>{backLabel}</span>
        </button>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className="space-y-6"
    >
      <div className="rounded-3xl bg-white dark:bg-zinc-900 border border-gray-200/80 dark:border-zinc-800 shadow-sm overflow-hidden">
        <div className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-4 min-w-0">
            {shop?.image ? (
              <img
                src={shop.image}
                alt={shop.name}
                className="w-16 h-16 rounded-2xl object-cover border border-gray-200 dark:border-zinc-700 shrink-0"
              />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-rose-100 dark:bg-rose-950/50 text-[#E23744] flex items-center justify-center shrink-0">
                <MdStorefront size={28} />
              </div>
            )}

            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-black text-gray-900 dark:text-white truncate">
                  {shop ? shop.name : owner?.fullName || "Owner & Shop Details"}
                </h2>
                {shop && (
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${verificationMeta.badgeClass}`}
                  >
                    {verificationMeta.label}
                  </span>
                )}
                {shop && isVerified && (
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${shopStatusMeta.pillClass}`}
                  >
                    {shopStatusMeta.inspectorLabel}
                  </span>
                )}
              </div>

              <p className="text-xs text-gray-500 dark:text-zinc-400 truncate">
                Owner: {owner?.fullName || "N/A"} • {owner?.email || "N/A"} •{" "}
                {owner?.mobile ? `+91 ${owner.mobile}` : "No phone"}
              </p>

              {shop && (
                <p className="text-[11px] text-gray-400 dark:text-zinc-500 truncate">
                  {[
                    [shop.outletName || "Main Branch", shop.city, shop.state]
                      .filter(Boolean)
                      .join(" • "),
                    shopStatusMeta.timingLabel,
                  ]
                    .filter(Boolean)
                    .join(" • ")}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {ownerShops.length > 1 && activeTab !== "shops" && (
              <button
                type="button"
                onClick={() => onSelectTab("shops")}
                className="px-3.5 py-2 rounded-xl bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-zinc-200 hover:bg-gray-200 dark:hover:bg-zinc-700 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
              >
                <FiLayers size={13} />
                <span>{ownerShops.length} Owner Outlets</span>
              </button>
            )}
            <button
              type="button"
              onClick={onBack}
              className="px-3.5 py-2 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-[#E23744]/50 hover:text-[#E23744] text-gray-700 dark:text-zinc-200 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              <FiArrowLeft size={14} />
              <span>{backLabel}</span>
            </button>
          </div>
        </div>

        <div className="lg:hidden px-5 py-2.5 border-t border-gray-100 dark:border-zinc-800 flex overflow-x-auto gap-1.5 bg-gray-50/50 dark:bg-zinc-950/30">
          {SHOP_INSPECT_NAV_SECTIONS.flatMap((section) => section.items).map(
            (tab) => {
              const count = tab.countKey
                ? inspectCounts[tab.countKey]
                : undefined;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectTab(tab.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition cursor-pointer ${isActive
                    ? "bg-[#E23744] text-white shadow-xs"
                    : "bg-white dark:bg-zinc-800 text-gray-600 dark:text-zinc-300 border border-gray-200/70 dark:border-zinc-700"
                    }`}
                >
                  {tab.shortLabel}
                  {count !== undefined ? ` (${count})` : ""}
                </button>
              );
            }
          )}
        </div>

        {shop && (
          <div className="px-5 sm:px-6 py-3.5 border-t border-gray-100 dark:border-zinc-800 bg-gray-50/70 dark:bg-zinc-950/50 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
            <div className="flex-1 flex items-center gap-2">
              <FiFileText className="text-gray-400 shrink-0" />
              <input
                type="text"
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                placeholder="Optional verification / rejection note to restaurant owner..."
                className="w-full h-10 px-3 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-gray-800 dark:text-zinc-100 outline-none focus:border-[#E23744]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onToggleShopCod && (
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => onToggleShopCod(shop)}
                  className={`px-4 h-10 rounded-xl text-xs font-extrabold cursor-pointer transition border ${shop.isCodEnabled !== false
                      ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100"
                      : "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60 hover:bg-amber-100"
                    }`}
                >
                  {shop.isCodEnabled !== false ? "COD: ON" : "COD: OFF"}
                </button>
              )}
              {onToggleShopGold && (
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() => onToggleShopGold(shop)}
                    className={`px-4 h-10 rounded-xl text-xs font-extrabold cursor-pointer transition border ${shop.isGoldPartner !== false
                        ? "bg-amber-100 dark:bg-zinc-950 text-amber-900 dark:text-amber-300 border-amber-300 dark:border-amber-400/60 hover:brightness-95 dark:hover:brightness-110"
                        : "bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-300 border-gray-200 dark:border-zinc-700"
                      }`}
                  >
                    {shop.isGoldPartner !== false
                      ? `👑 Gold: ON (${shop.goldExtraDiscountPercent ?? 10}%)`
                      : "Gold: OFF"}
                  </button>
                  {onUpdateShopGoldSettings && (
                    <button
                      type="button"
                      onClick={openGoldEditorWithShop}
                      title="Configure Gold discounts & limits"
                      className="h-10 px-2.5 rounded-xl border border-amber-300/70 dark:border-amber-500/40 bg-amber-50 dark:bg-zinc-900 text-amber-800 dark:text-amber-300 hover:bg-amber-100 cursor-pointer transition"
                    >
                      <FiSliders size={14} />
                    </button>
                  )}
                </div>
              )}
              {!isVerified && (
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => onVerifyAction(shop._id, "verify", adminNote)}
                  className="px-4 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition"
                >
                  <FiCheckCircle size={14} />
                  <span>Verify & Make Live</span>
                </button>
              )}

              {isVerified && (
                <>
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() => onToggleShopStatus?.(shop)}
                    className={`px-4 h-10 rounded-xl text-xs font-extrabold cursor-pointer transition border ${shop.isOpen
                      ? "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60 hover:bg-amber-100"
                      : "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100"
                      }`}
                  >
                    {shop.isOpen ? "Force Close" : "Mark Open"}
                  </button>

                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() => onVerifyAction(shop._id, "suspend", adminNote)}
                    className="px-4 h-10 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition"
                  >
                    <FiAlertTriangle size={14} />
                    <span>Unverify / Pause</span>
                  </button>
                </>
              )}

              {shop.onboardingStatus !== "rejected" && (
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => onVerifyAction(shop._id, "reject", adminNote)}
                  className="px-4 h-10 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition"
                >
                  <FiXCircle size={14} />
                  <span>Reject</span>
                </button>
              )}
            </div>
          </div>
        )}

        {shop && showGoldEditor && onUpdateShopGoldSettings && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSavingGoldSettings(true);
              const ok = await onUpdateShopGoldSettings(shop, {
                isGoldPartner: Boolean(goldForm.isGoldPartner),
                goldExtraDiscountPercent: Math.max(
                  0,
                  Math.min(30, Number(goldForm.goldExtraDiscountPercent) || 0)
                ),
                goldExtraDiscountMaxCap: Math.max(
                  0,
                  Number(goldForm.goldExtraDiscountMaxCap) || 0
                ),
                goldMinOrderValue: Math.max(
                  0,
                  Number(goldForm.goldMinOrderValue) || 0
                ),
                goldDineOutDiscountPercent: Math.max(
                  0,
                  Math.min(60, Number(goldForm.goldDineOutDiscountPercent) || 0)
                ),
              });
              setSavingGoldSettings(false);
              if (ok) setShowGoldEditor(false);
            }}
            className="px-5 sm:px-6 py-4 border-t border-amber-200/70 dark:border-amber-500/20 bg-amber-50/60 dark:bg-zinc-950/70 flex flex-wrap items-end gap-3 text-xs"
          >
            <div className="flex items-center gap-2 mr-2 self-center">
              <FaCrown className="text-amber-500" />
              <span className="font-black text-amber-900 dark:text-amber-300">
                Shop Gold Rules:
              </span>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-gray-500 dark:text-zinc-400">
                Extra Off (%)
              </label>
              <input
                type="number"
                min="0"
                max="30"
                value={goldForm.goldExtraDiscountPercent}
                onChange={(e) =>
                  setGoldForm((p) => ({ ...p, goldExtraDiscountPercent: e.target.value }))
                }
                className="w-20 mt-0.5 px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 font-bold text-gray-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-gray-500 dark:text-zinc-400">
                Max Cap (₹)
              </label>
              <input
                type="number"
                min="0"
                value={goldForm.goldExtraDiscountMaxCap}
                onChange={(e) =>
                  setGoldForm((p) => ({ ...p, goldExtraDiscountMaxCap: e.target.value }))
                }
                className="w-24 mt-0.5 px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 font-bold text-gray-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-gray-500 dark:text-zinc-400">
                Min Order (₹)
              </label>
              <input
                type="number"
                min="0"
                value={goldForm.goldMinOrderValue}
                onChange={(e) =>
                  setGoldForm((p) => ({ ...p, goldMinOrderValue: e.target.value }))
                }
                className="w-24 mt-0.5 px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 font-bold text-gray-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-gray-500 dark:text-zinc-400">
                Dine-Out (%)
              </label>
              <input
                type="number"
                min="0"
                max="60"
                value={goldForm.goldDineOutDiscountPercent}
                onChange={(e) =>
                  setGoldForm((p) => ({ ...p, goldDineOutDiscountPercent: e.target.value }))
                }
                className="w-20 mt-0.5 px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 font-bold text-gray-900 dark:text-white"
              />
            </div>
            <button
              type="submit"
              disabled={savingGoldSettings}
              className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-zinc-950 font-black cursor-pointer disabled:opacity-60"
            >
              {savingGoldSettings ? "Saving..." : "Save Gold"}
            </button>
          </form>
        )}
      </div>

      <AnimatePresence mode="wait">
        {activeTab === "overview" && shop && (
          <motion.div
            key="inspect-overview"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="space-y-5"
          >
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm">
                <p className="text-[10px] font-bold uppercase text-gray-400">
                  Total Orders
                </p>
                <p className="text-2xl font-black text-gray-900 dark:text-white mt-1.5 tabular-nums">
                  {orderStats.totalOrders}
                </p>
                <p className="text-[11px] text-gray-500 dark:text-zinc-400 mt-1">
                  {orderStats.deliveredOrders} delivered •{" "}
                  {orderStats.activeOrders} active
                </p>
              </div>
              <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm">
                <p className="text-[10px] font-bold uppercase text-gray-400">
                  Gross Revenue
                </p>
                <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1.5 tabular-nums">
                  ₹{orderStats.grossRevenue.toLocaleString()}
                </p>
                <p className="text-[11px] text-gray-500 dark:text-zinc-400 mt-1">
                  Net payout: ₹{orderStats.netPayout.toLocaleString()}
                </p>
              </div>
              <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm">
                <p className="text-[10px] font-bold uppercase text-gray-400">
                  Menu Dishes
                </p>
                <p className="text-2xl font-black text-gray-900 dark:text-white mt-1.5 tabular-nums">
                  {items.length}
                </p>
                <p className="text-[11px] text-gray-500 dark:text-zinc-400 mt-1">
                  {inStockCount} in stock
                </p>
              </div>
              <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm">
                <p className="text-[10px] font-bold uppercase text-gray-400">
                  Owner Outlets
                </p>
                <p className="text-2xl font-black text-gray-900 dark:text-white mt-1.5 tabular-nums">
                  {ownerShops.length}
                </p>
                <p className="text-[11px] text-gray-500 dark:text-zinc-400 mt-1">
                  Service: {shop.serviceType || "both"}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm space-y-3 text-xs">
                <h4 className="font-extrabold text-sm text-gray-900 dark:text-white flex items-center gap-2">
                  <MdStorefront className="text-[#E23744]" />
                  Restaurant & Operational Details
                </h4>
                <p className="flex items-start gap-2 text-gray-600 dark:text-zinc-300">
                  <FiMapPin className="text-[#E23744] shrink-0 mt-0.5" />
                  <span>
                    {[shop.address, shop.city, shop.state, shop.pincode]
                      .filter(Boolean)
                      .join(", ")}
                  </span>
                </p>
                <p className="flex items-center gap-2 text-gray-600 dark:text-zinc-300 tabular-nums">
                  <FiClock className="text-[#E23744] shrink-0" />
                  <span>
                    {shop.openTime || "09:00"} – {shop.closeTime || "22:00"} (
                    {shop.openDays?.length
                      ? shop.openDays.join(", ")
                      : "All days"}
                    )
                  </span>
                </p>
                <p className="text-gray-600 dark:text-zinc-300">
                  <strong>Cuisines:</strong>{" "}
                  {shop.cuisines?.length
                    ? shop.cuisines.join(", ")
                    : shop.categories?.join(", ") || "Not specified"}
                </p>
                <p className="text-gray-600 dark:text-zinc-300">
                  <strong>Branch:</strong> {shop.outletName || "Main Branch"} •{" "}
                  <strong>Prep Time:</strong> {shop.deliveryTime || 30} mins •{" "}
                  <strong>COD:</strong>{" "}
                  <span
                    className={
                      platformCodEnabled && shop.isCodEnabled !== false
                        ? "text-emerald-600 dark:text-emerald-400 font-bold"
                        : "text-amber-600 dark:text-amber-400 font-bold"
                    }
                  >
                    {!platformCodEnabled
                      ? "Paused Globally by Admin"
                      : shop.isCodEnabled !== false
                        ? "Enabled"
                        : "Turned Off"}
                  </span>
                </p>
                {shop.description && (
                  <p className="text-gray-500 dark:text-zinc-400 leading-relaxed">
                    {shop.description}
                  </p>
                )}
              </div>

              <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm space-y-3 text-xs">
                <h4 className="font-extrabold text-sm text-gray-900 dark:text-white flex items-center gap-2">
                  <FiUser className="text-[#E23744]" />
                  Owner & Contact Information
                </h4>
                <p className="text-gray-700 dark:text-zinc-200 font-semibold">
                  Account Name: {owner?.fullName || "N/A"} (
                  {owner?.authType || "local"})
                </p>
                <p className="flex items-center gap-2 text-gray-600 dark:text-zinc-300">
                  <FiPhone className="text-[#E23744]" />
                  <span>
                    Outlet Phone:{" "}
                    {shop.ownerContact?.phone || owner?.mobile || "N/A"}
                  </span>
                </p>
                <p className="flex items-center gap-2 text-gray-600 dark:text-zinc-300 flex-wrap">
                  <FiMail className="text-[#E23744]" />
                  <span>
                    Contact Email:{" "}
                    {shop.ownerContact?.email || owner?.email || "N/A"}
                  </span>
                  {shop.ownerContact?.emailVerified !== false && (
                    <span className="px-1.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 text-[10px] font-bold">
                      OTP Verified
                    </span>
                  )}
                </p>
                {Array.isArray(shop.ownerContact?.extraEmails) &&
                  shop.ownerContact.extraEmails.length > 0 && (
                    <p className="text-gray-600 dark:text-zinc-300">
                      <strong>Extra Verified Emails:</strong>{" "}
                      {shop.ownerContact.extraEmails
                        .map((e) => e.email)
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                  )}
                <p className="text-gray-600 dark:text-zinc-300">
                  <strong>Primary Contact:</strong>{" "}
                  {shop.ownerContact?.name || owner?.fullName || "N/A"}
                </p>
                <p className="text-gray-600 dark:text-zinc-300">
                  <strong>Contract:</strong>{" "}
                  {shop.contractAccepted
                    ? `Accepted by ${shop.contractSignedBy || owner?.fullName || "Owner"
                    }`
                    : "Pending acceptance"}
                </p>
                {shop.verificationNote && (
                  <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-amber-800 dark:text-amber-300">
                    <strong>Admin Note:</strong> {shop.verificationNote}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === "menu" && (
          <motion.div
            key="inspect-menu"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="space-y-4"
          >
            <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
              <div className="relative w-full md:w-80">
                <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search dishes, category, veg/non-veg..."
                  value={menuSearch}
                  onChange={(e) => setMenuSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 rounded-xl text-xs sm:text-sm text-gray-800 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: "all", label: `All (${items.length})` },
                  { id: "in_stock", label: `In Stock (${inStockCount})` },
                  {
                    id: "out_of_stock",
                    label: `Out of Stock (${items.length - inStockCount})`,
                  },
                ].map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setMenuStockFilter(pill.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition ${menuStockFilter === pill.id
                      ? "bg-[#E23744] text-white shadow-xs"
                      : "bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-300 hover:bg-gray-200 dark:hover:bg-zinc-700"
                      }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredMenuItems.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredMenuItems.map((item) => {
                  const isAvailable = item.isAvailable !== false;
                  return (
                    <div
                      key={item._id}
                      className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-start gap-3">
                        <img
                          src={item.image}
                          alt={item.name}
                          className="w-16 h-16 rounded-xl object-cover bg-gray-100 dark:bg-zinc-800 shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs sm:text-sm font-extrabold text-gray-900 dark:text-white truncate">
                              {item.name}
                            </p>
                            <div className="text-right shrink-0">
                              <span className="text-xs sm:text-sm font-black text-[#E23744] tabular-nums">
                                ₹{item.price}
                              </span>
                              {item.originalPrice > item.price && (
                                <span className="block text-[10px] text-gray-400 line-through tabular-nums">
                                  ₹{item.originalPrice}
                                </span>
                              )}
                            </div>
                          </div>
                          <p className="text-[11px] text-gray-500 dark:text-zinc-400 mt-0.5">
                            {item.category} • {item.type || "Veg"} •{" "}
                            {item.preparationTime || 15}m
                          </p>
                          {item.description && (
                            <p className="text-[11px] text-gray-400 dark:text-zinc-500 mt-1 line-clamp-2">
                              {item.description}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="pt-2.5 border-t border-gray-100 dark:border-zinc-800 flex items-center justify-between gap-2">
                        {onToggleItemAvailability ? (
                          <button
                            type="button"
                            onClick={() => onToggleItemAvailability(item)}
                            className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition cursor-pointer ${isAvailable
                              ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100"
                              : "bg-rose-50 dark:bg-rose-950/40 text-[#E23744] hover:bg-rose-100"
                              }`}
                          >
                            {isAvailable
                              ? "In Stock (Click to 86)"
                              : "Out of Stock (Enable)"}
                          </button>
                        ) : (
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${isAvailable
                              ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600"
                              : "bg-rose-50 dark:bg-rose-950/40 text-rose-600"
                              }`}
                          >
                            {isAvailable ? "In Stock" : "Out of Stock"}
                          </span>
                        )}

                        {onDeleteItem && (
                          <button
                            type="button"
                            onClick={() => onDeleteItem(item._id)}
                            className="p-2 rounded-xl bg-gray-100 dark:bg-zinc-800 text-gray-500 dark:text-zinc-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                            title="Delete Dish"
                          >
                            <FiTrash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-16 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 text-center text-xs text-gray-400 flex flex-col items-center gap-2">
                <FaUtensils size={22} />
                <span>
                  {items.length === 0
                    ? "No dishes added to this outlet menu yet."
                    : "No dishes match the selected search or stock filter."}
                </span>
              </div>
            )}
          </motion.div>
        )}

        {activeTab === "kyc" && shop && (
          <motion.div
            key="inspect-kyc"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="space-y-5"
          >
            <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm space-y-4">
              <h4 className="text-sm font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
                <FiCreditCard className="text-[#E23744]" />
                Bank Account Details (Payouts)
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div className="p-3.5 rounded-2xl bg-gray-50 dark:bg-zinc-800/60 border border-gray-100 dark:border-zinc-800">
                  <span className="text-[10px] font-bold uppercase text-gray-400 block">
                    Account Holder Name
                  </span>
                  <span className="font-bold text-gray-900 dark:text-white mt-0.5 block">
                    {shop.bankDetails?.accountHolderName || "Not provided"}
                  </span>
                </div>
                <div className="p-3.5 rounded-2xl bg-gray-50 dark:bg-zinc-800/60 border border-gray-100 dark:border-zinc-800">
                  <span className="text-[10px] font-bold uppercase text-gray-400 block">
                    Bank Name
                  </span>
                  <span className="font-bold text-gray-900 dark:text-white mt-0.5 block">
                    {shop.bankDetails?.bankName || "Not provided"}
                  </span>
                </div>
                <div className="p-3.5 rounded-2xl bg-gray-50 dark:bg-zinc-800/60 border border-gray-100 dark:border-zinc-800">
                  <span className="text-[10px] font-bold uppercase text-gray-400 block">
                    Account Number
                  </span>
                  <span className="font-bold text-gray-900 dark:text-white tabular-nums mt-0.5 block">
                    {shop.bankDetails?.accountNumber || "Not provided"}
                  </span>
                </div>
                <div className="p-3.5 rounded-2xl bg-gray-50 dark:bg-zinc-800/60 border border-gray-100 dark:border-zinc-800">
                  <span className="text-[10px] font-bold uppercase text-gray-400 block">
                    IFSC Code
                  </span>
                  <span className="font-bold text-gray-900 dark:text-white uppercase tabular-nums mt-0.5 block">
                    {shop.bankDetails?.ifscCode || "Not provided"}
                  </span>
                </div>
              </div>
              <DocLinkRow
                label="Cancelled Cheque / Bank Passbook"
                value={
                  shop.bankDetails?.bankName ||
                  shop.bankDetails?.ifscCode ||
                  "Bank Proof"
                }
                url={shop.documents?.bankDoc}
              />
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm space-y-4">
              <h4 className="text-sm font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
                <FiShield className="text-emerald-500" />
                Statutory Licenses & Uploaded Documents
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <DocLinkRow
                  label="FSSAI Food License"
                  value={
                    shop.fssaiNumber
                      ? `${shop.fssaiNumber}${shop.fssaiExpiry ? ` (Exp: ${shop.fssaiExpiry})` : ""
                      }`
                      : "Not provided"
                  }
                  url={shop.documents?.fssaiDoc}
                />
                <DocLinkRow
                  label={`PAN Card (${shop.entityType || "Individual"})`}
                  value={
                    shop.panNumber
                      ? `${shop.panNumber}${shop.panName ? ` • ${shop.panName}` : ""
                      }`
                      : "Not provided"
                  }
                  url={shop.documents?.panDoc}
                />
                <DocLinkRow
                  label="GST Registration"
                  value={
                    shop.isGstRegistered
                      ? shop.gstNumber || "Registered (No number)"
                      : "Not GST Registered"
                  }
                  url={shop.documents?.gstDoc}
                />
                <DocLinkRow
                  label="Printed / Digital Menu Card"
                  value={
                    shop.documents?.menuImage
                      ? "Menu card attached"
                      : "Not uploaded"
                  }
                  url={shop.documents?.menuImage}
                />
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === "orders" && (
          <motion.div
            key="inspect-orders"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="space-y-4"
          >
            <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
              <div className="relative w-full lg:w-80">
                <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search order ID, customer, dish..."
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 rounded-xl text-xs sm:text-sm text-gray-800 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
                />
              </div>

              <div className="flex overflow-x-auto scrollbar-hide gap-1.5">
                {[
                  "all",
                  "pending",
                  "accepted",
                  "preparing",
                  "out for delivery",
                  "delivered",
                  "cancelled",
                ].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setOrderStatusFilter(st)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize whitespace-nowrap cursor-pointer transition ${orderStatusFilter === st
                      ? "bg-[#E23744] text-white shadow-xs"
                      : "bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-300 hover:bg-gray-200 dark:hover:bg-zinc-700"
                      }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {filteredOrders.length > 0 ? (
              <div className="space-y-3">
                {filteredOrders.map((ord) => (
                  <div
                    key={ord._id}
                    className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-black text-gray-900 dark:text-white">
                          #{ord._id?.slice(-6).toUpperCase()}
                        </span>
                        <span className="text-gray-400">
                          {ord.createdAt
                            ? new Date(ord.createdAt).toLocaleString()
                            : ""}
                        </span>
                      </div>
                      <p className="font-bold text-gray-700 dark:text-zinc-200">
                        Customer:{" "}
                        {ord.customer?.fullName ||
                          ord.deliveryAddress?.receiverName ||
                          "Guest"}{" "}
                        (
                        {ord.customer?.mobile ||
                          ord.deliveryAddress?.mobileNumber ||
                          "N/A"}
                        )
                      </p>
                      <p className="text-[11px] text-gray-500 dark:text-zinc-400">
                        {ord.items
                          ?.map((it) => `${it.name} × ${it.quantity}`)
                          .join(", ")}
                      </p>
                      {ord.deliveryBoy && (
                        <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 pt-0.5">
                          <MdOutlineDeliveryDining size={14} />
                          <span>
                            Rider: {ord.deliveryBoy.fullName} (
                            {ord.deliveryBoy.mobile || "N/A"})
                          </span>
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-3 justify-between sm:justify-end shrink-0">
                      <div className="text-right">
                        <p className="font-black text-sm text-gray-900 dark:text-white tabular-nums">
                          ₹{ord.subtotal}
                        </p>
                        <p className="text-[10px] uppercase text-gray-400">
                          {ord.paymentMethod || "COD"} •{" "}
                          {ord.paymentStatus || "pending"}
                        </p>
                      </div>
                      {onUpdateOrderStatus && shop ? (
                        <select
                          value={ord.status || "pending"}
                          onChange={(e) =>
                            onUpdateOrderStatus(
                              ord._id,
                              e.target.value,
                              shop._id
                            )
                          }
                          className="px-2.5 py-1.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-xs font-bold capitalize text-gray-800 dark:text-zinc-200 focus:outline-none cursor-pointer"
                        >
                          <option value="pending">Pending</option>
                          <option value="accepted">Accepted</option>
                          <option value="preparing">Preparing</option>
                          <option value="out for delivery">
                            Out for Delivery
                          </option>
                          <option value="delivered">Delivered</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-zinc-200">
                          {ord.status}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-16 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 text-center text-xs text-gray-400 flex flex-col items-center gap-2">
                <FiShoppingBag size={22} />
                <span>
                  {orders.length === 0
                    ? "No orders recorded for this restaurant yet."
                    : "No orders match the current filter."}
                </span>
              </div>
            )}
          </motion.div>
        )}

        {activeTab === "shops" && (
          <motion.div
            key="inspect-shops"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
          >
            {ownerShops.map((owned) => {
              const meta = getVerificationMeta(owned.onboardingStatus);
              const ownedStatusMeta = getAdminShopStatusMeta(owned);
              const isCurrent = owned._id === shop?._id;
              return (
                <div
                  key={owned._id}
                  className={`p-5 rounded-2xl bg-white dark:bg-zinc-900 border space-y-4 shadow-sm flex flex-col justify-between ${isCurrent
                    ? "border-[#E23744] ring-2 ring-[#E23744]/15"
                    : "border-gray-100 dark:border-zinc-800"
                    }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={owned.image}
                        alt={owned.name}
                        className="w-14 h-14 rounded-2xl object-cover shrink-0 bg-gray-100 dark:bg-zinc-800"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-extrabold text-gray-900 dark:text-white truncate">
                          {owned.name}
                        </p>
                        <p className="text-[11px] text-gray-500 dark:text-zinc-400 truncate">
                          {[owned.outletName, owned.city]
                            .filter(Boolean)
                            .join(" • ")}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                          {ownedStatusMeta.isVerified && (
                            <span
                              className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${ownedStatusMeta.pillClass}`}
                            >
                              {ownedStatusMeta.shortLabel}
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-gray-400 dark:text-zinc-500 mt-1 truncate tabular-nums">
                          {ownedStatusMeta.timingLabel}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center text-[11px] bg-gray-50 dark:bg-zinc-800/50 rounded-xl p-2.5 border border-gray-100 dark:border-zinc-800">
                      <div>
                        <span className="text-gray-400 block text-[10px]">
                          Menu
                        </span>
                        <span className="font-black text-gray-900 dark:text-white flex items-center justify-center gap-1">
                          <FiLayers size={10} /> {owned.items?.length || 0}
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-400 block text-[10px]">
                          Orders
                        </span>
                        <span className="font-black text-gray-900 dark:text-white">
                          {owned.orderStats?.totalOrders || 0}
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-400 block text-[10px]">
                          Revenue
                        </span>
                        <span className="font-black text-emerald-600 dark:text-emerald-400">
                          ₹{(owned.orderStats?.grossRevenue || 0).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>

                  {isCurrent ? (
                    <div className="w-full py-2 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 text-[#E23744] dark:text-rose-400 text-xs font-extrabold text-center">
                      Currently Inspecting
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onSelectTab("overview");
                        onSelectShopId(owned._id);
                      }}
                      className="w-full py-2.5 rounded-xl bg-gray-900 dark:bg-zinc-800 text-white text-xs font-bold hover:opacity-90 cursor-pointer transition"
                    >
                      Inspect This Outlet
                    </button>
                  )}
                </div>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default AdminShopInspector;
