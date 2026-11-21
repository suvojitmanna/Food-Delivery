import { useState } from "react";
import axios from "axios";
import { FaTrashAlt } from "react-icons/fa";
import { FaPen } from "react-icons/fa6";
import { useNavigate } from "react-router-dom";
import { serverUrl, glassToast } from "../config";
import { setMyShopData, updateItemAvailability } from "../redux/ownerSlice";
import { useDispatch } from "react-redux";
import toast from "react-hot-toast";

const OwnerItemCard = ({ data }) => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [isTogglingStock, setIsTogglingStock] = useState(false);

  const isAvailable = data.isAvailable !== false;

  const handleToggleStock = async () => {
    if (isTogglingStock) return;
    try {
      setIsTogglingStock(true);
      const nextStatus = !isAvailable;
      
      // Optimistic update
      dispatch(updateItemAvailability({ itemId: data._id, isAvailable: nextStatus }));

      const res = await axios.post(
        `${serverUrl}/api/item/toggle-availability/${data._id}`,
        { isAvailable: nextStatus },
        { withCredentials: true }
      );

      if (res.data?.success) {
        glassToast(
          nextStatus
            ? `🟢 ${data.name} is now IN STOCK`
            : `🔴 ${data.name} marked OUT OF STOCK`,
          nextStatus ? "success" : "error"
        );
      }
    } catch (error) {
      // Revert optimistic update
      dispatch(updateItemAvailability({ itemId: data._id, isAvailable: isAvailable }));
      console.error("Failed to toggle stock:", error);
      toast.error("Failed to update dish availability");
    } finally {
      setIsTogglingStock(false);
    }
  };

  const handleDeleteItem = async () => {
    const isConfirmed = window.confirm(
      "Are you sure you want to delete this item? This action cannot be undone."
    );

    if (!isConfirmed) return;
    try {
      const result = await axios.delete(
        `${serverUrl}/api/item/delete/${data._id}`,
        {
          withCredentials: true,
        }
      );

      dispatch(setMyShopData(result.data.shop));
      toast.success("Item Deleted");
    } catch (error) {
      console.error(error);
      toast.error("Item deletion failed");
    }
  };

  const isVeg = data.type?.toLowerCase() === "veg";

  return (
    <div
      className={`relative flex flex-col sm:flex-row bg-white dark:bg-zinc-900 rounded-2xl shadow-sm hover:shadow-md transition-all duration-200 border ${
        isAvailable
          ? "border-gray-200/80 dark:border-zinc-800 hover:border-orange-300 dark:hover:border-zinc-700"
          : "border-amber-200 dark:border-zinc-800/80 bg-zinc-50/50 dark:bg-zinc-900/60 opacity-90"
      } w-full overflow-hidden`}
    >
      {/* Dish Image + Out of stock overlay */}
      <div className="relative w-full sm:w-44 h-40 sm:h-auto flex-shrink-0 bg-gray-100 dark:bg-zinc-800">
        <img
          src={data.image}
          alt={data.name}
          className={`w-full h-full object-cover transition-all duration-300 ${
            !isAvailable ? "grayscale contrast-75 brightness-75" : ""
          }`}
        />
        {!isAvailable && (
          <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px] flex flex-col items-center justify-center p-2 text-center">
            <span className="px-2.5 py-1 rounded-md bg-rose-600 text-white text-[11px] font-black uppercase tracking-wider shadow-md">
              Sold Out
            </span>
            <span className="text-[10px] text-zinc-300 mt-1 font-medium">
              Not visible to customers
            </span>
          </div>
        )}

        {/* Veg / Non-Veg Indicator badge */}
        <div className="absolute top-2.5 left-2.5 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md px-2 py-1 rounded-md shadow-sm border border-gray-100 dark:border-zinc-800 flex items-center gap-1.5">
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              isVeg ? "bg-emerald-600" : "bg-rose-600"
            }`}
          />
          <span className="text-[10px] font-bold text-gray-700 dark:text-zinc-200 uppercase">
            {data.type || "Veg"}
          </span>
        </div>
      </div>

      {/* Dish Details */}
      <div className="flex flex-col justify-between p-4 flex-1 min-w-0">
        <div>
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white truncate">
              {data.name}
            </h2>
            <div className="text-right flex-shrink-0">
              <span className="text-lg font-black text-[#ff4d2d]">
                ₹{data.price}
              </span>
              {data.originalPrice > data.price && (
                <span className="text-xs text-gray-400 line-through ml-1.5">
                  ₹{data.originalPrice}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs">
            <span className="bg-orange-50 dark:bg-zinc-800 text-orange-700 dark:text-orange-400 font-semibold px-2.5 py-0.5 rounded-md border border-orange-100 dark:border-zinc-700">
              {data.category}
            </span>
            {data.preparationTime && (
              <span className="text-gray-500 dark:text-zinc-400 font-medium">
                ⏱️ {data.preparationTime} mins prep
              </span>
            )}
          </div>

          {data.description && (
            <p className="text-xs text-gray-500 dark:text-zinc-400 mt-2 line-clamp-2 leading-relaxed font-normal">
              {data.description}
            </p>
          )}
        </div>

        {/* Bottom Actions: Zomato-style In Stock / Out of Stock (86) switch + Edit / Delete */}
        <div className="flex flex-wrap items-center justify-between gap-3 mt-4 pt-3 border-t border-gray-100 dark:border-zinc-800/80">
          {/* Quick Instant Stock Switch */}
          <div className="flex items-center gap-2.5">
            <button
              onClick={handleToggleStock}
              disabled={isTogglingStock}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all shadow-sm cursor-pointer ${
                isAvailable
                  ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100"
                  : "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800 hover:bg-rose-100"
              }`}
              title="Click to toggle item availability immediately"
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  isAvailable ? "bg-emerald-500 animate-pulse" : "bg-rose-500"
                }`}
              />
              <span>{isAvailable ? "In Stock (Available)" : "Out of Stock (86'd)"}</span>
            </button>
            <span className="text-[11px] text-gray-400 dark:text-zinc-500 hidden sm:inline">
              Instant customer sync
            </span>
          </div>

          {/* Edit & Delete Action icons */}
          <div className="flex items-center gap-1.5">
            <button
              className="p-2 rounded-xl text-gray-600 dark:text-zinc-300 hover:text-[#ff4d2d] hover:bg-orange-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer border border-transparent hover:border-orange-100 dark:hover:border-zinc-700"
              onClick={() => navigate(`/edit-item/${data._id}`)}
              title="Edit dish recipe, price & photo"
            >
              <FaPen size={14} />
            </button>
            <button
              className="p-2 rounded-xl text-gray-600 dark:text-zinc-300 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer border border-transparent hover:border-rose-100 dark:hover:border-zinc-700"
              onClick={handleDeleteItem}
              title="Permanently remove dish"
            >
              <FaTrashAlt size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OwnerItemCard;
