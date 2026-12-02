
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
  const weekdayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const todayShort = weekdayNames[now.getDay()];

  if (shop.isOpen === false) {
    return {
      isOpen: false,
      isCurrentlyOpen: false,
      statusText: "Closed",
      timeText: `Manually closed • ${formattedOpen} – ${formattedClose}`,
      nextOpenText: `Opens next day at ${formattedOpen}`,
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
