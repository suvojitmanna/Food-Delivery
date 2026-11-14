import { FiMapPin, FiNavigation, FiLoader, FiCheck } from "react-icons/fi";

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
    <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm overflow-hidden flex flex-col border border-gray-200 dark:border-zinc-800">
      <div className="bg-gray-900 dark:bg-zinc-950 p-5 text-white rounded-t-xl">
        <div className="flex justify-between items-center border-b border-gray-700/60 pb-3 mb-4">
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-gray-400 font-medium uppercase tracking-wider">
              Order
            </span>
            <span className="text-xs font-mono font-semibold text-gray-200 bg-gray-800 px-2 py-0.5 rounded border border-gray-700">
              #{assignment.orderId?.slice(-6).toUpperCase()}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {assignment.isScheduled && (
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-300 bg-amber-950/60 border border-amber-500/40 px-2 py-0.5 rounded">
                🕒 {assignment.scheduledTimeSlot}
              </span>
            )}
            <span className="text-[11px] text-gray-400 font-medium uppercase tracking-wider">
              Assign
            </span>
            <span className="text-xs font-mono font-semibold text-gray-200 bg-gray-800 px-2 py-0.5 rounded border border-gray-700">
              #{assignment.assignmentId?.slice(-6).toUpperCase()}
            </span>
          </div>
        </div>

        <div className="flex justify-between items-end">
          <div>
            <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mb-1">
              Est. Earning
            </p>
            <h2 className="text-3xl font-black text-green-400">
              ₹{assignment.totalAmount}
            </h2>
          </div>
          <div className="flex flex-col items-end">
            <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mb-1">
              Total Distance
            </p>
            <div className="flex items-center gap-1.5 text-lg font-black bg-blue-500/10 text-blue-400 px-3 py-1 rounded-lg border border-blue-500/20 shadow-inner">
              <FiNavigation size={16} className="text-blue-500" />
              {totalDistance} km
            </div>
          </div>
        </div>
      </div>

      <div className="p-5 flex flex-col gap-5">
        <div className="flex items-start gap-3">
          <div className="mt-1 bg-red-50 dark:bg-rose-950/40 p-2.5 rounded-full text-[#E23744] dark:text-rose-400 shrink-0">
            <FiMapPin size={18} />
          </div>
          <div>
            <p className="text-[10px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider mb-0.5">
              Pickup
            </p>
            <h3 className="font-bold text-gray-900 dark:text-zinc-100 text-base capitalize leading-tight">
              {assignment.shopName}
            </h3>
            <p className="text-sm text-gray-600 dark:text-zinc-400 mt-1 leading-snug line-clamp-2">
              {assignment.shopAddress || "Shop address details not available"}
            </p>
            <p className="text-xs text-gray-400 dark:text-zinc-500 mt-1.5 font-medium flex items-center gap-1">
              <FiNavigation size={12} className="text-gray-300 dark:text-zinc-600" />{" "}
              {distToShop} km away from you
            </p>
          </div>
        </div>

        <div className="h-px w-full bg-gray-100 dark:bg-zinc-800"></div>
        <div className="flex items-start gap-3">
          <div className="mt-1 bg-green-50 dark:bg-emerald-950/40 p-2.5 rounded-full text-green-600 dark:text-emerald-400 shrink-0">
            <FiNavigation size={18} />
          </div>
          <div>
            <p className="text-[10px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider mb-0.5">
              Drop
            </p>
            <h3 className="font-bold text-gray-900 dark:text-zinc-100 text-base capitalize leading-tight">
              {assignment.deliveryAddress?.receiverName || "Customer"}
            </h3>
            <p className="text-sm text-gray-600 dark:text-zinc-400 mt-1 leading-snug line-clamp-3">
              {assignment.deliveryAddress?.streetArea}
              {assignment.deliveryAddress?.landmark && (
                <span className="block text-gray-500 dark:text-zinc-400 mt-0.5">
                  Landmark: {assignment.deliveryAddress.landmark}
                </span>
              )}
            </p>
            <p className="text-xs text-gray-400 dark:text-zinc-500 mt-1.5 font-medium flex items-center gap-1">
              <FiNavigation size={12} className="text-gray-300 dark:text-zinc-600" />{" "}
              {distToCustomer} km trip from restaurant
            </p>
          </div>
        </div>
      </div>

      <div className="bg-gray-50 dark:bg-zinc-950 px-4 py-2.5 border-t border-b border-gray-100 dark:border-zinc-800 text-xs text-gray-600 dark:text-zinc-400 font-medium">
        Contains{" "}
        <span className="font-black text-gray-900 dark:text-zinc-200">
          {itemsList.length} items
        </span>{" "}
        ({itemsList.map((i) => i.name).join(", ")})
      </div>

      <div className="p-4 bg-white dark:bg-zinc-900">
        <button
          onClick={() => onAccept(assignment.assignmentId)}
          disabled={isAccepting}
          className={`w-full font-black py-4 rounded-xl shadow-md flex justify-center items-center gap-2 text-lg transition-transform uppercase tracking-wide ${isAccepting
            ? "bg-gray-300 dark:bg-zinc-700 text-gray-500 dark:text-zinc-400 cursor-not-allowed"
            : "bg-green-600 hover:bg-green-700 text-white active:scale-95 cursor-pointer"
            }`}
        >
          {isAccepting ? (
            <>
              Accepting <FiLoader className="animate-spin" size={22} />
            </>
          ) : (
            <>
              Accept Order <FiCheck size={22} />
            </>
          )}
        </button>
      </div>
    </div>
  );
};

export default AssignmentCard;
