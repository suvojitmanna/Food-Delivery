import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FiArrowLeft,
  FiCheckCircle,
  FiXCircle,
  FiAlertTriangle,
  FiMapPin,
  FiPhone,
  FiMail,
  FiUser,
  FiShield,
  FiCreditCard,
  FiFileText,
  FiExternalLink,
  FiNavigation,
  FiSearch,
  FiTruck,
  FiClock,
  FiAward,
} from "react-icons/fi";
import { MdOutlineDeliveryDining } from "react-icons/md";
import { DELIVERY_INSPECT_NAV_SECTIONS } from "../constants/adminNav";

const getDeliveryVerificationMeta = (status) => {
  if (status === "verified") {
    return {
      label: "Verified Rider (Live)",
      shortLabel: "Verified",
      badgeClass:
        "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60",
      dotClass: "bg-emerald-500",
    };
  }
  if (status === "under_review") {
    return {
      label: "Pending Verification (Not Live)",
      shortLabel: "Pending Review",
      badgeClass:
        "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60",
      dotClass: "bg-amber-500",
    };
  }
  if (status === "rejected") {
    return {
      label: "Verification Rejected",
      shortLabel: "Rejected",
      badgeClass:
        "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60",
      dotClass: "bg-rose-500",
    };
  }
  if (status === "suspended") {
    return {
      label: "Suspended / Paused",
      shortLabel: "Suspended",
      badgeClass:
        "bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800/60",
      dotClass: "bg-orange-500",
    };
  }
  return {
    label: "Onboarding Not Submitted",
    shortLabel: "Incomplete",
    badgeClass:
      "bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 border-slate-200 dark:border-zinc-700",
    dotClass: "bg-slate-400",
  };
};

const VEHICLE_LABELS = {
  motorcycle: "Motorcycle / Bike",
  scooter: "Scooter / Gearless",
  ev: "Electric Scooter / EV",
  bicycle: "Bicycle / E-Cycle",
};

const WORK_TYPE_LABELS = {
  full_time: "Full-Time (8–10 hrs/day)",
  part_time: "Part-Time (4–5 hrs/day)",
  weekend: "Weekend / Peak Hours",
};

const SHIFT_LABELS = {
  morning: "Morning (6 AM – 12 PM)",
  afternoon: "Afternoon (12 PM – 5 PM)",
  evening: "Evening (5 PM – 11 PM)",
  late_night: "Late Night (11 PM – 3 AM)",
  flexible: "Flexible / All Day",
};

const calculateAge = (dobStr) => {
  if (!dobStr) return null;
  const dob = new Date(dobStr);
  if (Number.isNaN(dob.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
  return age;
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

const AdminDeliveryInspector = ({
  loading,
  details,
  activeTab,
  onSelectTab,
  onBack,
  backLabel = "Back to Delivery Partners",
  onVerifyAction,
  onToggleBoyOnline,
  actionLoading,
}) => {
  const [adminNote, setAdminNote] = useState("");
  const [tripSearch, setTripSearch] = useState("");
  const [tripStatusFilter, setTripStatusFilter] = useState("all");

  const boy = details?.deliveryBoy;
  const trips = useMemo(() => details?.trips || [], [details?.trips]);
  const tripStats = details?.tripStats ||
    boy?.tripStats || {
      totalTrips: 0,
      deliveredTrips: 0,
      activeTrips: 0,
      cancelledTrips: 0,
      totalEarnings: 0,
      totalTips: 0,
      totalDistanceKm: 0,
    };

  const verificationMeta = getDeliveryVerificationMeta(
    boy?.deliveryOnboardingStatus
  );
  const isVerified = boy?.deliveryOnboardingStatus === "verified";
  const hasSubmittedProfile =
    boy?.deliveryOnboardingStatus &&
    boy.deliveryOnboardingStatus !== "not_submitted";
  const age = calculateAge(boy?.dateOfBirth);
  const coords = boy?.location?.coordinates;
  const hasCoords =
    Array.isArray(coords) &&
    coords.length === 2 &&
    (Number(coords[0]) !== 0 || Number(coords[1]) !== 0);

  const filteredTrips = useMemo(() => {
    const q = tripSearch.trim().toLowerCase();
    return trips.filter((tr) => {
      const matchesStatus =
        tripStatusFilter === "all" || tr.status === tripStatusFilter;
      const orderMatch = tr.orderId?.toLowerCase().includes(q);
      const shopMatch = tr.shop?.name?.toLowerCase().includes(q);
      const custMatch =
        tr.customer?.fullName?.toLowerCase().includes(q) ||
        tr.deliveryAddress?.receiverName?.toLowerCase().includes(q);
      return matchesStatus && (!q || orderMatch || shopMatch || custMatch);
    });
  }, [trips, tripSearch, tripStatusFilter]);

  const inspectCounts = {
    tripsCount: tripStats.totalTrips,
  };

  if (loading && !details) {
    return (
      <div className="p-12 rounded-3xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm flex flex-col items-center justify-center gap-3">
        <div className="w-9 h-9 border-4 border-[#E23744] border-t-transparent rounded-full animate-spin" />
        <p className="text-sm font-bold text-gray-500 dark:text-zinc-400">
          Loading A–Z rider KYC, vehicle, bank & delivery trip details...
        </p>
      </div>
    );
  }

  if (!boy) {
    return (
      <div className="p-10 rounded-3xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-[#E23744] flex items-center justify-center">
          <MdOutlineDeliveryDining size={26} />
        </div>
        <p className="text-base font-black text-gray-900 dark:text-white">
          Delivery partner details could not be loaded.
        </p>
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

  const avatarSrc = boy.deliveryDocuments?.profilePhoto || boy.profilePic;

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
            {avatarSrc ? (
              <img
                src={avatarSrc}
                alt={boy.fullName}
                className="w-16 h-16 rounded-2xl object-cover border border-gray-200 dark:border-zinc-700 shrink-0"
              />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-black text-2xl shrink-0">
                {boy.fullName ? boy.fullName[0].toUpperCase() : "R"}
              </div>
            )}

            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-black text-gray-900 dark:text-white truncate">
                  {boy.fullName || "Delivery Partner"}
                </h2>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${verificationMeta.badgeClass}`}
                >
                  {verificationMeta.label}
                </span>
                {isVerified && (
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${
                      boy.isOnline && boy.isDutyOnline !== false
                        ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60"
                        : "bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-300 border-gray-200 dark:border-zinc-700"
                    }`}
                  >
                    {boy.isOnline && boy.isDutyOnline !== false
                      ? "On Duty (Online)"
                      : "Off Duty"}
                  </span>
                )}
              </div>

              <p className="text-xs text-gray-500 dark:text-zinc-400 truncate">
                {boy.mobile ? `+91 ${boy.mobile}` : "No mobile"} •{" "}
                {boy.riderContact?.email || boy.email || "No email"} •{" "}
                {boy.authType || "local"}
              </p>

              <p className="text-[11px] text-gray-400 dark:text-zinc-500 truncate">
                {[
                  boy.workZone || boy.city,
                  boy.state,
                  VEHICLE_LABELS[boy.vehicleType] || boy.vehicleType,
                  boy.vehicleNumber,
                ]
                  .filter(Boolean)
                  .join(" • ") || "Profile details incomplete"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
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
          {DELIVERY_INSPECT_NAV_SECTIONS.flatMap((section) => section.items).map(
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
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition cursor-pointer ${
                    isActive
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

        <div className="px-5 sm:px-6 py-3.5 border-t border-gray-100 dark:border-zinc-800 bg-gray-50/70 dark:bg-zinc-950/50 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="flex-1 flex items-center gap-2">
            <FiFileText className="text-gray-400 shrink-0" />
            <input
              type="text"
              value={adminNote}
              onChange={(e) => setAdminNote(e.target.value)}
              placeholder="Optional verification / rejection / suspension note to delivery partner..."
              className="w-full h-10 px-3 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-gray-800 dark:text-zinc-100 outline-none focus:border-[#E23744]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!isVerified && (
              <button
                type="button"
                disabled={actionLoading || !hasSubmittedProfile}
                onClick={() => onVerifyAction(boy._id, "verify", adminNote)}
                title={
                  hasSubmittedProfile
                    ? "Verify & Activate Rider"
                    : "Rider must submit KYC registration first"
                }
                className="px-4 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition"
              >
                <FiCheckCircle size={14} />
                <span>Verify & Activate Rider</span>
              </button>
            )}

            {isVerified && (
              <>
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => onToggleBoyOnline?.(boy)}
                  className={`px-4 h-10 rounded-xl text-xs font-extrabold cursor-pointer transition border ${
                    boy.isOnline && boy.isDutyOnline !== false
                      ? "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60 hover:bg-amber-100"
                      : "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100"
                  }`}
                >
                  {boy.isOnline && boy.isDutyOnline !== false
                    ? "Force Off Duty"
                    : "Mark On Duty"}
                </button>

                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => onVerifyAction(boy._id, "suspend", adminNote)}
                  className="px-4 h-10 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition"
                >
                  <FiAlertTriangle size={14} />
                  <span>Unverify / Pause</span>
                </button>
              </>
            )}

            {boy.deliveryOnboardingStatus !== "rejected" && (
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => onVerifyAction(boy._id, "reject", adminNote)}
                className="px-4 h-10 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition"
              >
                <FiXCircle size={14} />
                <span>Reject</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {activeTab === "overview" && (
          <motion.div
            key="delivery-overview"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="space-y-5"
          >
            {!hasSubmittedProfile && (
              <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2.5">
                <FiAlertTriangle className="text-amber-500 shrink-0" size={16} />
                <span>
                  This delivery partner has registered an account but has not submitted their full onboarding & KYC form yet. They cannot receive or accept customer orders until they complete registration and you verify them.
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm">
                <p className="text-[10px] font-bold uppercase text-gray-400">
                  Delivered Orders
                </p>
                <p className="text-2xl font-black text-gray-900 dark:text-white mt-1.5 tabular-nums">
                  {tripStats.deliveredTrips}
                </p>
                <p className="text-[11px] text-gray-500 dark:text-zinc-400 mt-1">
                  {tripStats.activeTrips} active • {tripStats.totalTrips} total
                </p>
              </div>
              <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm">
                <p className="text-[10px] font-bold uppercase text-gray-400">
                  Total Rider Earnings
                </p>
                <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1.5 tabular-nums">
                  ₹{(tripStats.totalEarnings || 0).toLocaleString()}
                </p>
                <p className="text-[11px] text-gray-500 dark:text-zinc-400 mt-1">
                  Tips: ₹{(tripStats.totalTips || 0).toLocaleString()}
                </p>
              </div>
              <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm">
                <p className="text-[10px] font-bold uppercase text-gray-400">
                  Distance Covered
                </p>
                <p className="text-2xl font-black text-gray-900 dark:text-white mt-1.5 tabular-nums">
                  {tripStats.totalDistanceKm || 0} km
                </p>
                <p className="text-[11px] text-gray-500 dark:text-zinc-400 mt-1">
                  Zone: {boy.workZone || boy.city || "Not set"}
                </p>
              </div>
              <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm">
                <p className="text-[10px] font-bold uppercase text-gray-400">
                  Engagement Mode
                </p>
                <p className="text-base font-black text-gray-900 dark:text-white mt-2 capitalize truncate">
                  {boy.workType ? boy.workType.replace("_", "-") : "Full-Time"}
                </p>
                <p className="text-[11px] text-gray-500 dark:text-zinc-400 mt-1 truncate capitalize">
                  Shift: {(boy.preferredShift || "flexible").replace("_", " ")}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm space-y-3 text-xs">
                <h4 className="font-extrabold text-sm text-gray-900 dark:text-white flex items-center gap-2">
                  <FiUser className="text-[#E23744]" />
                  Personal & Residential Details
                </h4>
                <p className="text-gray-700 dark:text-zinc-200 font-semibold">
                  Full Legal Name: {boy.fullName || "N/A"}
                </p>
                <p className="text-gray-600 dark:text-zinc-300">
                  <strong>DOB / Gender:</strong>{" "}
                  {boy.dateOfBirth
                    ? `${boy.dateOfBirth}${age ? ` (${age} yrs)` : ""}`
                    : "Not provided"}{" "}
                  • {boy.gender || "Not specified"}
                </p>
                <p className="flex items-center gap-2 text-gray-600 dark:text-zinc-300">
                  <FiPhone className="text-[#E23744]" />
                  <span>
                    Primary: {boy.mobile ? `+91 ${boy.mobile}` : "N/A"}
                    {boy.alternateMobile ? ` • Alt: +91 ${boy.alternateMobile}` : ""}
                  </span>
                </p>
                <p className="flex items-center gap-2 text-gray-600 dark:text-zinc-300 flex-wrap">
                  <FiMail className="text-[#E23744]" />
                  <span>{boy.riderContact?.email || boy.email || "N/A"}</span>
                  {(boy.riderContact?.emailVerified || boy.isEmailVerified) && (
                    <span className="px-1.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 text-[10px] font-bold">
                      OTP Verified
                    </span>
                  )}
                </p>
                <p className="flex items-start gap-2 text-gray-600 dark:text-zinc-300">
                  <FiMapPin className="text-[#E23744] shrink-0 mt-0.5" />
                  <span>
                    {[boy.address, boy.city, boy.state, boy.pincode]
                      .filter(Boolean)
                      .join(", ") || "Residential address not submitted"}
                  </span>
                </p>
                <p className="text-gray-600 dark:text-zinc-300">
                  <strong>Preferred Delivery Zone:</strong>{" "}
                  {boy.workZone || boy.city || "Not specified"}
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm space-y-3 text-xs">
                <h4 className="font-extrabold text-sm text-gray-900 dark:text-white flex items-center gap-2">
                  <FiAward className="text-emerald-500" />
                  Emergency Contact, Kit & Verification
                </h4>
                <p className="text-gray-600 dark:text-zinc-300">
                  <strong>Emergency Contact:</strong>{" "}
                  {boy.emergencyContact?.name
                    ? `${boy.emergencyContact.name} (${boy.emergencyContact.relation || "Family"}) • +91 ${boy.emergencyContact.phone || "N/A"}`
                    : "Not provided"}
                </p>
                <p className="text-gray-600 dark:text-zinc-300">
                  <strong>Languages Known:</strong>{" "}
                  {boy.languagesKnown?.length
                    ? boy.languagesKnown.join(", ")
                    : "Not specified"}
                </p>
                <p className="text-gray-600 dark:text-zinc-300">
                  <strong>Delivery Kit:</strong> T-Shirt Size{" "}
                  <span className="font-bold">{boy.tshirtSize || "L"}</span> •{" "}
                  {boy.hasHelmet ? "Has Helmet" : "Needs Helmet"} •{" "}
                  {boy.hasThermalBag ? "Has Thermal Bag" : "Needs Thermal Bag"}
                </p>
                <p className="text-gray-600 dark:text-zinc-300">
                  <strong>Agreement:</strong>{" "}
                  {boy.contractAccepted
                    ? `Accepted by ${boy.contractSignedBy || boy.fullName}`
                    : "Pending acceptance"}
                </p>
                {boy.deliverySubmittedAt && (
                  <p className="text-gray-500 dark:text-zinc-400">
                    <strong>KYC Submitted:</strong>{" "}
                    {new Date(boy.deliverySubmittedAt).toLocaleString()}
                  </p>
                )}
                {boy.deliveryVerifiedAt && (
                  <p className="text-emerald-700 dark:text-emerald-400 font-semibold">
                    Verified on {new Date(boy.deliveryVerifiedAt).toLocaleString()}
                    {boy.deliveryVerifiedBy?.fullName
                      ? ` by ${boy.deliveryVerifiedBy.fullName}`
                      : ""}
                  </p>
                )}
                {boy.deliveryVerificationNote && (
                  <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-amber-800 dark:text-amber-300">
                    <strong>Admin Note:</strong> {boy.deliveryVerificationNote}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === "vehicle" && (
          <motion.div
            key="delivery-vehicle"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="space-y-5"
          >
            <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm space-y-4">
              <h4 className="text-sm font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
                <FiTruck className="text-[#E23744]" />
                Vehicle & Driving License Information
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                <div className="p-3.5 rounded-2xl bg-gray-50 dark:bg-zinc-800/60 border border-gray-100 dark:border-zinc-800">
                  <span className="text-[10px] font-bold uppercase text-gray-400 block">
                    Vehicle Type
                  </span>
                  <span className="font-bold text-gray-900 dark:text-white mt-0.5 block">
                    {VEHICLE_LABELS[boy.vehicleType] ||
                      boy.vehicleType ||
                      "Not provided"}
                  </span>
                </div>
                <div className="p-3.5 rounded-2xl bg-gray-50 dark:bg-zinc-800/60 border border-gray-100 dark:border-zinc-800">
                  <span className="text-[10px] font-bold uppercase text-gray-400 block">
                    Vehicle Plate Number
                  </span>
                  <span className="font-bold text-gray-900 dark:text-white uppercase tabular-nums mt-0.5 block">
                    {boy.vehicleNumber || "Not provided"}
                  </span>
                </div>
                <div className="p-3.5 rounded-2xl bg-gray-50 dark:bg-zinc-800/60 border border-gray-100 dark:border-zinc-800">
                  <span className="text-[10px] font-bold uppercase text-gray-400 block">
                    Model & Color
                  </span>
                  <span className="font-bold text-gray-900 dark:text-white mt-0.5 block">
                    {[boy.vehicleModel, boy.vehicleColor]
                      .filter(Boolean)
                      .join(" • ") || "Not provided"}
                  </span>
                </div>
                <div className="p-3.5 rounded-2xl bg-gray-50 dark:bg-zinc-800/60 border border-gray-100 dark:border-zinc-800">
                  <span className="text-[10px] font-bold uppercase text-gray-400 block">
                    Driving License Number
                  </span>
                  <span className="font-bold text-gray-900 dark:text-white uppercase tabular-nums mt-0.5 block">
                    {boy.vehicleType === "bicycle"
                      ? "Not required (Bicycle)"
                      : boy.drivingLicenseNumber || "Not provided"}
                  </span>
                </div>
                <div className="p-3.5 rounded-2xl bg-gray-50 dark:bg-zinc-800/60 border border-gray-100 dark:border-zinc-800">
                  <span className="text-[10px] font-bold uppercase text-gray-400 block">
                    DL Valid Till
                  </span>
                  <span className="font-bold text-gray-900 dark:text-white tabular-nums mt-0.5 block">
                    {boy.drivingLicenseExpiry || "Not provided"}
                  </span>
                </div>
                <div className="p-3.5 rounded-2xl bg-gray-50 dark:bg-zinc-800/60 border border-gray-100 dark:border-zinc-800">
                  <span className="text-[10px] font-bold uppercase text-gray-400 block">
                    Vehicle RC Number
                  </span>
                  <span className="font-bold text-gray-900 dark:text-white uppercase tabular-nums mt-0.5 block">
                    {boy.vehicleType === "bicycle"
                      ? "Not required (Bicycle)"
                      : boy.rcNumber || "Not provided"}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm space-y-2.5 text-xs">
                <h4 className="text-sm font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
                  <FiClock className="text-[#E23744]" />
                  Work Type & Shift Preferences
                </h4>
                <p className="text-gray-600 dark:text-zinc-300">
                  <strong>Work Type:</strong>{" "}
                  {WORK_TYPE_LABELS[boy.workType] || boy.workType || "Full-Time"}
                </p>
                <p className="text-gray-600 dark:text-zinc-300">
                  <strong>Preferred Shift:</strong>{" "}
                  {SHIFT_LABELS[boy.preferredShift] ||
                    boy.preferredShift ||
                    "Flexible"}
                </p>
                <p className="text-gray-600 dark:text-zinc-300">
                  <strong>Work Zone / City:</strong>{" "}
                  {boy.workZone || boy.city || "Not set"}
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm space-y-2.5 text-xs">
                <h4 className="text-sm font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
                  <FiNavigation className="text-indigo-500" />
                  Live GPS & Active Dispatch
                </h4>
                <p className="text-gray-600 dark:text-zinc-300 font-mono">
                  <strong>Last Coordinates:</strong>{" "}
                  {hasCoords
                    ? `${Number(coords[1]).toFixed(5)}, ${Number(coords[0]).toFixed(5)}`
                    : "Not captured yet"}
                </p>
                {boy.activeAssignment ? (
                  <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/50 text-indigo-800 dark:text-indigo-200 font-bold">
                    Currently Delivering: {boy.activeAssignment.shop?.name || "Active Order"} ({boy.activeAssignment.shop?.city || ""})
                  </div>
                ) : (
                  <p className="text-gray-500 dark:text-zinc-400">
                    No active delivery trip right now.
                  </p>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === "kyc" && (
          <motion.div
            key="delivery-kyc"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="space-y-5"
          >
            <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm space-y-4">
              <h4 className="text-sm font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
                <FiCreditCard className="text-[#E23744]" />
                Bank Account & UPI Details (Rider Payouts)
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                <div className="p-3.5 rounded-2xl bg-gray-50 dark:bg-zinc-800/60 border border-gray-100 dark:border-zinc-800">
                  <span className="text-[10px] font-bold uppercase text-gray-400 block">
                    Account Holder
                  </span>
                  <span className="font-bold text-gray-900 dark:text-white mt-0.5 block">
                    {boy.bankDetails?.accountHolderName || "Not provided"}
                  </span>
                </div>
                <div className="p-3.5 rounded-2xl bg-gray-50 dark:bg-zinc-800/60 border border-gray-100 dark:border-zinc-800">
                  <span className="text-[10px] font-bold uppercase text-gray-400 block">
                    Bank Name
                  </span>
                  <span className="font-bold text-gray-900 dark:text-white mt-0.5 block">
                    {boy.bankDetails?.bankName || "Not provided"}
                  </span>
                </div>
                <div className="p-3.5 rounded-2xl bg-gray-50 dark:bg-zinc-800/60 border border-gray-100 dark:border-zinc-800">
                  <span className="text-[10px] font-bold uppercase text-gray-400 block">
                    Account Number
                  </span>
                  <span className="font-bold text-gray-900 dark:text-white tabular-nums mt-0.5 block">
                    {boy.bankDetails?.accountNumber || "Not provided"}
                  </span>
                </div>
                <div className="p-3.5 rounded-2xl bg-gray-50 dark:bg-zinc-800/60 border border-gray-100 dark:border-zinc-800">
                  <span className="text-[10px] font-bold uppercase text-gray-400 block">
                    IFSC Code
                  </span>
                  <span className="font-bold text-gray-900 dark:text-white uppercase tabular-nums mt-0.5 block">
                    {boy.bankDetails?.ifscCode || "Not provided"}
                  </span>
                </div>
                <div className="p-3.5 rounded-2xl bg-gray-50 dark:bg-zinc-800/60 border border-gray-100 dark:border-zinc-800">
                  <span className="text-[10px] font-bold uppercase text-gray-400 block">
                    UPI ID
                  </span>
                  <span className="font-bold text-gray-900 dark:text-white mt-0.5 block truncate">
                    {boy.bankDetails?.upiId || "Not provided"}
                  </span>
                </div>
              </div>
              <DocLinkRow
                label="Cancelled Cheque / Bank Passbook"
                value={
                  boy.bankDetails?.bankName ||
                  boy.bankDetails?.ifscCode ||
                  "Bank Proof"
                }
                url={boy.deliveryDocuments?.bankDoc}
              />
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm space-y-4">
              <h4 className="text-sm font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
                <FiShield className="text-emerald-500" />
                Identity, Driving & Background KYC Documents
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <DocLinkRow
                  label="Rider Live Selfie / Profile Photo"
                  value={boy.fullName || "Rider Photo"}
                  url={boy.deliveryDocuments?.profilePhoto || boy.profilePic}
                />
                <DocLinkRow
                  label="PAN Card"
                  value={
                    boy.panNumber
                      ? `${boy.panNumber}${boy.panName ? ` • ${boy.panName}` : ""}`
                      : "Not provided"
                  }
                  url={boy.deliveryDocuments?.panDoc}
                />
                <DocLinkRow
                  label="Aadhaar Card (Front)"
                  value={boy.aadhaarNumber || "Not provided"}
                  url={boy.deliveryDocuments?.aadhaarFrontDoc}
                />
                <DocLinkRow
                  label="Aadhaar Card (Back)"
                  value={boy.aadhaarNumber ? "Back Side" : "Not provided"}
                  url={boy.deliveryDocuments?.aadhaarBackDoc}
                />
                <DocLinkRow
                  label="Driving License"
                  value={
                    boy.vehicleType === "bicycle"
                      ? "Not required (Bicycle)"
                      : boy.drivingLicenseNumber
                        ? `${boy.drivingLicenseNumber}${boy.drivingLicenseExpiry ? ` (Exp: ${boy.drivingLicenseExpiry})` : ""}`
                        : "Not provided"
                  }
                  url={boy.deliveryDocuments?.drivingLicenseDoc}
                />
                <DocLinkRow
                  label="Vehicle Registration Certificate (RC)"
                  value={
                    boy.vehicleType === "bicycle"
                      ? "Not required (Bicycle)"
                      : boy.rcNumber || boy.vehicleNumber || "Not provided"
                  }
                  url={boy.deliveryDocuments?.vehicleRcDoc}
                />
                <DocLinkRow
                  label="Vehicle Photo (With Number Plate)"
                  value={boy.vehicleNumber || boy.vehicleModel || "Vehicle Photo"}
                  url={boy.deliveryDocuments?.vehiclePhotoDoc}
                />
                <DocLinkRow
                  label="Police Verification Certificate (Optional)"
                  value={
                    boy.deliveryDocuments?.policeVerificationDoc
                      ? "PCC Attached"
                      : "Not uploaded"
                  }
                  url={boy.deliveryDocuments?.policeVerificationDoc}
                />
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === "deliveries" && (
          <motion.div
            key="delivery-trips"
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
                  placeholder="Search order ID, restaurant, customer..."
                  value={tripSearch}
                  onChange={(e) => setTripSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 rounded-xl text-xs sm:text-sm text-gray-800 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
                />
              </div>

              <div className="flex overflow-x-auto scrollbar-hide gap-1.5">
                {["all", "out for delivery", "delivered", "cancelled"].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setTripStatusFilter(st)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize whitespace-nowrap cursor-pointer transition ${
                      tripStatusFilter === st
                        ? "bg-[#E23744] text-white shadow-xs"
                        : "bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-300 hover:bg-gray-200 dark:hover:bg-zinc-700"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {filteredTrips.length > 0 ? (
              <div className="space-y-3">
                {filteredTrips.map((tr) => (
                  <div
                    key={`${tr.orderId}-${tr.shopOrderId}`}
                    className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-black text-gray-900 dark:text-white">
                          #{tr.orderId?.slice(-6).toUpperCase()}
                        </span>
                        <span className="font-bold text-[#E23744]">
                          {tr.shop?.name || "Restaurant"}
                        </span>
                        <span className="text-gray-400">
                          {tr.createdAt
                            ? new Date(tr.createdAt).toLocaleString()
                            : ""}
                        </span>
                      </div>
                      <p className="font-bold text-gray-700 dark:text-zinc-200">
                        Drop: {tr.deliveryAddress?.receiverName || tr.customer?.fullName || "Guest"}{" "}
                        ({tr.deliveryAddress?.city || tr.deliveryAddress?.streetArea || "Local"})
                      </p>
                      <p className="text-[11px] text-gray-500 dark:text-zinc-400">
                        {tr.items?.map((it) => `${it.name} × ${it.quantity}`).join(", ")} •{" "}
                        {tr.distanceKm} km
                      </p>
                    </div>

                    <div className="flex items-center gap-3 justify-between sm:justify-end shrink-0">
                      <div className="text-right">
                        <p className="font-black text-sm text-emerald-600 dark:text-emerald-400 tabular-nums">
                          +₹{tr.riderEarning}
                        </p>
                        <p className="text-[10px] uppercase text-gray-400">
                          {tr.paymentMethod} • {tr.paymentStatus}
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${
                          tr.status === "delivered"
                            ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600"
                            : tr.status === "cancelled"
                              ? "bg-rose-50 dark:bg-rose-950/40 text-rose-600"
                              : "bg-amber-50 dark:bg-amber-950/40 text-amber-600"
                        }`}
                      >
                        {tr.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-16 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 text-center text-xs text-gray-400 flex flex-col items-center gap-2">
                <FiNavigation size={22} />
                <span>
                  {trips.length === 0
                    ? "No delivery trips assigned to this partner yet."
                    : "No delivery trips match the current filter."}
                </span>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default AdminDeliveryInspector;
