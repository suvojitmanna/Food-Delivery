import { useState, useMemo, useEffect } from "react";
import { createPortal } from "react-dom";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";
import {
  FiClock,
  FiCheckCircle,
  FiAlertCircle,
  FiSun,
  FiMoon,
  FiX,
  FiShield,
  FiZap,
} from "react-icons/fi";
import { MdStorefront, MdOutlineWbTwilight } from "react-icons/md";
import { serverUrl } from "../config";
import {
  getAvailableDates,
  getDynamicLeadMinutes,
  getScheduleSlotsForShop,
} from "../utils/scheduleHelper";

const ScheduleSlotPickerModal = ({
  onClose,
  shop,
  selectedDate,
  selectedSlot,
  onSelectSlot,
}) => {
  const dates = useMemo(() => getAvailableDates(2), []);
  const shopOpenTime = shop?.openTime || "09:00";
  const shopCloseTime = shop?.closeTime || "22:00";
  const dynamicLeadMinutes = useMemo(() => getDynamicLeadMinutes(shop), [shop]);

  const todayHasSlots = useMemo(() => {
    const todayStr = dates[0]?.dateStr;
    return getScheduleSlotsForShop({
      openTime: shopOpenTime,
      closeTime: shopCloseTime,
      targetDateStr: todayStr,
      slotInterval: 30,
      minLeadMinutes: dynamicLeadMinutes,
    }).hasAvailableSlots;
  }, [dates, shopOpenTime, shopCloseTime, dynamicLeadMinutes]);

  const initialDate = useMemo(() => {
    if (selectedDate && dates.some((d) => d.dateStr === selectedDate)) {
      if (selectedDate === dates[0]?.dateStr && !todayHasSlots && dates[1]) {
        return dates[1].dateStr;
      }
      return selectedDate;
    }
    if (!todayHasSlots && dates.length > 1) {
      return dates[1].dateStr;
    }
    return dates[0]?.dateStr || "";
  }, [selectedDate, todayHasSlots, dates]);

  const [activeDate, setActiveDate] = useState(initialDate);
  const [tempSlot, setTempSlot] = useState(selectedSlot || null);
  const [remoteSlotState, setRemoteSlotState] = useState(null);

  const remoteRequestKey = shop?._id && activeDate ? `${shop._id}:${activeDate}` : "";

  useEffect(() => {
    if (!shop?._id || !activeDate) {
      return;
    }

    let cancelled = false;
    const activeDateObj = dates.find((d) => d.dateStr === activeDate);
    const requestKey = `${shop._id}:${activeDate}`;

    axios
      .get(`${serverUrl}/api/order/schedule-slots/${shop._id}`, {
        params: {
          date: activeDate,
          dateLabel: activeDateObj?.fullDisplay || "",
        },
      })
      .then((res) => {
        if (!cancelled && res.data?.success) {
          setRemoteSlotState({ key: requestKey, data: res.data });
        }
      })
      .catch(() => {
        if (!cancelled) setRemoteSlotState(null);
      });

    return () => {
      cancelled = true;
    };
  }, [shop?._id, activeDate, dates]);

  const remoteSlotData =
    remoteSlotState && remoteSlotState.key === remoteRequestKey
      ? remoteSlotState.data
      : null;

  const localSlotData = useMemo(() => {
    return getScheduleSlotsForShop({
      openTime: shopOpenTime,
      closeTime: shopCloseTime,
      targetDateStr: activeDate,
      slotInterval: 30,
      minLeadMinutes: dynamicLeadMinutes,
    });
  }, [shopOpenTime, shopCloseTime, activeDate, dynamicLeadMinutes]);

  const slotData = useMemo(() => {
    if (!remoteSlotData || !Array.isArray(remoteSlotData.slots)) {
      return localSlotData;
    }
    const remoteByLabel = new Map(remoteSlotData.slots.map((s) => [s.label, s]));
    const mergedSlots = localSlotData.slots.map((slot) => {
      const remote = remoteByLabel.get(slot.label);
      if (!remote) return slot;
      const disabled = slot.disabled || remote.isFull;
      return {
        ...slot,
        isFull: Boolean(remote.isFull),
        bookedCount: remote.bookedCount || 0,
        disabled,
        reason: remote.isFull ? "Slot full" : slot.reason,
      };
    });

    const fastestIdx = mergedSlots.findIndex((slot) => !slot.disabled);
    const finalSlots = mergedSlots.map((slot, idx) => ({
      ...slot,
      isFastest: idx === fastestIdx,
    }));

    const firstAvailable = finalSlots.find((s) => !s.disabled);

    return {
      ...localSlotData,
      slots: finalSlots,
      availableSlots: finalSlots.filter((s) => !s.disabled),
      hasAvailableSlots: finalSlots.some((s) => !s.disabled),
      earliestOneHourTime: firstAvailable
        ? firstAvailable.startTime
        : localSlotData.earliestOneHourTime,
    };
  }, [localSlotData, remoteSlotData]);

  const groupedSlots = useMemo(() => {
    const groups = {
      Morning: [],
      Afternoon: [],
      Evening: [],
      Night: [],
    };

    const visibleSlots = slotData.slots.filter((slot) => !slot.disabled || slot.isFull);

    visibleSlots.forEach((slot) => {
      if (groups[slot.category]) {
        groups[slot.category].push(slot);
      } else {
        groups.Afternoon.push(slot);
      }
    });

    return groups;
  }, [slotData.slots]);

  const handleConfirm = () => {
    if (!tempSlot || tempSlot.disabled) return;
    const dateObj = dates.find((d) => d.dateStr === activeDate) || dates[0];
    onSelectSlot({
      dateStr: activeDate,
      dateLabel: dateObj.fullDisplay,
      timeSlot: tempSlot.label,
      startTime: tempSlot.startTime,
      endTime: tempSlot.endTime,
    });
    onClose();
  };

  const modalContent = (
    <AnimatePresence>
      <div className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-xs">
        <div className="fixed inset-0" onClick={onClose} />

        <motion.div
          initial={{ y: "100%", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: "100%", opacity: 0 }}
          transition={{ type: "spring", damping: 26, stiffness: 220 }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-lg bg-white dark:bg-black rounded-t-[32px] sm:rounded-3xl border border-gray-200/80 dark:border-zinc-800 shadow-2xl max-h-[92vh] sm:max-h-[90vh] flex flex-col overflow-hidden z-10"
        >
          <div className="px-4 sm:px-6 pt-4 sm:pt-5 pb-3 sm:pb-4 border-b border-gray-100 dark:border-zinc-800/80 bg-white/50 dark:bg-black/50">
            <div className="w-12 h-1.5 bg-gray-300 dark:bg-zinc-700/80 rounded-full mx-auto mb-3 sm:hidden" />
            <div className="flex items-start justify-between gap-3 sm:gap-4">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-rose-50 dark:bg-rose-500/10 border border-rose-100 dark:border-rose-500/20 text-[#E23744] dark:text-rose-400 flex items-center justify-center shrink-0">
                  <FiClock size={20} className="sm:hidden" />
                  <FiClock size={22} className="hidden sm:block" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-black text-base sm:text-lg text-gray-900 dark:text-white tracking-tight truncate">
                    Schedule delivery
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-zinc-400 flex items-center gap-1.5 mt-0.5 truncate">
                    <MdStorefront size={13} className="text-[#E23744] dark:text-rose-400 shrink-0" />
                    <span className="truncate font-medium">{shop?.name || "Restaurant"}</span>
                  </p>
                </div>
              </div>

              <button
                onClick={onClose}
                className="p-1.5 sm:p-2 rounded-xl bg-gray-100 dark:bg-zinc-800/80 hover:bg-gray-200 dark:hover:bg-zinc-700 text-gray-400 hover:text-gray-700 dark:text-zinc-400 dark:hover:text-white border border-transparent dark:border-zinc-700/60 transition cursor-pointer shrink-0"
              >
                <FiX size={18} />
              </button>
            </div>

            <div className="mt-3 p-3 rounded-2xl bg-amber-500/10 dark:bg-amber-500/[0.08] border border-amber-500/25 flex items-start gap-2.5 text-xs">
              <div className="p-1 rounded-lg bg-amber-500/15 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5">
                <FiShield size={14} />
              </div>
              <div className="text-[11px] sm:text-xs text-amber-900 dark:text-amber-200/95 leading-relaxed min-w-0">
                <span className="font-black text-amber-900 dark:text-amber-300">Dynamic Timetable: </span>
                30-min slots generated from kitchen prep + delivery time ({dynamicLeadMinutes} min lead).
                {slotData.hasAvailableSlots && (
                  <>
                    {" "}Earliest slot:{" "}
                    <span className="font-bold text-amber-950 dark:text-amber-100">
                      {slotData.earliestOneHourTime}
                    </span>
                    .
                  </>
                )}
                <span className="block text-[10px] sm:text-[11px] text-amber-800/80 dark:text-amber-300/80 mt-0.5 font-medium">
                  Outlet timing: {slotData.openTimeFormatted} – {slotData.closeTimeFormatted}
                </span>
              </div>
            </div>
          </div>

          <div className="px-4 sm:px-6 pt-3.5 sm:pt-4 pb-2">
            <div className="flex items-center justify-between mb-2">
              <label className="text-[11px] sm:text-xs font-black text-gray-500 dark:text-zinc-400 uppercase tracking-wider">
                Select Delivery Date
              </label>
              <span className="text-[10px] font-bold text-gray-400 dark:text-zinc-500">
                Today & Tomorrow
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {dates.map((d, idx) => {
                const topLabel = idx === 0 ? "TODAY" : "TOMORROW";
                const dateText = d.fullDisplay.includes(",")
                  ? d.fullDisplay.split(",")[1]?.trim()
                  : d.fullDisplay;
                const isSelected = activeDate === d.dateStr;
                const isDisabledTab = idx === 0 && !todayHasSlots;

                return (
                  <button
                    key={d.dateStr}
                    type="button"
                    disabled={isDisabledTab}
                    onClick={() => {
                      setActiveDate(d.dateStr);
                      setTempSlot(null);
                    }}
                    className={`py-2.5 sm:py-3 px-3 rounded-2xl text-xs font-extrabold transition-all flex flex-col items-center justify-center gap-0.5 border ${
                      isDisabledTab
                        ? "bg-gray-100/70 dark:bg-zinc-900/60 border-gray-200/70 dark:border-zinc-800 text-gray-400 dark:text-zinc-600 cursor-not-allowed opacity-60"
                        : isSelected
                          ? "bg-gradient-to-r from-[#E23744] to-rose-600 border-[#E23744] text-white shadow-lg shadow-rose-500/25 ring-2 ring-[#E23744]/30 cursor-pointer"
                          : "bg-gray-50 dark:bg-zinc-800/60 border-gray-200 dark:border-zinc-700/80 text-gray-700 dark:text-zinc-200 hover:border-gray-300 dark:hover:border-zinc-600 hover:bg-gray-100/70 dark:hover:bg-zinc-800 cursor-pointer"
                    }`}
                  >
                    <span
                      className={`text-[10px] uppercase font-black tracking-wider truncate w-full text-center ${
                        isSelected ? "text-white" : "text-gray-400 dark:text-zinc-400"
                      }`}
                    >
                      {topLabel}
                    </span>
                    <span
                      className={`text-xs sm:text-sm font-black truncate w-full text-center mt-0.5 ${
                        isSelected ? "text-white" : "text-gray-900 dark:text-zinc-100"
                      }`}
                    >
                      {isDisabledTab ? "No slots left" : dateText}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-2.5 sm:py-3 space-y-3.5 sm:space-y-4 overscroll-contain">
            {!slotData.hasAvailableSlots && (
              <div className="text-center py-10 px-4 rounded-2xl bg-gray-50/60 dark:bg-zinc-800/30 border border-dashed border-gray-200 dark:border-zinc-800 text-gray-400 dark:text-zinc-400 space-y-2">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center mx-auto">
                  <FiAlertCircle size={26} />
                </div>
                <p className="font-extrabold text-sm text-gray-800 dark:text-zinc-200">
                  No slots remaining for this day
                </p>
                <p className="text-xs text-gray-500 dark:text-zinc-400 max-w-xs mx-auto">
                  All delivery slots have passed or reached capacity. Please select Tomorrow to schedule your meal.
                </p>
              </div>
            )}

            {Object.entries(groupedSlots).map(([category, slots]) => {
              if (slots.length === 0) return null;

              const getCategoryIcon = () => {
                if (category === "Morning") return <FiSun size={14} className="text-amber-500" />;
                if (category === "Afternoon") return <FiSun size={14} className="text-orange-500" />;
                if (category === "Evening") return <MdOutlineWbTwilight size={16} className="text-rose-500" />;
                return <FiMoon size={14} className="text-indigo-400" />;
              };

              const availableCount = slots.filter((s) => !s.disabled).length;

              return (
                <div key={category} className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-gray-700 dark:text-zinc-200 px-0.5">
                    <div className="flex items-center gap-1.5 font-black">
                      {getCategoryIcon()}
                      <span>{category} Slots</span>
                    </div>
                    <span className="text-[10px] text-gray-500 dark:text-zinc-400 font-bold px-2 py-0.5 rounded-full bg-gray-100 dark:bg-zinc-800/80 border border-gray-200/50 dark:border-zinc-700/60">
                      {availableCount} available
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
                    {slots.map((slot, sIdx) => {
                      const isSelected = tempSlot?.label === slot.label && !slot.disabled;

                      return (
                        <button
                          key={sIdx}
                          type="button"
                          disabled={slot.disabled}
                          onClick={() => setTempSlot(slot)}
                          className={`p-2.5 sm:p-3 rounded-2xl border text-xs font-extrabold transition-all flex items-center justify-between ${
                            slot.disabled
                              ? "bg-gray-100/70 dark:bg-zinc-900/50 border-gray-200 dark:border-zinc-800 text-gray-400 dark:text-zinc-600 cursor-not-allowed opacity-65"
                              : isSelected
                                ? "bg-rose-50 dark:bg-rose-500/15 border-2 border-[#E23744] dark:border-rose-500 text-[#E23744] dark:text-rose-300 ring-2 ring-[#E23744]/20 shadow-md shadow-rose-500/10 cursor-pointer"
                                : "bg-white dark:bg-zinc-800/60 border-gray-200 dark:border-zinc-700/80 text-gray-800 dark:text-zinc-200 hover:border-[#E23744] dark:hover:border-zinc-500 hover:bg-gray-50/80 dark:hover:bg-zinc-800 hover:shadow-xs cursor-pointer"
                          }`}
                        >
                          <div className="text-left min-w-0 pr-1 flex-1">
                            <div
                              className={`truncate font-black ${
                                slot.disabled
                                  ? "text-gray-400 dark:text-zinc-500 line-through"
                                  : isSelected
                                    ? "text-[#E23744] dark:text-rose-200"
                                    : "text-gray-800 dark:text-zinc-100"
                              }`}
                            >
                              {slot.label}
                            </div>
                            {slot.isFastest && !slot.disabled && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                                <FiZap size={10} /> Earliest
                              </span>
                            )}
                            {slot.isFull && (
                              <span className="block text-[10px] font-bold text-rose-500 dark:text-rose-400 mt-0.5">
                                Slot full
                              </span>
                            )}
                          </div>
                          {isSelected && <FiCheckCircle size={17} className="text-[#E23744] dark:text-rose-400 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="p-3.5 sm:p-5 border-t border-gray-100 dark:border-zinc-800/90 bg-gray-50/80 dark:bg-zinc-900/95 backdrop-blur-md flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex sm:flex-col items-center sm:items-start justify-between min-w-0">
              <span className="text-[10px] uppercase font-black text-gray-400 dark:text-zinc-400 tracking-wider block">
                Selected Window
              </span>
              <div className="mt-0.5">
                {tempSlot ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200/80 dark:border-rose-500/25 text-[#E23744] dark:text-rose-400 font-extrabold text-xs sm:text-sm">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0"></span>
                    <span className="truncate">{tempSlot.label}</span>
                  </span>
                ) : (
                  <span className="text-xs font-semibold text-gray-400 dark:text-zinc-500 italic">
                    Select a slot above
                  </span>
                )}
              </div>
            </div>

            <button
              disabled={!tempSlot || tempSlot.disabled}
              onClick={handleConfirm}
              className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-gradient-to-r from-[#E23744] to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white font-black text-xs sm:text-sm shadow-lg shadow-rose-500/25 transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer text-center"
            >
              Confirm Delivery Slot →
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );

  return typeof document !== "undefined"
    ? createPortal(modalContent, document.body)
    : modalContent;
};

const ScheduleSlotPicker = ({
  open,
  onClose,
  shop,
  selectedDate,
  selectedSlot,
  onSelectSlot,
}) => {
  if (!open) return null;
  return (
    <ScheduleSlotPickerModal
      onClose={onClose}
      shop={shop}
      selectedDate={selectedDate}
      selectedSlot={selectedSlot}
      onSelectSlot={onSelectSlot}
    />
  );
};

export default ScheduleSlotPicker;
