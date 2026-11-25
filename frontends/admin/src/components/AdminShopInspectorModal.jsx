import { useState } from "react";
import {
  FiX,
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
} from "react-icons/fi";
import { MdStorefront } from "react-icons/md";
import { FaUtensils } from "react-icons/fa6";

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
  <div className="p-3 rounded-xl bg-gray-50 dark:bg-zinc-800/60 border border-gray-100 dark:border-zinc-800 flex items-center justify-between gap-3">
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
        className="px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 text-[11px] font-bold text-[#E23744] hover:bg-rose-50 dark:hover:bg-zinc-800 flex items-center gap-1 shrink-0"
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

const AdminShopInspectorModal = ({
  isOpen,
  loading,
  details,
  onClose,
  onVerifyAction,
  onSelectShopId,
  actionLoading,
}) => {
  const [activeSubTab, setActiveSubTab] = useState("overview");
  const [adminNote, setAdminNote] = useState("");

  if (!isOpen) return null;

  const shop = details?.shop;
  const owner = details?.owner || shop?.owner;
  const ownerShops = details?.ownerShops || [];
  const orders = details?.orders || [];
  const items = shop?.items || [];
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
  const isVerified = !["draft", "under_review", "rejected"].includes(
    shop?.onboardingStatus
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[92vh] bg-white dark:bg-zinc-900 rounded-3xl shadow-2xl border border-gray-200 dark:border-zinc-800 flex flex-col overflow-hidden"
      >
        <div className="px-5 sm:px-6 py-4 border-b border-gray-100 dark:border-zinc-800 flex items-center justify-between gap-4 bg-gray-50/70 dark:bg-zinc-950/50">
          <div className="flex items-center gap-3 min-w-0">
            {shop?.image ? (
              <img
                src={shop.image}
                alt={shop.name}
                className="w-12 h-12 rounded-2xl object-cover border border-gray-200 dark:border-zinc-700 shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-950/50 text-[#E23744] flex items-center justify-center shrink-0">
                <MdStorefront size={22} />
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-black text-gray-900 dark:text-white truncate">
                  {shop ? shop.name : owner?.fullName || "Owner & Shop Details"}
                </h3>
                {shop && (
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${verificationMeta.badgeClass}`}
                  >
                    {verificationMeta.label}
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-500 dark:text-zinc-400 truncate mt-0.5">
                Owner: {owner?.fullName || "N/A"} • {owner?.email || "N/A"} •{" "}
                {owner?.mobile ? `+91 ${owner.mobile}` : "No phone"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-white dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 text-gray-500 hover:text-gray-800 dark:hover:text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <FiX size={18} />
          </button>
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm font-bold text-gray-400">
            Loading A–Z restaurant, menu, bank & order details...
          </div>
        ) : !shop && ownerShops.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-bold text-gray-800 dark:text-zinc-200">
              This restaurant owner has not registered any shop yet.
            </p>
            <p className="text-xs text-gray-500 dark:text-zinc-400">
              Account: {owner?.fullName} ({owner?.email})
            </p>
          </div>
        ) : (
          <>
            <div className="px-5 sm:px-6 py-2.5 border-b border-gray-100 dark:border-zinc-800 flex overflow-x-auto gap-1.5 bg-white dark:bg-zinc-900 shrink-0">
              {[
                { id: "overview", label: "Overview & Contact" },
                { id: "menu", label: `All Menu (${items.length})` },
                { id: "kyc", label: "Bank & KYC Docs" },
                { id: "orders", label: `Orders (${orderStats.totalOrders})` },
                { id: "shops", label: `Owner Shops (${ownerShops.length})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveSubTab(tab.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition cursor-pointer ${
                    activeSubTab === tab.id
                      ? "bg-[#E23744] text-white shadow-xs"
                      : "bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-300 hover:bg-gray-200 dark:hover:bg-zinc-700"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
              {activeSubTab === "overview" && shop && (
                <div className="space-y-5">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3.5 rounded-2xl bg-gray-50 dark:bg-zinc-800/60 border border-gray-100 dark:border-zinc-800">
                      <p className="text-[10px] font-bold uppercase text-gray-400">
                        Total Orders
                      </p>
                      <p className="text-xl font-black text-gray-900 dark:text-white mt-1 tabular-nums">
                        {orderStats.totalOrders}
                      </p>
                      <p className="text-[11px] text-gray-500 dark:text-zinc-400">
                        {orderStats.deliveredOrders} delivered • {orderStats.activeOrders} active
                      </p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-gray-50 dark:bg-zinc-800/60 border border-gray-100 dark:border-zinc-800">
                      <p className="text-[10px] font-bold uppercase text-gray-400">
                        Gross Revenue
                      </p>
                      <p className="text-xl font-black text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
                        ₹{orderStats.grossRevenue.toLocaleString()}
                      </p>
                      <p className="text-[11px] text-gray-500 dark:text-zinc-400">
                        Net payout: ₹{orderStats.netPayout.toLocaleString()}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-gray-50 dark:bg-zinc-800/60 border border-gray-100 dark:border-zinc-800">
                      <p className="text-[10px] font-bold uppercase text-gray-400">
                        Menu Dishes
                      </p>
                      <p className="text-xl font-black text-gray-900 dark:text-white mt-1 tabular-nums">
                        {items.length}
                      </p>
                      <p className="text-[11px] text-gray-500 dark:text-zinc-400">
                        {items.filter((i) => i.isAvailable !== false).length} in stock
                      </p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-gray-50 dark:bg-zinc-800/60 border border-gray-100 dark:border-zinc-800">
                      <p className="text-[10px] font-bold uppercase text-gray-400">
                        Owner Outlets
                      </p>
                      <p className="text-xl font-black text-gray-900 dark:text-white mt-1 tabular-nums">
                        {ownerShops.length}
                      </p>
                      <p className="text-[11px] text-gray-500 dark:text-zinc-400">
                        Service: {shop.serviceType || "both"}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-2xl border border-gray-200/80 dark:border-zinc-800 space-y-2.5 text-xs">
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
                          {shop.openDays?.length ? shop.openDays.join(", ") : "All days"})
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
                        <strong>Prep Time:</strong> {shop.deliveryTime || 30} mins
                      </p>
                      {shop.description && (
                        <p className="text-gray-500 dark:text-zinc-400">
                          {shop.description}
                        </p>
                      )}
                    </div>

                    <div className="p-4 rounded-2xl border border-gray-200/80 dark:border-zinc-800 space-y-2.5 text-xs">
                      <h4 className="font-extrabold text-sm text-gray-900 dark:text-white flex items-center gap-2">
                        <FiUser className="text-[#E23744]" />
                        Owner & Contact Information
                      </h4>
                      <p className="text-gray-700 dark:text-zinc-200 font-semibold">
                        Account Name: {owner?.fullName || "N/A"} ({owner?.authType || "local"})
                      </p>
                      <p className="flex items-center gap-2 text-gray-600 dark:text-zinc-300">
                        <FiPhone className="text-[#E23744]" />
                        <span>
                          Outlet Phone: {shop.ownerContact?.phone || owner?.mobile || "N/A"}
                        </span>
                      </p>
                      <p className="flex items-center gap-2 text-gray-600 dark:text-zinc-300 flex-wrap">
                        <FiMail className="text-[#E23744]" />
                        <span>
                          Contact Email: {shop.ownerContact?.email || owner?.email || "N/A"}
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
                          ? `Accepted by ${shop.contractSignedBy || owner?.fullName || "Owner"}`
                          : "Pending acceptance"}
                      </p>
                      {shop.verificationNote && (
                        <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-amber-800 dark:text-amber-300">
                          <strong>Admin Note:</strong> {shop.verificationNote}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {activeSubTab === "menu" && (
                <div className="space-y-3">
                  {items.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {items.map((item) => (
                        <div
                          key={item._id}
                          className="p-3 rounded-2xl border border-gray-200/80 dark:border-zinc-800 flex items-center gap-3 bg-gray-50/50 dark:bg-zinc-800/30"
                        >
                          <img
                            src={item.image}
                            alt={item.name}
                            className="w-14 h-14 rounded-xl object-cover bg-gray-100 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs font-extrabold text-gray-900 dark:text-white truncate">
                                {item.name}
                              </p>
                              <span className="text-xs font-black text-gray-900 dark:text-white tabular-nums shrink-0">
                                ₹{item.price}
                              </span>
                            </div>
                            <p className="text-[11px] text-gray-500 dark:text-zinc-400">
                              {item.category} • {item.type || "Veg"} •{" "}
                              {item.preparationTime || 15}m
                            </p>
                            <span
                              className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                item.isAvailable !== false
                                  ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600"
                                  : "bg-rose-50 dark:bg-rose-950/40 text-rose-600"
                              }`}
                            >
                              {item.isAvailable !== false ? "In Stock" : "Sold Out"}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="py-12 text-center text-xs text-gray-400 flex flex-col items-center gap-2">
                      <FaUtensils size={20} />
                      <span>No dishes added to this outlet menu yet.</span>
                    </div>
                  )}
                </div>
              )}

              {activeSubTab === "kyc" && shop && (
                <div className="space-y-5">
                  <div className="p-4 rounded-2xl border border-gray-200/80 dark:border-zinc-800 space-y-3">
                    <h4 className="text-sm font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
                      <FiCreditCard className="text-[#E23744]" />
                      Bank Account Details (Payouts)
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="p-3 rounded-xl bg-gray-50 dark:bg-zinc-800/60">
                        <span className="text-[10px] font-bold uppercase text-gray-400 block">
                          Account Holder Name
                        </span>
                        <span className="font-bold text-gray-900 dark:text-white">
                          {shop.bankDetails?.accountHolderName || "Not provided"}
                        </span>
                      </div>
                      <div className="p-3 rounded-xl bg-gray-50 dark:bg-zinc-800/60">
                        <span className="text-[10px] font-bold uppercase text-gray-400 block">
                          Bank Name
                        </span>
                        <span className="font-bold text-gray-900 dark:text-white">
                          {shop.bankDetails?.bankName || "Not provided"}
                        </span>
                      </div>
                      <div className="p-3 rounded-xl bg-gray-50 dark:bg-zinc-800/60">
                        <span className="text-[10px] font-bold uppercase text-gray-400 block">
                          Account Number
                        </span>
                        <span className="font-bold text-gray-900 dark:text-white tabular-nums">
                          {shop.bankDetails?.accountNumber || "Not provided"}
                        </span>
                      </div>
                      <div className="p-3 rounded-xl bg-gray-50 dark:bg-zinc-800/60">
                        <span className="text-[10px] font-bold uppercase text-gray-400 block">
                          IFSC Code
                        </span>
                        <span className="font-bold text-gray-900 dark:text-white uppercase tabular-nums">
                          {shop.bankDetails?.ifscCode || "Not provided"}
                        </span>
                      </div>
                    </div>
                    <DocLinkRow
                      label="Cancelled Cheque / Bank Passbook"
                      value={shop.bankDetails?.bankName || shop.bankDetails?.ifscCode || "Bank Proof"}
                      url={shop.documents?.bankDoc}
                    />
                  </div>

                  <div className="p-4 rounded-2xl border border-gray-200/80 dark:border-zinc-800 space-y-3">
                    <h4 className="text-sm font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
                      <FiShield className="text-emerald-500" />
                      Statutory Licenses & Uploaded Documents
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <DocLinkRow
                        label="FSSAI Food License"
                        value={
                          shop.fssaiNumber
                            ? `${shop.fssaiNumber}${shop.fssaiExpiry ? ` (Exp: ${shop.fssaiExpiry})` : ""}`
                            : "Not provided"
                        }
                        url={shop.documents?.fssaiDoc}
                      />
                      <DocLinkRow
                        label={`PAN Card (${shop.entityType || "Individual"})`}
                        value={
                          shop.panNumber
                            ? `${shop.panNumber}${shop.panName ? ` • ${shop.panName}` : ""}`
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
                        value={shop.documents?.menuImage ? "Menu card attached" : "Not uploaded"}
                        url={shop.documents?.menuImage}
                      />
                    </div>
                  </div>
                </div>
              )}

              {activeSubTab === "orders" && (
                <div className="space-y-3">
                  {orders.length > 0 ? (
                    orders.map((ord) => (
                      <div
                        key={ord._id}
                        className="p-3.5 rounded-2xl border border-gray-200/80 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-black text-gray-900 dark:text-white">
                              #{ord._id?.slice(-6).toUpperCase()}
                            </span>
                            <span className="text-gray-400">
                              {ord.createdAt ? new Date(ord.createdAt).toLocaleString() : ""}
                            </span>
                          </div>
                          <p className="font-bold text-gray-700 dark:text-zinc-200">
                            Customer: {ord.customer?.fullName || ord.deliveryAddress?.receiverName || "Guest"}{" "}
                            ({ord.customer?.mobile || ord.deliveryAddress?.mobileNumber || "N/A"})
                          </p>
                          <p className="text-[11px] text-gray-500 dark:text-zinc-400">
                            {ord.items.map((it) => `${it.name} × ${it.quantity}`).join(", ")}
                          </p>
                        </div>

                        <div className="flex items-center gap-3 justify-between sm:justify-end shrink-0">
                          <div className="text-right">
                            <p className="font-black text-gray-900 dark:text-white tabular-nums">
                              ₹{ord.subtotal}
                            </p>
                            <p className="text-[10px] uppercase text-gray-400">
                              {ord.paymentMethod || "COD"} • {ord.paymentStatus || "pending"}
                            </p>
                          </div>
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-zinc-200">
                            {ord.status}
                          </span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="py-12 text-center text-xs text-gray-400 flex flex-col items-center gap-2">
                      <FiShoppingBag size={20} />
                      <span>No orders recorded for this restaurant yet.</span>
                    </div>
                  )}
                </div>
              )}

              {activeSubTab === "shops" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {ownerShops.map((owned) => {
                    const meta = getVerificationMeta(owned.onboardingStatus);
                    const isCurrent = owned._id === shop?._id;
                    return (
                      <div
                        key={owned._id}
                        className={`p-4 rounded-2xl border space-y-3 ${
                          isCurrent
                            ? "border-[#E23744] bg-rose-50/40 dark:bg-rose-950/15"
                            : "border-gray-200/80 dark:border-zinc-800"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <img
                            src={owned.image}
                            alt={owned.name}
                            className="w-12 h-12 rounded-xl object-cover shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-extrabold text-gray-900 dark:text-white truncate">
                              {owned.name}
                            </p>
                            <p className="text-[11px] text-gray-500 dark:text-zinc-400 truncate">
                              {[owned.outletName, owned.city].filter(Boolean).join(" • ")}
                            </p>
                            <span
                              className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${meta.badgeClass}`}
                            >
                              {meta.label}
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 text-center text-[11px] bg-white dark:bg-zinc-900/70 rounded-xl p-2 border border-gray-100 dark:border-zinc-800">
                          <div>
                            <span className="text-gray-400 block text-[10px]">Menu</span>
                            <span className="font-black text-gray-900 dark:text-white flex items-center justify-center gap-1">
                              <FiLayers size={10} /> {owned.items?.length || 0}
                            </span>
                          </div>
                          <div>
                            <span className="text-gray-400 block text-[10px]">Orders</span>
                            <span className="font-black text-gray-900 dark:text-white">
                              {owned.orderStats?.totalOrders || 0}
                            </span>
                          </div>
                          <div>
                            <span className="text-gray-400 block text-[10px]">Revenue</span>
                            <span className="font-black text-emerald-600 dark:text-emerald-400">
                              ₹{(owned.orderStats?.grossRevenue || 0).toLocaleString()}
                            </span>
                          </div>
                        </div>

                        {!isCurrent && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveSubTab("overview");
                              onSelectShopId(owned._id);
                            }}
                            className="w-full py-2 rounded-xl bg-gray-900 dark:bg-zinc-800 text-white text-xs font-bold hover:opacity-90 cursor-pointer"
                          >
                            Inspect This Outlet
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {shop && (
              <div className="px-5 sm:px-6 py-4 border-t border-gray-100 dark:border-zinc-800 bg-gray-50/80 dark:bg-zinc-950/60 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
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
                  {!isVerified && (
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => onVerifyAction(shop._id, "verify", adminNote)}
                      className="px-4 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <FiCheckCircle size={14} />
                      <span>Verify & Make Live</span>
                    </button>
                  )}

                  {isVerified && (
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => onVerifyAction(shop._id, "suspend", adminNote)}
                      className="px-4 h-10 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <FiAlertTriangle size={14} />
                      <span>Unverify / Pause</span>
                    </button>
                  )}

                  {shop.onboardingStatus !== "rejected" && (
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => onVerifyAction(shop._id, "reject", adminNote)}
                      className="px-4 h-10 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <FiXCircle size={14} />
                      <span>Reject</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default AdminShopInspectorModal;
