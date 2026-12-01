import { FiClock, FiPower, FiShield, FiXCircle } from "react-icons/fi";

const DeliveryStatusHeader = ({
  locationName,
  requestsCount,
  deliveryOnboardingStatus = "not_submitted",
  isDutyOnline = false,
  togglingDuty = false,
  onToggleDuty,
  onOpenRegistration,
}) => {
  const isVerified = deliveryOnboardingStatus === "verified";
  const onDuty = isVerified && isDutyOnline;

  return (
    <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm p-4 flex flex-wrap justify-between items-center gap-3 border border-gray-100 dark:border-zinc-800">
      <div className="flex items-center gap-3 min-w-0">
        {onDuty ? (
          <div className="relative flex h-3 w-3 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500"></span>
          </div>
        ) : (
          <span
            className={`inline-flex rounded-full h-3 w-3 shrink-0 ${
              isVerified
                ? "bg-amber-400"
                : deliveryOnboardingStatus === "under_review"
                  ? "bg-amber-500"
                  : "bg-rose-500"
            }`}
          />
        )}

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-base font-black text-gray-900 dark:text-white leading-tight">
              {isVerified
                ? onDuty
                  ? "On Duty (Live)"
                  : "Off Duty"
                : deliveryOnboardingStatus === "under_review"
                  ? "Under Admin Review"
                  : deliveryOnboardingStatus === "rejected"
                    ? "KYC Rejected"
                    : deliveryOnboardingStatus === "suspended"
                      ? "Account Suspended"
                      : "KYC Incomplete"}
            </h1>
          </div>
          <p className="text-[10px] font-bold text-gray-400 dark:text-zinc-400 uppercase tracking-wide mt-0.5 truncate max-w-[220px]">
            {locationName || "GPS Location"}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {isVerified ? (
          <>
            <button
              type="button"
              disabled={togglingDuty}
              onClick={onToggleDuty}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold border transition cursor-pointer disabled:opacity-60 ${
                onDuty
                  ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100"
                  : "bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-zinc-300 border-gray-200 dark:border-zinc-700 hover:bg-gray-200"
              }`}
              title={onDuty ? "Go Off Duty" : "Go On Duty"}
            >
              <FiPower size={12} />
              <span>
                {togglingDuty ? "Updating..." : onDuty ? "Go Offline" : "Go Online"}
              </span>
            </button>
            <div className="bg-red-50 dark:bg-rose-950/40 text-[#E23744] dark:text-rose-400 px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider border border-transparent dark:border-rose-900/30">
              {requestsCount} Requests
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={onOpenRegistration}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold bg-rose-50 dark:bg-rose-950/40 text-[#E23744] dark:text-rose-400 border border-rose-200 dark:border-rose-900/40 hover:bg-rose-100 cursor-pointer transition"
          >
            {deliveryOnboardingStatus === "under_review" ? (
              <FiClock size={12} />
            ) : deliveryOnboardingStatus === "rejected" ||
              deliveryOnboardingStatus === "suspended" ? (
              <FiXCircle size={12} />
            ) : (
              <FiShield size={12} />
            )}
            <span>
              {deliveryOnboardingStatus === "under_review"
                ? "View Application"
                : deliveryOnboardingStatus === "not_submitted"
                  ? "Complete KYC"
                  : "Fix & Resubmit"}
            </span>
          </button>
        )}
      </div>
    </div>
  );
};

export default DeliveryStatusHeader;
