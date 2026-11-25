import {
  FiShield,
  FiFileText,
  FiUploadCloud,
  FiCheckCircle,
  FiCreditCard,
  FiArrowLeft,
  FiArrowRight,
  FiExternalLink,
} from "react-icons/fi";
import {
  ENTITY_TYPES,
  isValidFssai,
  isValidPan,
  isValidGst,
  isValidIfsc,
} from "./vingoOnboardingConstants";

const DocUploadCard = ({
  label,
  hint,
  file,
  existingUrl,
  onSelectFile,
}) => {
  const fileName = file?.name || "";
  const hasDocument = Boolean(fileName || existingUrl);

  return (
    <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-dashed border-slate-300 dark:border-zinc-700 hover:border-[#E23744] bg-slate-50/70 dark:bg-zinc-800/40 cursor-pointer transition">
      <div className="flex items-center gap-3 min-w-0">
        <div
          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
            hasDocument
              ? "bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400"
              : "bg-white dark:bg-zinc-800 text-slate-500 dark:text-zinc-400 border border-slate-200 dark:border-zinc-700"
          }`}
        >
          {hasDocument ? <FiCheckCircle size={17} /> : <FiUploadCloud size={17} />}
        </div>
        <div className="min-w-0">
          <p className="text-xs font-bold text-slate-800 dark:text-zinc-100 truncate">
            {fileName ? fileName : existingUrl ? `${label} Uploaded` : label}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
            {hint}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {existingUrl && !fileName && (
          <a
            href={existingUrl}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="text-[11px] font-bold text-[#E23744] hover:underline flex items-center gap-1"
          >
            <span>View</span>
            <FiExternalLink size={11} />
          </a>
        )}
        <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-[11px] font-bold text-slate-700 dark:text-zinc-200">
          {hasDocument ? "Replace" : "Upload"}
        </span>
      </div>

      <input
        type="file"
        accept="image/*,.pdf"
        className="hidden"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          if (picked) onSelectFile(picked);
        }}
      />
    </label>
  );
};

const ShopDocumentsStep = ({
  fssaiNumber,
  setFssaiNumber,
  fssaiExpiry,
  setFssaiExpiry,
  fssaiDoc,
  setFssaiDoc,
  entityType,
  setEntityType,
  panNumber,
  setPanNumber,
  panName,
  setPanName,
  panDoc,
  setPanDoc,
  isGstRegistered,
  setIsGstRegistered,
  gstNumber,
  setGstNumber,
  gstDoc,
  setGstDoc,
  bankDetails,
  setBankDetails,
  bankDoc,
  setBankDoc,
  existingDocs,
  onBack,
  onNext,
}) => {
  const fssaiOk = isValidFssai(fssaiNumber);
  const panOk = isValidPan(panNumber);
  const gstOk = !isGstRegistered || isValidGst(gstNumber);
  const ifscOk = isValidIfsc(bankDetails.ifscCode);

  return (
    <div className="space-y-6">
      <div>
        <span className="text-[11px] font-black uppercase tracking-widest text-[#E23744]">
          Step 3 of 4
        </span>
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight mt-0.5">
          Restaurant Documents & Payout KYC
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mt-1">
          Provide your FSSAI food license, PAN card, GST details (if applicable), and bank account for weekly settlements.
        </p>
      </div>

      <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-zinc-800 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <FiShield className="text-emerald-500" />
            1. FSSAI Food License Details *
          </h3>
          {fssaiNumber && (
            <span
              className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                fssaiOk
                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400"
                  : "bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
              }`}
            >
              {fssaiOk ? "14-digit FSSAI valid" : "Must be 14 digits"}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 block">
              FSSAI Certificate / Registration Number *
            </label>
            <input
              type="text"
              maxLength={14}
              placeholder="e.g. 10019011002345"
              value={fssaiNumber}
              onChange={(e) =>
                setFssaiNumber(e.target.value.replace(/\D/g, "").slice(0, 14))
              }
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-sm font-medium text-slate-800 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-800 focus:border-[#E23744] outline-none tabular-nums"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 block">
              License Valid Till (Optional)
            </label>
            <input
              type="date"
              value={fssaiExpiry}
              onChange={(e) => setFssaiExpiry(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-sm font-medium text-slate-800 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-800 focus:border-[#E23744] outline-none"
            />
          </div>
        </div>

        <DocUploadCard
          label="Upload FSSAI Certificate Copy"
          hint="JPG, PNG, or PDF (Recommended for Vingo verification)"
          file={fssaiDoc}
          existingUrl={existingDocs?.fssaiDoc}
          onSelectFile={setFssaiDoc}
        />
      </div>

      <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-zinc-800 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <FiFileText className="text-[#E23744]" />
            2. PAN Card Details *
          </h3>
          {panNumber && (
            <span
              className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                panOk
                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400"
                  : "bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
              }`}
            >
              {panOk ? "PAN format valid" : "Format: ABCDE1234F"}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 block">
              Business Entity Type
            </label>
            <select
              value={entityType}
              onChange={(e) => setEntityType(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-xs font-bold text-slate-800 dark:text-zinc-100 outline-none focus:border-[#E23744]"
            >
              {ENTITY_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 block">
              PAN Number *
            </label>
            <input
              type="text"
              maxLength={10}
              placeholder="ABCDE1234F"
              value={panNumber}
              onChange={(e) =>
                setPanNumber(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10))
              }
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-sm font-bold uppercase text-slate-800 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-800 focus:border-[#E23744] outline-none tabular-nums"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 block">
              Full Name on PAN *
            </label>
            <input
              type="text"
              placeholder="Legal / Owner name"
              value={panName}
              onChange={(e) => setPanName(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-sm font-medium text-slate-800 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-800 focus:border-[#E23744] outline-none"
            />
          </div>
        </div>

        <DocUploadCard
          label="Upload PAN Card Copy"
          hint="JPG, PNG, or PDF of personal or company PAN"
          file={panDoc}
          existingUrl={existingDocs?.panDoc}
          onSelectFile={setPanDoc}
        />
      </div>

      <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-zinc-800 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              3. GST Registration Details
            </h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Enable if your restaurant is GST-registered
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsGstRegistered(!isGstRegistered)}
            className={`w-12 h-7 flex items-center rounded-full p-1 transition-colors cursor-pointer shrink-0 ${
              isGstRegistered ? "bg-emerald-500" : "bg-slate-300 dark:bg-zinc-700"
            }`}
            aria-label="Toggle GST registration"
          >
            <div
              className={`bg-white w-5 h-5 rounded-full shadow-sm transform transition-transform ${
                isGstRegistered ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        {isGstRegistered && (
          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                15-Character GSTIN *
              </label>
              {gstNumber && (
                <span
                  className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                    gstOk
                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400"
                      : "bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
                  }`}
                >
                  {gstOk ? "Valid GSTIN" : "Check 15-char GSTIN"}
                </span>
              )}
            </div>
            <input
              type="text"
              maxLength={15}
              placeholder="e.g. 19AAAAA0000A1Z5"
              value={gstNumber}
              onChange={(e) =>
                setGstNumber(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 15))
              }
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-sm font-bold uppercase text-slate-800 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-800 focus:border-[#E23744] outline-none tabular-nums"
            />
            <DocUploadCard
              label="Upload GST Registration Certificate"
              hint="JPG, PNG, or PDF"
              file={gstDoc}
              existingUrl={existingDocs?.gstDoc}
              onSelectFile={setGstDoc}
            />
          </div>
        )}
      </div>

      <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-zinc-800 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <FiCreditCard className="text-[#E23744]" />
            4. Bank Account Details (For Payouts) *
          </h3>
          {bankDetails.ifscCode && (
            <span
              className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                ifscOk
                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400"
                  : "bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
              }`}
            >
              {ifscOk ? "IFSC valid" : "Format: HDFC0001234"}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 block">
              Account Holder Name *
            </label>
            <input
              type="text"
              placeholder="As per bank passbook"
              value={bankDetails.accountHolderName}
              onChange={(e) =>
                setBankDetails((p) => ({ ...p, accountHolderName: e.target.value }))
              }
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-sm font-medium text-slate-800 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-800 focus:border-[#E23744] outline-none"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 block">
              Bank Name (Optional)
            </label>
            <input
              type="text"
              placeholder="e.g. HDFC Bank, SBI"
              value={bankDetails.bankName}
              onChange={(e) =>
                setBankDetails((p) => ({ ...p, bankName: e.target.value }))
              }
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-sm font-medium text-slate-800 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-800 focus:border-[#E23744] outline-none"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 block">
              Bank Account Number *
            </label>
            <input
              type="text"
              placeholder="9–18 digit account number"
              value={bankDetails.accountNumber}
              onChange={(e) =>
                setBankDetails((p) => ({
                  ...p,
                  accountNumber: e.target.value.replace(/\D/g, "").slice(0, 18),
                }))
              }
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-sm font-medium text-slate-800 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-800 focus:border-[#E23744] outline-none tabular-nums"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 block">
              IFSC Code *
            </label>
            <input
              type="text"
              maxLength={11}
              placeholder="e.g. HDFC0001234"
              value={bankDetails.ifscCode}
              onChange={(e) =>
                setBankDetails((p) => ({
                  ...p,
                  ifscCode: e.target.value
                    .toUpperCase()
                    .replace(/[^A-Z0-9]/g, "")
                    .slice(0, 11),
                }))
              }
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-sm font-bold uppercase text-slate-800 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-800 focus:border-[#E23744] outline-none tabular-nums"
            />
          </div>
        </div>

        <DocUploadCard
          label="Upload Cancelled Cheque / Passbook Front Page"
          hint="JPG, PNG, or PDF showing Account No. & IFSC"
          file={bankDoc}
          existingUrl={existingDocs?.bankDoc}
          onSelectFile={setBankDoc}
        />
      </div>

      <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="w-full sm:w-auto px-5 h-11 rounded-2xl border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
        >
          <FiArrowLeft size={15} />
          <span>Back to Menu & Operations</span>
        </button>

        <button
          type="button"
          onClick={onNext}
          className="w-full sm:w-auto px-7 h-12 rounded-2xl bg-[#E23744] hover:bg-[#cc2c39] text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg shadow-rose-500/20 transition cursor-pointer"
        >
          <span>Review & Partner Contract</span>
          <FiArrowRight size={16} />
        </button>
      </div>
    </div>
  );
};

export default ShopDocumentsStep;
