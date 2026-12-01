import { useState } from "react";
import { FiClock, FiMapPin, FiPower, FiShield, FiXCircle } from "react-icons/fi";
import { RiEBike2Fill } from "react-icons/ri";

const DeliveryStatusHeader = ({
  riderName,
  riderPhoto,
  vehicleType,
  locationName,
  requestsCount,
  deliveryOnboardingStatus = "not_submitted",
  isDutyOnline = false,
  togglingDuty = false,
  onToggleDuty,
  onOpenRegistration,
}) => {
  const [failedSrc, setFailedSrc] = useState("");
  const isVerified = deliveryOnboardingStatus === "verified";
  const onDuty = isVerified && isDutyOnline;
  const firstName = riderName ? riderName.split(" ")[0] : "Partner";
  const showPhoto = Boolean(riderPhoto && riderPhoto !== failedSrc);

  return (
    <div className="rounded-3xl overflow-hidden bg-white dark:bg-zinc-900 border border-gray-200/80 dark:border-zinc-800 shadow-sm sm:-mt-8">
      <div
        className={`px-4 py-3.5 flex items-center justify-between gap-3 transition-colors ${onDuty
            ? "bg-gradient-to-r from-[#111827] via-[#18181b] to-[#111827] text-white"
            : "bg-gradient-to-r from-zinc-900 to-zinc-800 text-white"
          }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border overflow-hidden ${onDuty
                ? "bg-emerald-500/20 border-emerald-400/40 text-emerald-400"
                : "bg-white/10 border-white/15 text-zinc-300"
              }`}
          >
            {showPhoto ? (
              <img
                src={riderPhoto}
                alt={firstName}
                onError={() => setFailedSrc(riderPhoto)}
                className="w-full h-full object-cover"
              />
            ) : (
              <RiEBike2Fill size={20} />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-[#E23744]">
                Vingo Fleet
              </span>
              {vehicleType && (
                <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-white/10 text-zinc-300">
                  {vehicleType}
                </span>
              )}
            </div>
            <h1 className="text-base font-black tracking-tight text-white truncate">
              Hi, {firstName}
            </h1>
          </div>
        </div>

        {isVerified ? (
          <button
            type="button"
            disabled={togglingDuty}
            onClick={onToggleDuty}
            aria-pressed={onDuty}
            className={`relative inline-flex items-center gap-2 pl-2.5 pr-3.5 py-1.5 rounded-full text-xs font-black uppercase tracking-wider transition-all cursor-pointer disabled:opacity-60 border ${onDuty
                ? "bg-emerald-500 text-white border-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.4)]"
                : "bg-zinc-800 text-zinc-300 border-zinc-700 hover:bg-zinc-700"
              }`}
            title={onDuty ? "Go Off Duty" : "Go On Duty"}
          >
            <span className="relative flex h-2.5 w-2.5">
              {onDuty && (
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
              )}
              <span
                className={`relative inline-flex rounded-full h-2.5 w-2.5 ${onDuty ? "bg-white" : "bg-zinc-500"
                  }`}
              />
            </span>
            <span>
              {togglingDuty ? "Updating..." : onDuty ? "On Duty" : "Off Duty"}
            </span>
            <FiPower size={12} className="opacity-90" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenRegistration}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-black bg-[#E23744] hover:bg-rose-600 text-white cursor-pointer transition shadow-sm"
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
                ? "Under Review"
                : deliveryOnboardingStatus === "not_submitted"
                  ? "Complete KYC"
                  : "Fix KYC"}
            </span>
          </button>
        )}
      </div>

      <div className="px-4 py-2.5 bg-gray-50/80 dark:bg-zinc-950/60 flex items-center justify-between gap-2 border-t border-gray-100 dark:border-zinc-800">
        <div className="flex items-center gap-1.5 min-w-0 text-gray-600 dark:text-zinc-300">
          <FiMapPin size={13} className="text-[#E23744] shrink-0" />
          <p className="text-xs font-semibold truncate">
            {locationName || "Detecting GPS zone..."}
          </p>
        </div>

        {isVerified && (
          <div
            className={`shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider ${onDuty && requestsCount > 0
                ? "bg-[#E23744] text-white animate-pulse"
                : "bg-gray-200/80 dark:bg-zinc-800 text-gray-700 dark:text-zinc-300"
              }`}
          >
            {requestsCount} {requestsCount === 1 ? "Order" : "Orders"} Live
          </div>
        )}
      </div>
    </div>
  );
};

export default DeliveryStatusHeader;
