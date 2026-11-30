import { FiCheckCircle, FiEdit2, FiFileText, FiShield } from "react-icons/fi";
import {
  SHIFT_PREFERENCES,
  VEHICLE_TYPES,
  WORK_TYPES,
} from "./deliveryOnboardingConstants";

const DOC_LABELS = [
  { key: "profilePhoto", label: "Selfie" },
  { key: "aadhaarFrontDoc", label: "Aadhaar Front" },
  { key: "aadhaarBackDoc", label: "Aadhaar Back" },
  { key: "panDoc", label: "PAN Card" },
  { key: "drivingLicenseDoc", label: "Driving License" },
  { key: "vehicleRcDoc", label: "Vehicle RC" },
  { key: "vehiclePhotoDoc", label: "Vehicle Photo" },
  { key: "bankDoc", label: "Bank Proof" },
  { key: "policeVerificationDoc", label: "Police PCC" },
];

const PartnerContractStep = ({
  form,
  updateField,
  docFiles,
  existingDocs,
  onJumpStep,
}) => {
  const vehicleLabel =
    VEHICLE_TYPES.find((v) => v.id === form.vehicleType)?.label ||
    form.vehicleType;
  const workTypeLabel =
    WORK_TYPES.find((w) => w.id === form.workType)?.label || form.workType;
  const shiftLabel =
    SHIFT_PREFERENCES.find((s) => s.id === form.preferredShift)?.label ||
    form.preferredShift;

  const maskedAadhaar = form.aadhaarNumber
    ? `XXXX XXXX ${String(form.aadhaarNumber).slice(-4)}`
    : "—";
  const maskedBankAcc = form.bankDetails?.accountNumber
    ? `••••${String(form.bankDetails.accountNumber).slice(-4)}`
    : "—";

  const attachedDocsCount = DOC_LABELS.filter(
    (d) => Boolean(docFiles?.[d.key] || existingDocs?.[d.key])
  ).length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-gray-100 dark:border-zinc-800 p-4 shadow-sm space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-black uppercase tracking-wider text-gray-500">
              1. Personal & Zone
            </h4>
            <button
              type="button"
              onClick={() => onJumpStep?.(1)}
              className="text-xs font-bold text-[#E23744] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <FiEdit2 size={11} /> Edit
            </button>
          </div>
          <p className="text-sm font-black text-gray-900 dark:text-white">
            {form.fullName}
          </p>
          <p className="text-xs text-gray-600 dark:text-zinc-300">
            +91 {form.mobile} • {form.gender} • DOB: {form.dateOfBirth}
          </p>
          <p className="text-xs text-gray-500 dark:text-zinc-400 truncate">
            {form.contactEmail}
          </p>
          <p className="text-xs text-gray-500 dark:text-zinc-400">
            {[form.workZone, form.city, form.state, form.pincode]
              .filter(Boolean)
              .join(", ")}
          </p>
          <p className="text-[11px] text-gray-500 dark:text-zinc-400 pt-1 border-t border-gray-100 dark:border-zinc-800">
            SOS: {form.emergencyContact?.name} ({form.emergencyContact?.relation}) •{" "}
            {form.emergencyContact?.phone}
          </p>
        </div>

        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-gray-100 dark:border-zinc-800 p-4 shadow-sm space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-black uppercase tracking-wider text-gray-500">
              2. Vehicle & Shift
            </h4>
            <button
              type="button"
              onClick={() => onJumpStep?.(2)}
              className="text-xs font-bold text-[#E23744] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <FiEdit2 size={11} /> Edit
            </button>
          </div>
          <p className="text-sm font-black text-gray-900 dark:text-white">
            {vehicleLabel}
          </p>
          {form.vehicleType !== "bicycle" ? (
            <>
              <p className="text-xs font-bold text-gray-700 dark:text-zinc-200">
                Plate: {form.vehicleNumber}{" "}
                {form.vehicleModel ? `(${form.vehicleModel})` : ""}
              </p>
              <p className="text-xs text-gray-500 dark:text-zinc-400">
                DL: {form.drivingLicenseNumber}
              </p>
            </>
          ) : (
            <p className="text-xs text-emerald-600 font-semibold">
              Eco Bicycle / E-Cycle Fleet
            </p>
          )}
          <p className="text-xs text-gray-500 dark:text-zinc-400">
            {workTypeLabel} • {shiftLabel}
          </p>
          <p className="text-[11px] text-gray-500 dark:text-zinc-400 pt-1 border-t border-gray-100 dark:border-zinc-800">
            Tee: {form.tshirtSize} • Helmet: {form.hasHelmet ? "Yes" : "No"} • Bag:{" "}
            {form.hasThermalBag ? "Owned" : "Need Kit"}
          </p>
        </div>

        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-gray-100 dark:border-zinc-800 p-4 shadow-sm space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-black uppercase tracking-wider text-gray-500">
              3. KYC & Payout
            </h4>
            <button
              type="button"
              onClick={() => onJumpStep?.(3)}
              className="text-xs font-bold text-[#E23744] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <FiEdit2 size={11} /> Edit
            </button>
          </div>
          <p className="text-xs font-bold text-gray-900 dark:text-white tabular-nums">
            Aadhaar: {maskedAadhaar}
          </p>
          <p className="text-xs text-gray-600 dark:text-zinc-300 tabular-nums">
            PAN: {form.panNumber} ({form.panName})
          </p>
          <p className="text-xs text-gray-600 dark:text-zinc-300 tabular-nums">
            Bank: {form.bankDetails?.bankName || "Bank"} {maskedBankAcc} (
            {form.bankDetails?.ifscCode})
          </p>
          {form.bankDetails?.upiId && (
            <p className="text-xs text-emerald-600 font-semibold truncate">
              UPI: {form.bankDetails.upiId}
            </p>
          )}
          <div className="pt-1 border-t border-gray-100 dark:border-zinc-800 flex items-center gap-1.5 text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
            <FiCheckCircle size={13} />
            <span>{attachedDocsCount} / 9 Documents Ready</span>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-gray-100 dark:border-zinc-800 p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-2">
          <FiFileText className="text-[#E23744]" size={18} />
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest text-[#E23744]">
              Final Step — E-Sign & Submit
            </span>
            <h3 className="text-lg font-black text-gray-900 dark:text-white">
              Vingo Delivery Partner Fleet Agreement
            </h3>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-gray-50 dark:bg-zinc-800/50 border border-gray-200 dark:border-zinc-700 text-xs text-gray-600 dark:text-zinc-300 space-y-2.5 max-h-56 overflow-y-auto leading-relaxed">
          <p className="font-bold text-gray-900 dark:text-white">
            1. Independent Delivery Partner Engagement
          </p>
          <p>
            You join Vingo as an independent delivery gig partner. You may toggle between On Duty and Off Duty flexibly once verified by Vingo HQ Admin.
          </p>
          <p className="font-bold text-gray-900 dark:text-white">
            2. Payout Cycle, Surge Incentives & 100% Tips
          </p>
          <p>
            Per-delivery fee payouts, distance bonuses, and 100% of customer tips are settled directly to your verified Bank Account / UPI ID on weekly cycles and supported instant withdrawals.
          </p>
          <p className="font-bold text-gray-900 dark:text-white">
            3. Road Safety & Tamper-Free Food Handling
          </p>
          <p>
            You agree to follow local traffic laws, wear an ISI helmet on two-wheelers, keep insulated bags hygienic, and never unseal or tamper with customer packages.
          </p>
          <p className="font-bold text-gray-900 dark:text-white">
            4. Admin Verification Gate
          </p>
          <p>
            Live customer orders remain locked until Vingo Admin reviews your submitted KYC, vehicle details, and bank payout credentials and marks your profile Verified.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
          <div>
            <label className="text-xs font-bold text-gray-700 dark:text-zinc-300 block mb-1.5">
              Authorized E-Signature (Full Name) *
            </label>
            <input
              type="text"
              value={form.contractSignedBy}
              onChange={(e) => updateField("contractSignedBy", e.target.value)}
              placeholder={form.fullName || "Type your full legal name"}
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800/70 text-sm font-bold text-gray-900 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
            />
          </div>

          <label className="p-3.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/25 border border-rose-200 dark:border-rose-900/40 flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(form.contractAccepted)}
              onChange={(e) =>
                updateField("contractAccepted", e.target.checked)
              }
              className="mt-0.5 w-4 h-4 accent-[#E23744]"
            />
            <span className="text-xs font-bold text-gray-800 dark:text-zinc-200 leading-snug">
              I confirm all personal, vehicle, KYC, and bank details are genuine and accept the Vingo Delivery Partner Agreement.
            </span>
          </label>
        </div>

        <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/40 flex items-center gap-2.5 text-xs text-emerald-800 dark:text-emerald-300 font-semibold">
          <FiShield size={16} className="shrink-0" />
          <span>
            After submission, your application enters Admin review immediately. You will receive a live alert and email once verified.
          </span>
        </div>
      </div>
    </div>
  );
};

export default PartnerContractStep;
