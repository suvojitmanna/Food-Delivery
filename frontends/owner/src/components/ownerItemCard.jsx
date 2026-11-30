import { useState } from "react";
import axios from "axios";
import { FaTrashAlt } from "react-icons/fa";
import { FaPen } from "react-icons/fa6";
import { FiAlertTriangle } from "react-icons/fi";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { serverUrl, glassToast } from "../config";
import { setMyShopData, updateItemAvailability, updateItemStock } from "../redux/ownerSlice";
import { useDispatch } from "react-redux";
import toast from "react-hot-toast";

const OwnerItemCard = ({ data }) => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [isTogglingStock, setIsTogglingStock] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const isAvailable = data.isAvailable !== false;
  const hasDailyLimit =
    data.dailyQuantity !== null && data.dailyQuantity !== undefined;
  const dailyQty = hasDailyLimit ? Number(data.dailyQuantity) : null;
  const remainingQty = hasDailyLimit
    ? Math.max(0, Number(data.remainingQuantity ?? dailyQty))
    : null;

  const handleToggleStock = async () => {
    if (isTogglingStock) return;
    try {
      setIsTogglingStock(true);
      const nextStatus = !isAvailable;

      dispatch(updateItemAvailability({ itemId: data._id, isAvailable: nextStatus }));

      const res = await axios.post(
        `${serverUrl}/api/item/toggle-availability/${data._id}`,
        { isAvailable: nextStatus },
        { withCredentials: true }
      );

      if (res.data?.success) {
        if (res.data.item) {
          dispatch(
            updateItemStock({
              itemId: res.data.item._id,
              isAvailable: res.data.item.isAvailable,
              dailyQuantity: res.data.item.dailyQuantity,
              remainingQuantity: res.data.item.remainingQuantity,
            })
          );
        }
        glassToast(
          nextStatus
            ? `🟢 ${data.name} is now IN STOCK`
            : `🔴 ${data.name} marked OUT OF STOCK`,
          nextStatus ? "success" : "error"
        );
      }
    } catch (error) {
      dispatch(updateItemAvailability({ itemId: data._id, isAvailable }));
      console.error("Failed to toggle stock:", error);
      toast.error("Failed to update dish availability");
    } finally {
      setIsTogglingStock(false);
    }
  };

  const handleDeleteItem = async () => {
    try {
      setIsDeleting(true);
      const result = await axios.delete(
        `${serverUrl}/api/item/delete/${data._id}`,
        { withCredentials: true }
      );

      dispatch(setMyShopData(result.data.shop));
      toast.success("Item Deleted");
      setShowDeleteModal(false);
    } catch (error) {
      console.error(error);
      toast.error("Item deletion failed");
    } finally {
      setIsDeleting(false);
    }
  };

  const isVeg = data.type?.toLowerCase() === "veg";

  return (
    <>
      <div
        className={`relative flex flex-col sm:flex-row bg-white dark:bg-zinc-900 rounded-2xl shadow-xs hover:shadow-md transition-all duration-200 borderv ${isAvailable
          ? "border-slate-200/80 dark:border-zinc-800 hover:border-orange-300 dark:hover:border-zinc-700"
          : "border-rose-200/80 dark:border-rose-950/60 bg-rose-50/10 dark:bg-zinc-900/60"
          } w-full overflow-hidden`}
      >
        <div className="relative w-full sm:w-60 h-40 sm:h-auto shrink-0 bg-slate-100 dark:bg-zinc-800">
          <img
            src={data.image}
            alt={data.name}
            className={`w-full h-full object-cover transition-all duration-300 ${!isAvailable ? "grayscale contrast-75 brightness-75" : ""
              }`}
          />
          {!isAvailable && (
            <div className="absolute inset-0 bg-black/60 backdrop-blur-[1px] flex flex-col items-center justify-center p-2 text-center">
              <span className="px-2.5 py-1 rounded-md bg-rose-600 text-white text-[10px] font-black uppercase tracking-wider shadow-md">
                Out of Stock
              </span>
              <span className="text-[10px] text-zinc-200 mt-1 font-medium">
                Hidden from diners
              </span>
            </div>
          )}

          <div className="absolute top-37 left-54 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md px-1 py-1 rounded-md shadow-xs border border-slate-100 dark:border-zinc-800 flex items-center gap-1.5">
            <span
              className={`w-2 h-2 rounded-full ${isVeg ? "bg-emerald-600" : "bg-rose-600"
                }`}
            />
          </div>
        </div>

        <div className="flex flex-col justify-between p-4 flex-1 min-w-0">
          <div>
            <div className="flex items-start justify-between gap-2.5">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white truncate">
                {data.name}
              </h2>
              <div className="text-right shrink-0 tabular-nums">
                <span className="text-base font-black text-[#ff4d2d]">
                  ₹{data.price}
                </span>
                {data.originalPrice > data.price && (
                  <span className="text-xs text-slate-400 line-through ml-1.5">
                    ₹{data.originalPrice}
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs">
              <span className="bg-orange-50 dark:bg-zinc-800 text-orange-700 dark:text-orange-400 font-bold px-2.5 py-0.5 rounded-md border border-orange-100 dark:border-zinc-700">
                {data.category}
              </span>
              {data.preparationTime && (
                <span className="text-slate-500 dark:text-zinc-400 font-medium text-[11px]">
                  ⏱️ {data.preparationTime}m prep
                </span>
              )}
              {data.hasPackingFee && (
                <span className="px-2 py-0.5 rounded-md font-bold text-[11px] bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 tabular-nums">
                  📦 Packing ₹{Number(data.packingFee) > 0 ? data.packingFee : 10}
                </span>
              )}
              {Number(data.gst) > 0 && (
                <span className="px-2 py-0.5 rounded-md font-bold text-[11px] bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 border border-slate-200 dark:border-zinc-700 tabular-nums">
                  GST {data.gst}%
                </span>
              )}
              {hasDailyLimit && (
                <span
                  className={`px-2 py-0.5 rounded-md font-bold text-[11px] border tabular-nums ${remainingQty <= 0
                      ? "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800"
                      : remainingQty <= 5
                        ? "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800"
                        : "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800"
                    }`}
                  title="Daily stock resets automatically each day and decreases on customer orders"
                >
                  📦 {remainingQty}/{dailyQty} left today
                </span>
              )}
            </div>

            {data.description && (
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-2 line-clamp-2 leading-relaxed">
                {data.description}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 mt-4 pt-3 border-t border-slate-100 dark:border-zinc-800/80">
            <button
              type="button"
              onClick={handleToggleStock}
              disabled={isTogglingStock}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${isAvailable
                ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100"
                : "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800 hover:bg-rose-100"
                }`}
              title="Click to toggle item availability immediately"
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${isAvailable ? "bg-emerald-500 animate-pulse" : "bg-rose-500"
                  }`}
              />
              <span>{isAvailable ? "In Stock" : "Out of Stock (86'd)"}</span>
            </button>

            <div className="flex items-center gap-1">
              <button
                type="button"
                className="p-2 rounded-xl text-slate-500 dark:text-zinc-300 hover:text-[#ff4d2d] hover:bg-orange-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                onClick={() => navigate(`/edit-item/${data._id}`)}
                title="Edit dish recipe, price & photo"
              >
                <FaPen size={13} />
              </button>
              <button
                type="button"
                className="p-2 rounded-xl text-slate-500 dark:text-zinc-300 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                onClick={() => setShowDeleteModal(true)}
                title="Permanently remove dish"
              >
                <FaTrashAlt size={13} />
              </button>
            </div>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {showDeleteModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
            onClick={() => setShowDeleteModal(false)}
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-zinc-900 rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 dark:border-zinc-800 text-center"
            >
              <div className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center mb-3 bg-rose-100 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400">
                <FiAlertTriangle size={22} />
              </div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                Delete "{data.name}"?
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1.5 leading-relaxed">
                This action cannot be undone and will permanently remove this dish from your menu.
              </p>
              <div className="flex gap-2.5 mt-5">
                <button
                  type="button"
                  onClick={() => setShowDeleteModal(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-300 font-bold text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={handleDeleteItem}
                  className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs cursor-pointer shadow-md shadow-rose-600/20"
                >
                  {isDeleting ? "Deleting..." : "Delete Dish"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};

export default OwnerItemCard;
