
const parseTimeToMinutes = (timeStr = "09:00") => {
  if (!timeStr) return 540;
  const isPM = /pm/i.test(timeStr);
  const isAM = /am/i.test(timeStr);
  const clean = timeStr.replace(/(am|pm)/i, "").trim();
  const parts = clean.split(":").map(Number);
  let h = parts[0] || 0;
  const m = parts[1] || 0;
  if (isPM && h < 12) h += 12;
  if (isAM && h === 12) h = 0;
  return h * 60 + m;
};

const formatMinutesTo12h = (totalMins) => {
  const h24 = Math.floor(totalMins / 60) % 24;
  const mins = totalMins % 60;
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 || 12;
  return `${h12.toString().padStart(2, "0")}:${mins.toString().padStart(2, "0")} ${period}`;
};

const getShopTimingInfo = (shop) => {
  if (!shop) {
    return {
      isOpen: false,
      isCurrentlyOpen: false,
      statusText: "Closed",
      timeText: "Currently closed",
      nextOpenText: "Opens soon",
      formattedOpen: "9:00 AM",
      formattedClose: "10:00 PM",
      isManualClose: false,
    };
  }

  const openTimeRaw = shop.openTime || "09:00";
  const closeTimeRaw = shop.closeTime || "22:00";
  const openMins = parseTimeToMinutes(openTimeRaw);
  const closeMins = parseTimeToMinutes(closeTimeRaw);

  const formattedOpen = formatMinutesTo12h(openMins).replace(/^0/, "");
  const formattedClose = formatMinutesTo12h(closeMins).replace(/^0/, "");

  const now = new Date();
  const currentMins = now.getHours() * 60 + now.getMinutes();
  const weekdayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const todayShort = weekdayNames[now.getDay()];

  if (shop.isOpen === false) {
    return {
      isOpen: false,
      isCurrentlyOpen: false,
      statusText: "Closed",
      timeText: `Manually closed • ${formattedOpen} – ${formattedClose}`,
      nextOpenText: `Opens tomorrow at ${formattedOpen}`,
      formattedOpen,
      formattedClose,
      isManualClose: true,
    };
  }

  if (
    Array.isArray(shop.openDays) &&
    shop.openDays.length > 0 &&
    !shop.openDays.some(
      (d) => String(d).trim().slice(0, 3).toLowerCase() === todayShort.toLowerCase()
    )
  ) {
    return {
      isOpen: false,
      isCurrentlyOpen: false,
      statusText: "Closed",
      timeText: `Closed on ${todayShort} • ${formattedOpen} – ${formattedClose}`,
      nextOpenText: `Opens next open day at ${formattedOpen}`,
      formattedOpen,
      formattedClose,
      isManualClose: false,
    };
  }

  let isCurrentlyOpen;
  let timeText;
  let nextOpenText;

  if (openMins < closeMins) {
    if (currentMins >= openMins && currentMins < closeMins) {
      isCurrentlyOpen = true;
      timeText = `Closes at ${formattedClose}`;
      nextOpenText = `Closes at ${formattedClose}`;
    } else if (currentMins < openMins) {
      isCurrentlyOpen = false;
      timeText = `Opens today at ${formattedOpen}`;
      nextOpenText = `Opens today at ${formattedOpen}`;
    } else {
      isCurrentlyOpen = false;
      timeText = `Opens tomorrow at ${formattedOpen}`;
      nextOpenText = `Opens next day at ${formattedOpen}`;
    }
  } else {
    if (currentMins >= openMins || currentMins < closeMins) {
      isCurrentlyOpen = true;
      timeText = `Closes at ${formattedClose}`;
      nextOpenText = `Closes at ${formattedClose}`;
    } else {
      isCurrentlyOpen = false;
      timeText = `Opens today at ${formattedOpen}`;
      nextOpenText = `Opens today at ${formattedOpen}`;
    }
  }

  return {
    isOpen: isCurrentlyOpen,
    isCurrentlyOpen,
    statusText: isCurrentlyOpen ? "Open now" : "Closed",
    timeText,
    nextOpenText,
    formattedOpen,
    formattedClose,
    isManualClose: false,
  };
};

export const getAdminShopStatusMeta = (shop) => {
  if (!shop) {
    return {
      isVerified: false,
      isCurrentlyOpen: false,
      isManualClose: false,
      shortLabel: "No Shop",
      verifiedLabel: "No Shop",
      inspectorLabel: "No Shop",
      timingLabel: "",
      timing: getShopTimingInfo(null),
      dotClass: "bg-slate-400",
      badgeClass: "bg-gray-100 dark:bg-zinc-800 text-gray-400",
      pillClass:
        "bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 border-slate-200 dark:border-zinc-700",
    };
  }

  const timing = getShopTimingInfo(shop);
  const hoursRange = `${timing.formattedOpen} – ${timing.formattedClose}`;

  if (shop.onboardingStatus === "under_review") {
    return {
      isVerified: false,
      isCurrentlyOpen: false,
      isManualClose: false,
      shortLabel: "Pending",
      verifiedLabel: "Pending Verify",
      inspectorLabel: "Pending Review",
      timingLabel: `${hoursRange} • Awaiting verification`,
      timing,
      dotClass: "bg-amber-500",
      badgeClass: "bg-amber-50 dark:bg-amber-950/40 text-amber-600",
      pillClass:
        "bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60",
    };
  }

  if (shop.onboardingStatus === "rejected") {
    return {
      isVerified: false,
      isCurrentlyOpen: false,
      isManualClose: false,
      shortLabel: "Rejected",
      verifiedLabel: "Rejected",
      inspectorLabel: "Rejected",
      timingLabel: `${hoursRange} • Verification rejected`,
      timing,
      dotClass: "bg-rose-500",
      badgeClass: "bg-rose-50 dark:bg-rose-950/40 text-rose-600",
      pillClass:
        "bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60",
    };
  }

  if (shop.onboardingStatus === "draft") {
    return {
      isVerified: false,
      isCurrentlyOpen: false,
      isManualClose: false,
      shortLabel: "Draft",
      verifiedLabel: "Draft",
      inspectorLabel: "Draft",
      timingLabel: `${hoursRange} • Draft`,
      timing,
      dotClass: "bg-slate-400",
      badgeClass: "bg-gray-100 dark:bg-zinc-800 text-gray-500",
      pillClass:
        "bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 border-slate-200 dark:border-zinc-700",
    };
  }

  if (timing.isCurrentlyOpen) {
    return {
      isVerified: true,
      isCurrentlyOpen: true,
      isManualClose: false,
      shortLabel: "Open",
      verifiedLabel: "Verified • Open",
      inspectorLabel: "Currently Open",
      timingLabel: `${hoursRange} • ${timing.timeText}`,
      timing,
      dotClass: "bg-emerald-500",
      badgeClass: "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600",
      pillClass:
        "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60",
    };
  }

  return {
    isVerified: true,
    isCurrentlyOpen: false,
    isManualClose: timing.isManualClose,
    shortLabel: "Closed",
    verifiedLabel: timing.isManualClose
      ? "Verified • Closed (Manual)"
      : "Verified • Closed",
    inspectorLabel: timing.isManualClose
      ? "Currently Closed (Manual)"
      : "Currently Closed (Hours)",
    timingLabel: `${hoursRange} • ${timing.timeText}`,
    timing,
    dotClass: "bg-rose-500",
    badgeClass: "bg-rose-50 dark:bg-rose-950/40 text-rose-600",
    pillClass:
      "bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60",
  };
};
