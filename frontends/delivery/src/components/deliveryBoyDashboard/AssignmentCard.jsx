import { FiMapPin, FiNavigation, FiLoader, FiCheck, FiPackage } from "react-icons/fi";
import { MdRestaurant } from "react-icons/md";

const AssignmentCard = ({
  assignment,
  lat,
  lon,
  calculateDistance,
  isAccepting,
  onAccept,
}) => {
  const distToShop = calculateDistance(
    lat,
    lon,
    assignment.shopLocation?.latitude,
    assignment.shopLocation?.longitude,
  );
  const distToCustomer = calculateDistance(
    assignment.shopLocation?.latitude,
    assignment.shopLocation?.longitude,
    assignment.deliveryAddress?.latitude,
    assignment.deliveryAddress?.longitude,
  );
  const totalDistance = (distToShop + distToCustomer).toFixed(1);
  const itemsList = assignment.items || [];

  return (
    <div className="bg-white dark:bg-zinc-900 rounded-3xl shadow-md overflow-hidden flex flex-col border border-gray-200/90 dark:border-zinc-800 transition-all hover:shadow-lg">
      <div className="bg-gradient-to-br from-[#18181b] via-[#1f1215] to-[#18181b] p-5 text-white relative overflow-hidden">
        <div className="absolute -right-8 -top-8 w-28 h-28 rounded-full bg-[#E23744]/20 blur-2xl pointer-events-none" />
        <div className="flex justify-between items-center border-b border-white/10 pb-3 mb-3.5 relative z-10">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest bg-[#E23744] text-white px-2.5 py-0.5 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
              New Order
            </span>
            <span className="text-xs font-mono font-bold text-zinc-300 bg-white/10 px-2 py-0.5 rounded-md">
              #{assignment.orderId?.slice(-6).toUpperCase()}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {(assignment.isGoldOrder || assignment.isVipPriority) && (
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-950 bg-gradient-to-r from-amber-300 to-yellow-400 border border-amber-200 dark:bg-none dark:bg-zinc-950 dark:text-amber-300 dark:border-amber-400/60 px-2 py-0.5 rounded-md">
                👑 GOLD VIP
              </span>
            )}
            {assignment.isScheduled && (
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-300 bg-amber-950/70 border border-amber-500/40 px-2 py-0.5 rounded-md">
                {assignment.scheduledTimeSlot}
              </span>
            )}
            <span className="text-[11px] font-mono text-zinc-400">
              #{assignment.assignmentId?.slice(-5).toUpperCase()}
            </span>
          </div>
        </div>

        <div className="flex justify-between items-end relative z-10">
          <div>
            <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-widest mb-0.5">
              Est. Order Payout
            </p>
            <div className="flex items-baseline gap-1.5">
              <h2 className="text-3xl font-black text-emerald-400 tabular-nums tracking-tight">
                ₹{assignment.totalAmount}
              </h2>
              <span className="text-[11px] font-semibold text-zinc-400">
                incl. distance
              </span>
            </div>
          </div>

          <div className="flex flex-col items-end">
            <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-widest mb-1">
              Total Trip
            </p>
            <div className="flex items-center gap-1.5 text-sm font-black bg-white/10 text-white px-3 py-1.5 rounded-xl border border-white/15">
              <FiNavigation size={14} className="text-[#E23744]" />
              <span className="tabular-nums">{totalDistance} km</span>
            </div>
          </div>
        </div>
      </div>

      <div className="p-5">
        <div className="relative pl-9 space-y-5">
          <div
            aria-hidden="true"
            className="absolute left-[13px] top-6 bottom-6 w-0.5 border-l-2 border-dashed border-gray-300 dark:border-zinc-700"
          />

          <div className="relative">
            <div className="absolute -left-9 top-0.5 w-7 h-7 rounded-full bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/60 text-[#E23744] flex items-center justify-center">
              <MdRestaurant size={14} />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-[#E23744]">
                Pickup • {distToShop} km away
              </span>
            </div>
            <h3 className="font-black text-gray-900 dark:text-zinc-100 text-base capitalize leading-snug mt-0.5">
              {assignment.shopName}
            </h3>
            <p className="text-xs text-gray-500 dark:text-zinc-400 mt-0.5 leading-relaxed line-clamp-2">
              {assignment.shopAddress || "Restaurant address details"}
            </p>
          </div>

          <div className="relative">
            <div className="absolute -left-9 top-0.5 w-7 h-7 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <FiMapPin size={14} />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Drop • {distToCustomer} km from restaurant
              </span>
            </div>
            <h3 className="font-black text-gray-900 dark:text-zinc-100 text-base capitalize leading-snug mt-0.5">
              {assignment.deliveryAddress?.receiverName || "Customer"}
            </h3>
            <p className="text-xs text-gray-500 dark:text-zinc-400 mt-0.5 leading-relaxed line-clamp-2">
              {assignment.deliveryAddress?.streetArea}
              {assignment.deliveryAddress?.landmark && (
                <span className="block text-gray-400 dark:text-zinc-500 mt-0.5">
                  Landmark: {assignment.deliveryAddress.landmark}
                </span>
              )}
            </p>
          </div>
        </div>
      </div>

      <div className="mx-4 mb-3 px-3.5 py-2.5 rounded-2xl bg-gray-50 dark:bg-zinc-950 border border-gray-100 dark:border-zinc-800 flex items-center gap-2.5 text-xs text-gray-600 dark:text-zinc-400">
        <FiPackage size={15} className="text-[#E23744] shrink-0" />
        <p className="truncate font-medium">
          <span className="font-black text-gray-900 dark:text-zinc-200">
            {itemsList.length} {itemsList.length === 1 ? "item" : "items"}
          </span>{" "}
          • {itemsList.map((i) => i.name).join(", ")}
        </p>
      </div>

      <div className="px-4 pb-4">
        <button
          type="button"
          onClick={() => onAccept(assignment.assignmentId)}
          disabled={isAccepting}
          className={`w-full font-black py-3.5 rounded-2xl shadow-md flex justify-center items-center gap-2 text-base transition-all uppercase tracking-wider ${
            isAccepting
              ? "bg-gray-200 dark:bg-zinc-800 text-gray-500 dark:text-zinc-400 cursor-not-allowed"
              : "bg-gradient-to-r from-[#E23744] to-rose-600 hover:from-rose-600 hover:to-[#E23744] text-white active:scale-[0.98] cursor-pointer shadow-rose-500/20"
          }`}
        >
          {isAccepting ? (
            <>
              Accepting Order <FiLoader className="animate-spin" size={20} />
            </>
          ) : (
            <>
              Accept Order <FiCheck size={20} />
            </>
          )}
        </button>
      </div>
    </div>
  );
};

export default AssignmentCard;
