import { useState, useMemo, useEffect } from "react";
import { FiClock, FiZap, FiCalendar, FiAlertCircle, FiChevronRight } from "react-icons/fi";
import { MdOutlineDeliveryDining } from "react-icons/md";
import ScheduleSlotPicker from "./ScheduleSlotPicker";
import { isScheduleSlotAvailable, isShopCurrentlyOpen, getDynamicLeadMinutes } from "../utils/scheduleHelper";
import { glassToast } from "../config";

const DeliveryModeCard = ({
  shop,
  deliveryMode = "now",
  setDeliveryMode,
  selectedSchedule,
  setSelectedSchedule,
}) => {
  const [showPicker, setShowPicker] = useState(false);
  const isShopOpenNow = isShopCurrentlyOpen(shop);

  useEffect(() => {
    if (!isShopOpenNow && deliveryMode === "now") {
      setDeliveryMode("schedule");
    }
  }, [isShopOpenNow, deliveryMode, setDeliveryMode]);

  const openTime = shop?.openTime || "09:00";
  const closeTime = shop?.closeTime || "22:00";

  const availability = useMemo(() => {
    if (!selectedSchedule) return { available: true };
    return isScheduleSlotAvailable({
      selectedSchedule,
      openTime,
      closeTime,
      minLeadMinutes: getDynamicLeadMinutes(shop),
    });
  }, [selectedSchedule, openTime, closeTime, shop]);

  return (
    <>
      <div className="bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-2xl sm:rounded-3xl p-4 sm:p-5 shadow-sm space-y-3.5 transition-colors">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-[#E23744]">
              <MdOutlineDeliveryDining size={18} />
            </span>
            <span className="font-extrabold text-sm text-gray-900 dark:text-white">
              Delivery Preference
            </span>
          </div>

          <span className="text-[11px] font-bold text-gray-400 dark:text-zinc-500">
            Vingo Express
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              if (!isShopOpenNow) {
                glassToast(
                  `⚠️ ${shop?.name || "Restaurant"} is currently closed. Please choose Schedule for Later or Next Day Order.`,
                  "error"
                );
                return;
              }
              setDeliveryMode("now");
            }}
            disabled={!isShopOpenNow}
            className={`p-3 rounded-2xl border text-left transition-all flex flex-col justify-between min-h-[74px] ${
              !isShopOpenNow
                ? "border-gray-200 dark:border-zinc-800 bg-gray-100/60 dark:bg-zinc-800/20 text-gray-400 dark:text-zinc-600 cursor-not-allowed opacity-60"
                : deliveryMode === "now"
                ? "border-[#E23744] bg-rose-50/50 dark:bg-rose-950/30 text-gray-900 dark:text-white shadow-xs cursor-pointer"
                : "border-gray-200 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-800/40 text-gray-600 dark:text-zinc-400 hover:border-gray-300 cursor-pointer"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-black text-xs sm:text-sm flex items-center gap-1.5 text-gray-900 dark:text-white">
                <FiZap className="text-amber-500 shrink-0" size={15} />
                {!isShopOpenNow ? "Closed Now" : "Deliver Now"}
              </span>
              <div
                className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${deliveryMode === "now" && isShopOpenNow
                  ? "border-[#E23744] bg-[#E23744]"
                  : "border-gray-300 dark:border-zinc-600"
                  }`}
              >
                {deliveryMode === "now" && isShopOpenNow && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
              </div>
            </div>
            <p className="text-[11px] text-gray-500 dark:text-zinc-400 font-medium">
              {!isShopOpenNow ? "Closed for instant delivery" : `Standard • ~${shop?.deliveryTime || "30-40"} mins`}
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setDeliveryMode("schedule");
              if (!selectedSchedule || !availability.available) {
                setShowPicker(true);
              }
            }}
            className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between min-h-[74px] ${deliveryMode === "schedule"
              ? "border-[#E23744] bg-rose-50/50 dark:bg-rose-950/30 text-gray-900 dark:text-white shadow-xs"
              : "border-gray-200 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-800/40 text-gray-600 dark:text-zinc-400 hover:border-gray-300"
              }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-black text-xs sm:text-sm flex items-center gap-1.5 text-gray-900 dark:text-white">
                <FiClock className="text-[#E23744] shrink-0" size={15} />
                Schedule
              </span>
              <div
                className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${deliveryMode === "schedule"
                  ? "border-[#E23744] bg-[#E23744]"
                  : "border-gray-300 dark:border-zinc-600"
                  }`}
              >
                {deliveryMode === "schedule" && (
                  <div className="w-1.5 h-1.5 rounded-full bg-white" />
                )}
              </div>
            </div>
            <p className="text-[11px] text-gray-500 dark:text-zinc-400 font-medium">
              Pick date & time slot
            </p>
          </button>
        </div>

        {deliveryMode === "schedule" && (
          <div className="pt-2 border-t border-gray-100 dark:border-zinc-800 space-y-2">
            {selectedSchedule ? (
              availability.available ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-2xl bg-gradient-to-r from-red-50/60 via-rose-50/30 to-red-50/60 dark:from-zinc-900 dark:via-zinc-900 dark:to-zinc-900 border border-red-200 dark:border-zinc-800 gap-2.5 shadow-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-red-100 dark:bg-rose-500/15 text-[#E23744] dark:text-rose-400 flex items-center justify-center shrink-0 border border-red-200/60 dark:border-rose-500/20">
                      <FiCalendar size={18} />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-rose-600 dark:text-rose-400 block">
                        Scheduled Delivery Window
                      </span>
                      <span className="text-xs sm:text-sm font-black text-gray-900 dark:text-zinc-50 truncate block mt-0.5">
                        {selectedSchedule.dateLabel} • {selectedSchedule.timeSlot}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowPicker(true)}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold text-[#E23744] dark:text-rose-300 bg-white dark:bg-zinc-800 border border-red-200 dark:border-zinc-700 hover:bg-red-50 dark:hover:bg-zinc-700/80 cursor-pointer transition-all active:scale-95 shadow-xs shrink-0 self-start sm:self-auto"
                  >
                    Change Slot
                  </button>
                </div>
              ) : (
                <div className="p-3.5 rounded-2xl bg-rose-50/90 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-900/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-rose-200 dark:bg-rose-900 text-rose-700 dark:text-rose-300 flex items-center justify-center shrink-0 mt-0.5">
                      <FiAlertCircle size={18} />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-black uppercase tracking-wider text-rose-600 dark:text-rose-400 block">
                        Schedule Slot Not Available
                      </span>
                      <span className="text-xs sm:text-sm font-black text-rose-900 dark:text-rose-200 line-through block mt-0.5">
                        {selectedSchedule.dateLabel} • {selectedSchedule.timeSlot}
                      </span>
                      <p className="text-[11px] text-rose-700 dark:text-rose-300 font-medium mt-0.5">
                        {availability.reason}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowPicker(true)}
                    className="px-3.5 py-2 rounded-xl text-xs font-black text-white bg-[#E23744] hover:bg-rose-600 cursor-pointer transition-all active:scale-95 shadow-md shadow-rose-600/20 shrink-0 self-start sm:self-auto"
                  >
                    Select Available Slot →
                  </button>
                </div>
              )
            ) : (
              <button
                type="button"
                onClick={() => setShowPicker(true)}
                className="w-full p-3 sm:p-3.5 rounded-2xl border-2 border-dashed border-red-300 dark:border-rose-500/30 bg-gradient-to-r from-red-50/70 via-rose-50/40 to-red-50/70 dark:from-rose-950/20 dark:via-zinc-900/50 dark:to-rose-950/20 hover:border-[#E23744] hover:bg-red-100/60 dark:hover:border-rose-500/60 dark:hover:bg-zinc-800/60 transition-all flex items-center justify-between group cursor-pointer shadow-xs active:scale-[0.98]"
              >
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-red-100 dark:bg-rose-500/15 text-[#E23744] dark:text-rose-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform border border-red-200/60 dark:border-rose-500/20">
                    <FiClock size={18} />
                  </div>
                  <div className="text-left min-w-0">
                    <span className="font-extrabold text-xs sm:text-sm text-[#E23744] dark:text-rose-300 block leading-tight">
                      Choose Delivery Time Slot
                    </span>
                    <span className="text-[11px] text-gray-500 dark:text-zinc-400 font-medium block truncate mt-0.5">
                      Select preferred date & 30-min window
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1 text-[#E23744] dark:text-rose-400 font-black text-xs shrink-0 pl-1">
                  <span>Pick Slot</span>
                  <FiChevronRight size={16} className="group-hover:translate-x-1 transition-transform" />
                </div>
              </button>
            )}
          </div>
        )}
      </div>

      <ScheduleSlotPicker
        open={showPicker}
        onClose={() => setShowPicker(false)}
        shop={shop}
        selectedDate={selectedSchedule?.dateStr}
        selectedSlot={selectedSchedule ? { label: selectedSchedule.timeSlot } : null}
        onSelectSlot={(slotInfo) => {
          setSelectedSchedule(slotInfo);
        }}
      />
    </>
  );
};

export default DeliveryModeCard;
