import {
  FiCheckCircle,
  FiCreditCard,
  FiExternalLink,
  FiFileText,
  FiShield,
  FiUpload,
} from "react-icons/fi";
import { glassToast } from "../../config";

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "application/pdf",
];

const DocUploadCard = ({
  field,
  title,
  hint,
  optional = false,
  docFiles,
  existingDocs,
  onSelectFile,
  onClearFile,
}) => {
  const pickedFile = docFiles?.[field];
  const savedUrl = existingDocs?.[field];

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_MIME.includes(file.type)) {
      glassToast("Please upload a JPG, PNG, WebP, or PDF file", "error");
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      glassToast("File size must be 5 MB or less", "error");
      return;
    }
    onSelectFile(field, file);
  };

  return (
    <div className="p-4 rounded-2xl bg-gray-50/70 dark:bg-zinc-800/40 border border-gray-200/80 dark:border-zinc-800 flex flex-col justify-between gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <p className="text-xs font-extrabold text-gray-900 dark:text-white">
              {title}
            </p>
            {optional && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-gray-200 dark:bg-zinc-700 text-gray-600 dark:text-zinc-300">
                Optional
              </span>
            )}
          </div>
          <p className="text-[11px] text-gray-500 dark:text-zinc-400 mt-0.5">
            {hint}
          </p>
        </div>

        {(pickedFile || savedUrl) && (
          <FiCheckCircle size={16} className="text-emerald-600 shrink-0" />
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 hover:border-[#E23744] text-xs font-bold text-gray-800 dark:text-zinc-200 cursor-pointer transition">
          <FiUpload size={13} className="text-[#E23744]" />
          <span>
            {pickedFile ? "Replace File" : savedUrl ? "Upload New" : "Choose File"}
          </span>
          <input
            type="file"
            accept=".jpg,.jpeg,.png,.webp,.avif,.pdf"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>

        <div className="flex items-center gap-2 min-w-0">
          {pickedFile ? (
            <>
              <span className="text-[11px] font-bold text-emerald-600 truncate max-w-[140px]">
                {pickedFile.name}
              </span>
              <button
                type="button"
                onClick={() => onClearFile(field)}
                className="text-[11px] font-bold text-rose-500 hover:underline cursor-pointer"
              >
                Remove
              </button>
            </>
          ) : savedUrl ? (
            <a
              href={savedUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#E23744] hover:underline"
            >
              <span>Uploaded Doc</span>
              <FiExternalLink size={11} />
            </a>
          ) : (
            <span className="text-[11px] text-gray-400">JPG / PNG / PDF</span>
          )}
        </div>
      </div>
    </div>
  );
};

const PartnerDocumentsStep = ({
  form,
  updateField,
  updateNestedField,
  docFiles,
  existingDocs,
  onSelectFile,
  onClearFile,
}) => {
  const isBicycle = form.vehicleType === "bicycle";

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-gray-100 dark:border-zinc-800 p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <FiShield className="text-[#E23744]" size={18} />
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-[#E23744]">
                Government KYC Verification
              </span>
              <h3 className="text-lg font-black text-gray-900 dark:text-white">
                Aadhaar, PAN & Rider Documents
              </h3>
            </div>
          </div>
          <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-900/40">
            Reviewed by Vingo Admin
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="text-xs font-bold text-gray-700 dark:text-zinc-300 block mb-1.5">
              Aadhaar Number (12 Digits) *
            </label>
            <input
              type="text"
              maxLength={12}
              value={form.aadhaarNumber}
              onChange={(e) =>
                updateField("aadhaarNumber", e.target.value.replace(/\D/g, ""))
              }
              placeholder="12-digit Aadhaar number"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800/70 text-sm font-bold tracking-wider tabular-nums text-gray-900 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-gray-700 dark:text-zinc-300 block mb-1.5">
              PAN Card Number *
            </label>
            <input
              type="text"
              maxLength={10}
              value={form.panNumber}
              onChange={(e) =>
                updateField("panNumber", e.target.value.toUpperCase())
              }
              placeholder="e.g. ABCDE1234F"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800/70 text-sm font-bold uppercase tracking-wider text-gray-900 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-gray-700 dark:text-zinc-300 block mb-1.5">
              Full Name on PAN Card *
            </label>
            <input
              type="text"
              value={form.panName}
              onChange={(e) => updateField("panName", e.target.value)}
              placeholder="Exact name printed on PAN"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800/70 text-sm text-gray-900 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-2">
          <DocUploadCard
            field="aadhaarFrontDoc"
            title="Aadhaar Card — Front Side"
            hint="Clear photo showing name, DOB, and 12-digit number"
            docFiles={docFiles}
            existingDocs={existingDocs}
            onSelectFile={onSelectFile}
            onClearFile={onClearFile}
          />
          <DocUploadCard
            field="aadhaarBackDoc"
            title="Aadhaar Card — Back Side"
            hint="Clear photo showing full residential address"
            docFiles={docFiles}
            existingDocs={existingDocs}
            onSelectFile={onSelectFile}
            onClearFile={onClearFile}
          />
          <DocUploadCard
            field="panDoc"
            title="PAN Card Copy"
            hint="Used for TDS & weekly bank payout settlement"
            docFiles={docFiles}
            existingDocs={existingDocs}
            onSelectFile={onSelectFile}
            onClearFile={onClearFile}
          />
          {!isBicycle && (
            <>
              <DocUploadCard
                field="drivingLicenseDoc"
                title="Driving License (Front & Back)"
                hint="Valid LMV / MCWG two-wheeler license"
                docFiles={docFiles}
                existingDocs={existingDocs}
                onSelectFile={onSelectFile}
                onClearFile={onClearFile}
              />
              <DocUploadCard
                field="vehicleRcDoc"
                title="Vehicle RC Certificate"
                hint="Registration certificate matching plate number"
                optional
                docFiles={docFiles}
                existingDocs={existingDocs}
                onSelectFile={onSelectFile}
                onClearFile={onClearFile}
              />
            </>
          )}
          <DocUploadCard
            field="vehiclePhotoDoc"
            title={
              isBicycle
                ? "Bicycle / E-Cycle Photo"
                : "Vehicle Photo with Number Plate"
            }
            hint="Front/side photo clearly showing your delivery vehicle"
            optional
            docFiles={docFiles}
            existingDocs={existingDocs}
            onSelectFile={onSelectFile}
            onClearFile={onClearFile}
          />
          <DocUploadCard
            field="policeVerificationDoc"
            title="Police Clearance Certificate (PCC)"
            hint="Background verification document if already issued"
            optional
            docFiles={docFiles}
            existingDocs={existingDocs}
            onSelectFile={onSelectFile}
            onClearFile={onClearFile}
          />
        </div>
      </div>

      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-gray-100 dark:border-zinc-800 p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-2">
          <FiCreditCard className="text-[#E23744]" size={18} />
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest text-[#E23744]">
              Weekly & Instant Earnings Settlement
            </span>
            <h3 className="text-lg font-black text-gray-900 dark:text-white">
              Bank Account & UPI Payout Details
            </h3>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-bold text-gray-700 dark:text-zinc-300 block mb-1.5">
              Account Holder Name *
            </label>
            <input
              type="text"
              value={form.bankDetails.accountHolderName}
              onChange={(e) =>
                updateNestedField(
                  "bankDetails",
                  "accountHolderName",
                  e.target.value
                )
              }
              placeholder="As printed on bank passbook"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800/70 text-sm text-gray-900 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-gray-700 dark:text-zinc-300 block mb-1.5">
              Bank Name *
            </label>
            <input
              type="text"
              value={form.bankDetails.bankName}
              onChange={(e) =>
                updateNestedField("bankDetails", "bankName", e.target.value)
              }
              placeholder="e.g. HDFC Bank, SBI, ICICI"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800/70 text-sm text-gray-900 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-gray-700 dark:text-zinc-300 block mb-1.5">
              Bank Account Number *
            </label>
            <input
              type="text"
              maxLength={18}
              value={form.bankDetails.accountNumber}
              onChange={(e) =>
                updateNestedField(
                  "bankDetails",
                  "accountNumber",
                  e.target.value.replace(/\D/g, "")
                )
              }
              placeholder="9–18 digit account number"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800/70 text-sm font-bold tabular-nums text-gray-900 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-gray-700 dark:text-zinc-300 block mb-1.5">
              IFSC Code *
            </label>
            <input
              type="text"
              maxLength={11}
              value={form.bankDetails.ifscCode}
              onChange={(e) =>
                updateNestedField(
                  "bankDetails",
                  "ifscCode",
                  e.target.value.toUpperCase()
                )
              }
              placeholder="e.g. HDFC0001234"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800/70 text-sm font-bold uppercase tracking-wider tabular-nums text-gray-900 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="text-xs font-bold text-gray-700 dark:text-zinc-300 block mb-1.5">
              UPI ID for Instant Payouts (Optional)
            </label>
            <input
              type="text"
              value={form.bankDetails.upiId}
              onChange={(e) =>
                updateNestedField("bankDetails", "upiId", e.target.value)
              }
              placeholder="e.g. rahul98@okhdfcbank"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800/70 text-sm text-gray-900 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
            />
          </div>
        </div>

        <DocUploadCard
          field="bankDoc"
          title="Cancelled Cheque / Bank Passbook Front Page"
          hint="Confirms account number & IFSC for automated payouts"
          optional
          docFiles={docFiles}
          existingDocs={existingDocs}
          onSelectFile={onSelectFile}
          onClearFile={onClearFile}
        />

        <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/25 border border-blue-200 dark:border-blue-900/40 flex items-center gap-2.5 text-xs text-blue-800 dark:text-blue-200">
          <FiFileText size={16} className="shrink-0" />
          <span>
            Ensure Aadhaar, PAN, and Bank account numbers are accurate before continuing. Clear document scans speed up Vingo Admin approval.
          </span>
        </div>
      </div>
    </div>
  );
};

export default PartnerDocumentsStep;
