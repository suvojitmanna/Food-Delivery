const toLocalDateStr = (date = new Date()) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

export const parseTimeToMinutes = (timeStr = "09:00") => {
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

export const formatMinutesTo12h = (totalMins) => {
  const normalized = ((totalMins % 1440) + 1440) % 1440;
  const h24 = Math.floor(normalized / 60);
  const mins = normalized % 60;
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 || 12;
  return `${h12.toString().padStart(2, "0")}:${mins.toString().padStart(2, "0")} ${period}`;
};

export const getDynamicLeadMinutes = (shop) => {
  const deliveryMins = Number(shop?.deliveryTime) || 30;
  return Math.max(60, deliveryMins + 30);
};

export const getShopTimingInfo = (shop) => {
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

  if (shop.isOpen === false) {
    return {
      isOpen: false,
      isCurrentlyOpen: false,
      statusText: "Closed",
      timeText: `Opens tomorrow at ${formattedOpen}`,
      nextOpenText: `Opens next day at ${formattedOpen}`,
      formattedOpen,
      formattedClose,
      isManualClose: true,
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

export const isShopCurrentlyOpen = (shop) => {
  return getShopTimingInfo(shop).isCurrentlyOpen;
};

export const getAvailableDates = (daysCount = 2) => {
  const dates = [];
  const now = new Date();

  for (let i = 0; i < daysCount; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const dateStr = toLocalDateStr(d);
    let label = "Today";
    if (i === 1) label = "Tomorrow";
    if (i >= 2) {
      label = d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
    }

    dates.push({
      dateStr,
      label,
      fullDisplay: d.toLocaleDateString("en-IN", {
        weekday: "short",
        day: "numeric",
        month: "short",
      }),
      isToday: i === 0,
    });
  }

  return dates;
};

const getSlotCategory = (startMins) => {
  const normalized = ((startMins % 1440) + 1440) % 1440;
  if (normalized >= 360 && normalized < 720) return "Morning";
  if (normalized >= 720 && normalized < 960) return "Afternoon";
  if (normalized >= 960 && normalized < 1140) return "Evening";
  return "Night";
};

export const getScheduleSlotsForShop = ({
  openTime = "09:00",
  closeTime = "22:00",
  targetDateStr,
  slotInterval = 30,
  minLeadMinutes = 60,
}) => {
  const openMins = parseTimeToMinutes(openTime);
  const rawCloseMins = parseTimeToMinutes(closeTime);
  const isOvernight = rawCloseMins <= openMins;
  const effectiveCloseMins = isOvernight ? rawCloseMins + 1440 : rawCloseMins;

  const earliestAllowedSlotStart = openMins + 30;
  const latestAllowedSlotEnd = effectiveCloseMins - 30;

  const now = new Date();
  const todayStr = toLocalDateStr(now);
  const isToday = !targetDateStr || targetDateStr === todayStr;
  const currentTotalMins = now.getHours() * 60 + now.getMinutes();

  const slots = [];
  let fastestMarked = false;

  let curStart = earliestAllowedSlotStart;
  while (curStart + slotInterval <= latestAllowedSlotEnd) {
    const curEnd = curStart + slotInterval;
    const timeSlotLabel = `${formatMinutesTo12h(curStart)} - ${formatMinutesTo12h(curEnd)}`;
    const category = getSlotCategory(curStart);

    const isPast = isToday && curStart < currentTotalMins + minLeadMinutes;
    const isFastest = !isPast && !fastestMarked;
    if (isFastest) fastestMarked = true;

    slots.push({
      startMinutes: curStart,
      endMinutes: curEnd,
      label: timeSlotLabel,
      startTime: formatMinutesTo12h(curStart),
      endTime: formatMinutesTo12h(curEnd),
      category,
      isFastest,
      isFull: false,
      disabled: isPast,
      reason: isPast ? `Requires at least ${minLeadMinutes} mins advance scheduling` : null,
    });

    curStart += slotInterval;
  }

  const leadRoundedMins = Math.ceil((currentTotalMins + minLeadMinutes) / slotInterval) * slotInterval;
  const firstAvailable = slots.find((s) => !s.disabled);

  return {
    openTimeFormatted: formatMinutesTo12h(openMins),
    closeTimeFormatted: formatMinutesTo12h(rawCloseMins),
    earliestDeliveryFormatted: formatMinutesTo12h(earliestAllowedSlotStart),
    latestDeliveryFormatted: formatMinutesTo12h(latestAllowedSlotEnd),
    earliestOneHourTime: firstAvailable
      ? firstAvailable.startTime
      : formatMinutesTo12h(Math.max(earliestAllowedSlotStart, leadRoundedMins)),
    minLeadMinutes,
    slots,
    availableSlots: slots.filter((s) => !s.disabled),
    hasAvailableSlots: slots.some((s) => !s.disabled),
  };
};

export const isScheduleSlotAvailable = ({
  selectedSchedule,
  openTime = "09:00",
  closeTime = "22:00",
  minLeadMinutes = 60,
}) => {
  if (!selectedSchedule || !selectedSchedule.timeSlot) {
    return {
      available: false,
      reason: "No delivery slot selected.",
    };
  }

  const now = new Date();
  const todayStr = toLocalDateStr(now);
  const targetDateStr = selectedSchedule.dateStr;

  if (targetDateStr && targetDateStr < todayStr) {
    return {
      available: false,
      reason: "This delivery date has already passed. Please select an available delivery slot.",
    };
  }

  const isToday =
    !targetDateStr ||
    targetDateStr === todayStr ||
    selectedSchedule.dateLabel?.toLowerCase() === "today";

  const times = selectedSchedule.timeSlot.split("-").map((s) => s.trim());
  if (times.length < 2) {
    return {
      available: false,
      reason: "Invalid delivery time slot format.",
    };
  }

  const openMins = parseTimeToMinutes(openTime);
  const rawCloseMins = parseTimeToMinutes(closeTime);
  const isOvernight = rawCloseMins <= openMins;
  const effectiveCloseMins = isOvernight ? rawCloseMins + 1440 : rawCloseMins;

  let slotStartMin = parseTimeToMinutes(times[0]);
  let slotEndMin = parseTimeToMinutes(times[1]);
  if (isOvernight && slotStartMin < openMins) {
    slotStartMin += 1440;
  }
  if (slotEndMin <= slotStartMin) {
    slotEndMin += 1440;
  }

  const currentTotalMins = now.getHours() * 60 + now.getMinutes();

  if (isToday) {
    if (currentTotalMins >= slotStartMin) {
      return {
        available: false,
        reason: `This schedule slot (${selectedSchedule.timeSlot}) has already passed and is no longer available. Please select a later delivery time.`,
      };
    }

    if (slotStartMin < currentTotalMins + minLeadMinutes) {
      return {
        available: false,
        reason: `This schedule slot (${selectedSchedule.timeSlot}) is no longer available as scheduled orders require at least ${minLeadMinutes} mins advance notice. Please select a later delivery time.`,
      };
    }
  }

  const earliestAllowedSlotStart = openMins + 30;
  const latestAllowedSlotEnd = effectiveCloseMins - 30;

  if (slotStartMin < earliestAllowedSlotStart) {
    return {
      available: false,
      reason: `Scheduled delivery must start at least 30 minutes after shop opening (${formatMinutesTo12h(earliestAllowedSlotStart)}).`,
    };
  }

  if (slotEndMin > latestAllowedSlotEnd) {
    return {
      available: false,
      reason: `Scheduled delivery must end at least 30 minutes before shop closing (${formatMinutesTo12h(latestAllowedSlotEnd)}).`,
    };
  }

  return {
    available: true,
  };
};
