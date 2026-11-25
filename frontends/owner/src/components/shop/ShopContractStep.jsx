import {
  FiCheckCircle,
  FiEdit2,
  FiFileText,
  FiShield,
  FiArrowLeft,
  FiCheck,
} from "react-icons/fi";
import { GrUpdate } from "react-icons/gr";
import { SERVICE_TYPES } from "./vingoOnboardingConstants";

const maskAccount = (acc = "") => {
  if (!acc) return "Not provided";
  if (acc.length <= 4) return acc;
  return `${"•".repeat(acc.length - 4)}${acc.slice(-4)}`;
};

const ShopContractStep = ({
  isNewMode,
  isLoading,
  name,
  outletName,
  address,
  citys,
  state,
  pincode,
  ownerContact,
  serviceType,
  cuisines,
  openTime,
  closeTime,
  openDays,
  starterItems,
  frontendImage,
  fssaiNumber,
  panNumber,
  isGstRegistered,
  gstNumber,
  bankDetails,
  contractAccepted,
  setContractAccepted,
  contractSignedBy,
  setContractSignedBy,
  onJumpToStep,
  onBack,
}) => {
  const serviceLabel =
    SERVICE_TYPES.find((s) => s.id === serviceType)?.title || "Delivery & Dining";

  return (
    <div className="space-y-6">
      <div>
        <span className="text-[11px] font-black uppercase tracking-widest text-[#E23744]">
          Step 4 of 4
        </span>
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight mt-0.5">
          Partner Contract & Final Review
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mt-1">
          Verify your restaurant profile, compliance details, and accept the digital partnership contract to go live.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 border border-slate-200/80 dark:border-zinc-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
              1. Restaurant Info
            </span>
            <button
              type="button"
              onClick={() => onJumpToStep(1)}
              className="text-[11px] font-bold text-[#E23744] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <FiEdit2 size={11} /> Edit
            </button>
          </div>
          <p className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
            {name || "—"}
          </p>
          {outletName && (
            <p className="text-xs font-semibold text-slate-600 dark:text-zinc-300 truncate">
              Branch: {outletName}
            </p>
          )}
          <p className="text-[11px] text-slate-500 dark:text-zinc-400 line-clamp-2">
            {[address, citys, state, pincode].filter(Boolean).join(", ") || "—"}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-zinc-400">
            {ownerContact.name || "Owner"} · {ownerContact.phone || "—"}
          </p>
          <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold truncate">
            {ownerContact.email || "—"}
            {ownerContact.extraEmails?.length
              ? ` (+${ownerContact.extraEmails.length} extra)`
              : ""}
          </p>
        </div>

        <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 border border-slate-200/80 dark:border-zinc-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
              2. Menu & Ops
            </span>
            <button
              type="button"
              onClick={() => onJumpToStep(2)}
              className="text-[11px] font-bold text-[#E23744] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <FiEdit2 size={11} /> Edit
            </button>
          </div>
          <p className="text-xs font-extrabold text-slate-900 dark:text-white">
            {serviceLabel}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-zinc-400 line-clamp-2">
            {cuisines.length > 0 ? cuisines.join(", ") : "No cuisines selected"}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-zinc-400 tabular-nums">
            {openTime} – {closeTime} ({openDays.length} days/wk)
          </p>
          <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
            {frontendImage ? "✓ Storefront banner attached" : "Missing banner photo"}
            {starterItems.length > 0 ? ` · ${starterItems.length} starter dishes` : ""}
          </p>
        </div>

        <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 border border-slate-200/80 dark:border-zinc-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
              3. Documents & KYC
            </span>
            <button
              type="button"
              onClick={() => onJumpToStep(3)}
              className="text-[11px] font-bold text-[#E23744] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <FiEdit2 size={11} /> Edit
            </button>
          </div>
          <p className="text-[11px] text-slate-700 dark:text-zinc-200 font-semibold tabular-nums">
            FSSAI: {fssaiNumber || "—"}
          </p>
          <p className="text-[11px] text-slate-700 dark:text-zinc-200 font-semibold tabular-nums">
            PAN: {panNumber || "—"}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-zinc-400 tabular-nums">
            GST: {isGstRegistered ? gstNumber || "Pending" : "Not Registered"}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-zinc-400 tabular-nums">
            Bank: {maskAccount(bankDetails.accountNumber)} ({bankDetails.ifscCode || "—"})
          </p>
        </div>
      </div>

      <div className="bg-white dark:bg-zinc-900 rounded-2xl p-5 border border-slate-200/80 dark:border-zinc-800 space-y-4">
        <div className="flex items-center gap-2">
          <FiFileText className="text-[#E23744]" size={18} />
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
            Vingo Partner Terms & Payout Agreement
          </h3>
        </div>

        <div className="bg-slate-50 dark:bg-zinc-800/60 rounded-xl p-4 border border-slate-200/70 dark:border-zinc-700/70 text-xs text-slate-600 dark:text-zinc-300 space-y-2 leading-relaxed">
          <p className="flex items-start gap-2">
            <FiCheckCircle className="text-emerald-500 shrink-0 mt-0.5" />
            <span>
              <strong>Weekly Bank Payouts:</strong> Net order earnings (after applicable platform commission & taxes) settle automatically to your verified bank account ({maskAccount(bankDetails.accountNumber)}).
            </span>
          </p>
          <p className="flex items-start gap-2">
            <FiCheckCircle className="text-emerald-500 shrink-0 mt-0.5" />
            <span>
              <strong>Food Safety & Licensing:</strong> Restaurant maintains an active 14-digit FSSAI license and ensures hygienic food preparation and accurate menu pricing.
            </span>
          </p>
          <p className="flex items-start gap-2">
            <FiCheckCircle className="text-emerald-500 shrink-0 mt-0.5" />
            <span>
              <strong>Instant Partner Control:</strong> Manage live KDS orders, rush mode, menu stock, and online/offline availability directly from the Partner Studio.
            </span>
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 block">
              Authorized Signatory Name *
            </label>
            <input
              type="text"
              placeholder="Full name of authorized owner"
              value={contractSignedBy}
              onChange={(e) => setContractSignedBy(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-sm font-semibold text-slate-800 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-800 focus:border-[#E23744] outline-none"
            />
          </div>

          <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-400 font-bold bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/40 rounded-xl px-3.5 h-11">
            <FiShield size={15} className="shrink-0" />
            <span>Ready for digital onboarding & activation</span>
          </div>
        </div>

        <label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-rose-50/40 dark:bg-rose-950/15 cursor-pointer">
          <button
            type="button"
            role="checkbox"
            aria-checked={contractAccepted}
            onClick={() => setContractAccepted(!contractAccepted)}
            className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5 transition cursor-pointer ${
              contractAccepted
                ? "bg-[#E23744] border-[#E23744] text-white"
                : "bg-white dark:bg-zinc-800 border-slate-300 dark:border-zinc-600"
            }`}
          >
            {contractAccepted && <FiCheck size={13} />}
          </button>
          <span
            onClick={() => setContractAccepted(!contractAccepted)}
            className="text-xs font-semibold text-slate-700 dark:text-zinc-200 leading-relaxed"
          >
            I confirm that all restaurant information, FSSAI license, PAN, GST, and bank details submitted are true and I accept the Vingo Restaurant Partner Contract.
          </span>
        </label>
      </div>

      <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="w-full sm:w-auto px-5 h-11 rounded-2xl border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
        >
          <FiArrowLeft size={15} />
          <span>Back to Documents</span>
        </button>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full sm:w-auto px-8 h-12 rounded-2xl bg-gradient-to-r from-[#E23744] to-[#ff4d2d] hover:opacity-95 text-white font-extrabold text-sm tracking-wide flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed shadow-lg shadow-rose-500/25 transition"
        >
          <GrUpdate className={isLoading ? "animate-spin" : ""} size={15} />
          <span>
            {isLoading
              ? isNewMode
                ? "Submitting Partner Application..."
                : "Saving Outlet Changes..."
              : isNewMode
                ? "Send Contract & Register Restaurant"
                : "Save Outlet Changes"}
          </span>
        </button>
      </div>
    </div>
  );
};

export default ShopContractStep;
