import { useState } from "react";
import { FiClock, FiZap, FiCalendar } from "react-icons/fi";
import { MdOutlineDeliveryDining } from "react-icons/md";
import ScheduleSlotPicker from "./ScheduleSlotPicker";

const DeliveryModeCard = ({
  shop,
  deliveryMode = "now",
  setDeliveryMode,
  selectedSchedule,
  setSelectedSchedule,
}) => {
  const [showPicker, setShowPicker] = useState(false);

  const openTime = shop?.openTime || "09:00";
  const closeTime = shop?.closeTime || "22:00";

  return (
    <>
      <div className="bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-2xl p-4 shadow-sm space-y-3.5 transition-colors">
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
            Zomato Express
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setDeliveryMode("now")}
            className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between min-h-[74px] ${
              deliveryMode === "now"
                ? "border-[#E23744] bg-rose-50/50 dark:bg-rose-950/30 text-gray-900 dark:text-white shadow-xs"
                : "border-gray-200 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-800/40 text-gray-600 dark:text-zinc-400 hover:border-gray-300"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-black text-xs sm:text-sm flex items-center gap-1.5 text-gray-900 dark:text-white">
                <FiZap className="text-amber-500 shrink-0" size={15} />
                Deliver Now
              </span>
              <div
                className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                  deliveryMode === "now"
                    ? "border-[#E23744] bg-[#E23744]"
                    : "border-gray-300 dark:border-zinc-600"
                }`}
              >
                {deliveryMode === "now" && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
              </div>
            </div>
            <p className="text-[11px] text-gray-500 dark:text-zinc-400 font-medium">
              Standard • ~{shop?.deliveryTime || "30-40"} mins
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setDeliveryMode("schedule");
              if (!selectedSchedule) {
                setShowPicker(true);
              }
            }}
            className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between min-h-[74px] ${
              deliveryMode === "schedule"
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
                className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                  deliveryMode === "schedule"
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
              <div className="flex items-center justify-between p-3 rounded-xl bg-gray-50 dark:bg-zinc-800/60 border border-gray-200 dark:border-zinc-700">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-lg bg-rose-100 dark:bg-rose-950/60 text-[#E23744]">
                    <FiCalendar size={18} />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-gray-400 dark:text-zinc-500 block">
                      Scheduled Delivery Window
                    </span>
                    <span className="text-xs sm:text-sm font-black text-gray-900 dark:text-white">
                      {selectedSchedule.dateLabel} • {selectedSchedule.timeSlot}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowPicker(true)}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold text-[#E23744] bg-white dark:bg-zinc-700 border border-red-200 dark:border-red-900/50 hover:bg-rose-50 cursor-pointer transition shadow-xs"
                >
                  Change Slot
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowPicker(true)}
                className="w-full py-2.5 px-3 rounded-xl border border-dashed border-[#E23744] bg-rose-50/60 dark:bg-rose-950/20 text-[#E23744] text-xs font-extrabold flex items-center justify-center gap-2 hover:bg-rose-50 cursor-pointer"
              >
                <FiClock size={15} />
                <span>Choose Delivery Time Slot →</span>
              </button>
            )}

            <p className="text-[10px] text-gray-400 dark:text-zinc-500 flex items-center gap-1">
              <span>ℹ️</span>
              <span>
                Schedule window: 30m after open ({openTime}) to 30m before close ({closeTime}).
              </span>
            </p>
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
