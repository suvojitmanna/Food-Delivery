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
          className="relative w-full max-w-lg bg-white dark:bg-zinc-900 rounded-t-[32px] sm:rounded-3xl border border-gray-200 dark:border-zinc-800 shadow-2xl max-h-[90vh] flex flex-col overflow-hidden"
        >
          <div className="px-6 pt-5 pb-4 border-b border-gray-100 dark:border-zinc-800/80">
            <div className="w-12 h-1.5 bg-gray-300 dark:bg-zinc-700 rounded-full mx-auto mb-3 sm:hidden" />
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-[#E23744] dark:text-rose-400 flex items-center justify-center shrink-0">
                  <FiClock size={22} />
                </div>
                <div>
                  <h3 className="font-extrabold text-base sm:text-lg text-gray-900 dark:text-white">
                    Schedule for Later
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-zinc-400 flex items-center gap-1 mt-0.5">
                    <MdStorefront size={13} className="text-[#E23744]" />
                    <span>{shop?.name || "Restaurant"}</span>
                  </p>
                </div>
              </div>

              <button
                onClick={onClose}
                className="p-2 rounded-xl bg-gray-100 dark:bg-zinc-800 text-gray-400 hover:text-gray-700 dark:hover:text-zinc-200 transition cursor-pointer"
              >
                <FiX size={18} />
              </button>
            </div>

            <div className="mt-3.5 p-3 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-900/40 flex items-start gap-2.5 text-xs">
              <FiShield className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" size={15} />
              <div className="text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed">
                <span className="font-black">Timing Rule: </span>
                Slots open <span className="font-bold underline">30 mins after opening</span> (
                {slotData.earliestDeliveryFormatted}) and end{" "}
                <span className="font-bold underline">30 mins before closing</span> (
                {slotData.latestDeliveryFormatted}). Outlet timing: {slotData.openTimeFormatted} -{" "}
                {slotData.closeTimeFormatted}.
              </div>
            </div>
          </div>

          <div className="px-6 pt-4 pb-2">
            <label className="block text-xs font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider mb-2">
              Select Delivery Date
            </label>
            <div className="flex gap-2">
              {dates.map((d) => (
                <button
                  key={d.dateStr}
                  onClick={() => {
                    setActiveDate(d.dateStr);
                    setTempSlot(null);
                  }}
                  className={`flex-1 py-2.5 px-3 rounded-2xl text-xs font-extrabold transition-all cursor-pointer flex flex-col items-center gap-0.5 ${
                    activeDate === d.dateStr
                      ? "bg-[#E23744] text-white shadow-md shadow-rose-500/20"
                      : "bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-400 hover:bg-gray-200 dark:hover:bg-zinc-700"
                  }`}
                >
                  <span className="text-[10px] uppercase font-bold opacity-80">{d.label}</span>
                  <span className="text-xs font-black">{d.fullDisplay.split(",")[1]?.trim()}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-3 space-y-4 overscroll-contain">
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

                  <div className="grid grid-cols-2 gap-2">
                    {slots.map((slot, sIdx) => {
                      const isSelected = tempSlot?.label === slot.label;
                      const isDisabled = slot.disabled;

                      return (
                        <button
                          key={sIdx}
                          disabled={isDisabled}
                          onClick={() => setTempSlot(slot)}
                          className={`p-3 rounded-2xl border text-xs font-extrabold transition-all flex items-center justify-between cursor-pointer ${
                            isSelected
                              ? "bg-rose-50 dark:bg-rose-950/40 border-[#E23744] text-[#E23744] dark:text-rose-400 shadow-xs"
                              : isDisabled
                              ? "bg-gray-50 dark:bg-zinc-800/40 border-gray-100 dark:border-zinc-800 text-gray-300 dark:text-zinc-600 cursor-not-allowed"
                              : "bg-white dark:bg-zinc-800/70 border-gray-200 dark:border-zinc-700 text-gray-800 dark:text-zinc-200 hover:border-gray-300"
                          }`}
                        >
                          <div className="text-left">
                            <div>{slot.label}</div>
                            {isDisabled && (
                              <div className="text-[9px] font-normal text-gray-400">Passed</div>
                            )}
                          </div>
                          {isSelected && <FiCheckCircle size={15} className="text-[#E23744]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="p-4 sm:p-5 border-t border-gray-100 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-900/50 flex items-center justify-between gap-3">
            <div>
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
              className="px-6 py-3 rounded-2xl bg-gradient-to-r from-[#E23744] to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white font-black text-xs sm:text-sm shadow-md shadow-rose-500/25 transition active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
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
