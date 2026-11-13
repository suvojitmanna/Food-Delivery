import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FiClock,
  FiCheckCircle,
  FiAlertCircle,
  FiSun,
  FiMoon,
  FiX,
  FiShield,
} from "react-icons/fi";
import { MdStorefront, MdOutlineWbTwilight } from "react-icons/md";
import {
  getAvailableDates,
  getScheduleSlotsForShop,
} from "../utils/scheduleHelper";

const ScheduleSlotPicker = ({
  open,
  onClose,
  shop,
  selectedDate,
  selectedSlot,
  onSelectSlot,
}) => {
  const dates = useMemo(() => getAvailableDates(), []);
  const [activeDate, setActiveDate] = useState(
    selectedDate || dates[0]?.dateStr || new Date().toISOString().split("T")[0]
  );
  const [tempSlot, setTempSlot] = useState(selectedSlot || null);

  const shopOpenTime = shop?.openTime || "09:00";
  const shopCloseTime = shop?.closeTime || "22:00";

  const slotData = useMemo(() => {
    return getScheduleSlotsForShop({
      openTime: shopOpenTime,
      closeTime: shopCloseTime,
      targetDateStr: activeDate,
      slotInterval: 30,
    });
  }, [shopOpenTime, shopCloseTime, activeDate]);

  const groupedSlots = useMemo(() => {
    const groups = {
      Morning: [],
      Afternoon: [],
      Evening: [],
      Night: [],
    };

    slotData.slots.forEach((slot) => {
      if (groups[slot.category]) {
        groups[slot.category].push(slot);
      } else {
        groups.Afternoon.push(slot);
      }
    });

    return groups;
  }, [slotData.slots]);

  const handleConfirm = () => {
    if (!tempSlot) return;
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

  if (!open) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[1000] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs">
        <div className="fixed inset-0" onClick={onClose} />

        <motion.div
          initial={{ y: "100%", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: "100%", opacity: 0 }}
          transition={{ type: "spring", damping: 26, stiffness: 220 }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-lg bg-white dark:bg-zinc-900 rounded-t-[32px] sm:rounded-3xl border border-gray-200 dark:border-zinc-800 shadow-2xl max-h-[92vh] sm:max-h-[90vh] flex flex-col overflow-hidden"
        >
          <div className="px-4 sm:px-6 pt-4 sm:pt-5 pb-3 sm:pb-4 border-b border-gray-100 dark:border-zinc-800/80">
            <div className="w-12 h-1.5 bg-gray-300 dark:bg-zinc-700 rounded-full mx-auto mb-3 sm:hidden" />
            <div className="flex items-start justify-between gap-3 sm:gap-4">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-[#E23744] dark:text-rose-400 flex items-center justify-center shrink-0">
                  <FiClock size={20} className="sm:hidden" />
                  <FiClock size={22} className="hidden sm:block" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-extrabold text-base sm:text-lg text-gray-900 dark:text-white truncate">
                    Select Delivery Time
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-zinc-400 flex items-center gap-1 mt-0.5 truncate">
                    <MdStorefront size={13} className="text-[#E23744] shrink-0" />
                    <span className="truncate">{shop?.name || "Restaurant"}</span>
                  </p>
                </div>
              </div>

              <button
                onClick={onClose}
                className="p-1.5 sm:p-2 rounded-xl bg-gray-100 dark:bg-zinc-800 text-gray-400 hover:text-gray-700 dark:hover:text-zinc-200 transition cursor-pointer shrink-0"
              >
                <FiX size={18} />
              </button>
            </div>

            <div className="mt-3 p-2.5 sm:p-3 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-900/40 flex items-start gap-2 text-xs">
              <FiShield className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" size={14} />
              <div className="text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed">
                <span className="font-black">Timing Rule: </span>
                Today's slots start <span className="font-bold underline">1 hour after current time</span> (earliest: {slotData.earliestOneHourTime || slotData.earliestDeliveryFormatted}). Outlet timing: {slotData.openTimeFormatted} – {slotData.closeTimeFormatted}.
              </div>
            </div>
          </div>

          <div className="px-4 sm:px-6 pt-3 sm:pt-4 pb-2">
            <label className="block text-xs font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider mb-2">
              Select Delivery Date
            </label>
            <div className="flex gap-1.5 sm:gap-2">
              {dates.map((d) => (
                <button
                  key={d.dateStr}
                  onClick={() => {
                    setActiveDate(d.dateStr);
                    setTempSlot(null);
                  }}
                  className={`flex-1 py-2 sm:py-2.5 px-2 sm:px-3 rounded-2xl text-xs font-extrabold transition-all cursor-pointer flex flex-col items-center gap-0.5 ${
                    activeDate === d.dateStr
                      ? "bg-[#E23744] text-white shadow-md shadow-rose-500/20"
                      : "bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-400 hover:bg-gray-200 dark:hover:bg-zinc-700"
                  }`}
                >
                  <span className="text-[9px] sm:text-[10px] uppercase font-bold opacity-80">{d.label}</span>
                  <span className="text-[11px] sm:text-xs font-black truncate w-full text-center">{d.fullDisplay.split(",")[1]?.trim() || d.fullDisplay}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-2.5 sm:py-3 space-y-3 sm:space-y-4 overscroll-contain">
            {!slotData.hasAvailableSlots && (
              <div className="text-center py-10 text-gray-400 dark:text-zinc-500 space-y-2">
                <FiAlertCircle size={32} className="mx-auto text-amber-500" />
                <p className="font-extrabold text-sm">No slots remaining for today</p>
                <p className="text-xs">
                  All delivery slots for today have passed. Please select Tomorrow to schedule your meal!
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

              return (
                <div key={category} className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-gray-600 dark:text-zinc-300">
                    {getCategoryIcon()}
                    <span>{category} Slots</span>
                  </div>

                  <div className="grid grid-cols-1 xs:grid-cols-2 gap-1.5 sm:gap-2">
                    {slots.map((slot, sIdx) => {
                      const isSelected = tempSlot?.label === slot.label;
                      const isDisabled = slot.disabled;

                      return (
                        <button
                          key={sIdx}
                          disabled={isDisabled}
                          onClick={() => setTempSlot(slot)}
                          className={`p-2 sm:p-2.5 rounded-xl sm:rounded-2xl border text-xs font-extrabold transition-all flex items-center justify-between cursor-pointer ${
                            isSelected
                              ? "bg-rose-50 dark:bg-rose-950/40 border-[#E23744] text-[#E23744] dark:text-rose-400 shadow-xs"
                              : isDisabled
                              ? "bg-gray-50 dark:bg-zinc-800/40 border-gray-100 dark:border-zinc-800 text-gray-300 dark:text-zinc-600 cursor-not-allowed"
                              : "bg-white dark:bg-zinc-800/70 border-gray-200 dark:border-zinc-700 text-gray-800 dark:text-zinc-200 hover:border-gray-300"
                          }`}
                        >
                          <div className="text-left min-w-0 pr-1">
                            <div className="truncate">{slot.label}</div>
                            {isDisabled && (
                              <div className="text-[9px] font-normal text-gray-400 truncate">Passed</div>
                            )}
                          </div>
                          {isSelected && <FiCheckCircle size={15} className="text-[#E23744] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="p-3.5 sm:p-5 border-t border-gray-100 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-900/50 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-3">
            <div className="flex sm:flex-col items-center sm:items-start justify-between">
              <span className="text-[10px] uppercase font-bold text-gray-400 dark:text-zinc-500 block">
                Selected Window
              </span>
              <span className="text-xs font-black text-gray-900 dark:text-white">
                {tempSlot ? (
                  <span>{tempSlot.label}</span>
                ) : (
                  <span className="text-gray-400 italic">Select a slot</span>
                )}
              </span>
            </div>

            <button
              disabled={!tempSlot}
              onClick={handleConfirm}
              className="w-full sm:w-auto px-5 sm:px-6 py-2.5 sm:py-3 rounded-xl sm:rounded-2xl bg-gradient-to-r from-[#E23744] to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white font-black text-xs sm:text-sm shadow-md shadow-rose-500/25 transition active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer text-center"
            >
              Confirm Delivery Slot
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default ScheduleSlotPicker;
