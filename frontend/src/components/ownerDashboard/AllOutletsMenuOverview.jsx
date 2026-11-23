import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FiMapPin,
  FiPlus,
  FiCheck,
  FiAlertCircle,
  FiEdit2,
  FiClock,
  FiChevronDown,
  FiChevronUp,
} from "react-icons/fi";
import { MdStorefront, MdOutlineFastfood } from "react-icons/md";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { serverUrl, glassToast } from "../../config";
import { updateItemAvailability } from "../../redux/ownerSlice";

const AllOutletsMenuOverview = ({ myShops, activeShopId, onSwitchShop, onNavigate }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [expandedOutlets, setExpandedOutlets] = useState({});
  const [filterByStock, setFilterByStock] = useState({}); // { [shopId]: "all" | "available" | "unavailable" }
  const [togglingItemId, setTogglingItemId] = useState(null);

  const toggleExpand = (shopId) => {
    setExpandedOutlets((prev) => ({
      ...prev,
      [shopId]: prev[shopId] === undefined ? false : !prev[shopId],
    }));
  };

  const handleToggleStock = async (e, item, shopId) => {
    e.stopPropagation();
    if (togglingItemId === item._id) return;

    const currentStatus = item.isAvailable !== false;
    const nextStatus = !currentStatus;

    try {
      setTogglingItemId(item._id);
      dispatch(updateItemAvailability({ itemId: item._id, isAvailable: nextStatus }));

      const res = await axios.post(
        `${serverUrl}/api/item/toggle-availability/${item._id}`,
        { isAvailable: nextStatus },
        { withCredentials: true }
      );

      if (res.data?.success) {
        glassToast(
          nextStatus
            ? `🟢 "${item.name}" marked IN STOCK (Available)`
            : `🔴 "${item.name}" marked OUT OF STOCK (Unavailable)`,
          nextStatus ? "success" : "error"
        );
      }
    } catch (err) {
      dispatch(updateItemAvailability({ itemId: item._id, isAvailable: currentStatus }));
      console.error("Toggle stock error:", err);
      glassToast("Failed to update dish availability", "error");
    } finally {
      setTogglingItemId(null);
    }
  };

  const shopsList = Array.isArray(myShops) && myShops.length > 0 ? myShops : [];

  return (
    <div className="flex flex-col gap-6 w-full">
      {/* Top Banner & Quick Controls */}
      <div className="bg-gradient-to-r from-orange-500 via-[#ff4d2d] to-amber-500 rounded-3xl p-6 sm:p-8 text-white shadow-lg relative overflow-hidden">
        <div className="absolute -top-12 -right-12 w-48 h-48 bg-white/10 rounded-full blur-2xl" />
        <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-[11px] font-bold uppercase tracking-wider mb-2">
              <MdStorefront className="text-sm" />
              <span>Multi-Outlet Management</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
              All Outlets & Menus ({shopsList.length})
            </h2>
            <p className="text-xs sm:text-sm text-orange-100 font-medium mt-1 max-w-xl">
              View each location's live store status and dish availability. Mark items available or out of stock with real-time customer sync.
            </p>
          </div>

          <button
            onClick={() => onNavigate("/create-edit-shop?mode=new")}
            className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-white text-[#ff4d2d] font-black text-xs uppercase tracking-wider hover:bg-orange-50 transition shadow-md shrink-0 cursor-pointer"
          >
            <FiPlus size={16} /> Add New Outlet
          </button>
        </div>
      </div>

      {/* Outlets List with their individual Menus */}
      <div className="flex flex-col gap-6">
        {shopsList.map((shop) => {
          const isActive = shop._id === activeShopId;
          const isExpanded = expandedOutlets[shop._id] !== false; // expanded by default
          const items = shop.items || [];
          const availableItems = items.filter((i) => i.isAvailable !== false);
          const outOfStockItems = items.filter((i) => i.isAvailable === false);

          const currentStockFilter = filterByStock[shop._id] || "all";
          const visibleItems = items.filter((i) => {
            if (currentStockFilter === "available") return i.isAvailable !== false;
            if (currentStockFilter === "unavailable") return i.isAvailable === false;
            return true;
          });

          return (
            <motion.div
              key={shop._id}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              className={`bg-white dark:bg-zinc-900 rounded-3xl border transition-all duration-300 overflow-hidden shadow-sm ${
                isActive
                  ? "border-[#ff4d2d] ring-2 ring-orange-500/20 shadow-md"
                  : "border-gray-200/80 dark:border-zinc-800 hover:border-orange-200"
              }`}
            >
              {/* Outlet Header Card */}
              <div className="p-5 sm:p-6 border-b border-gray-100 dark:border-zinc-800/80 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5 bg-gradient-to-r from-transparent via-orange-50/10 to-transparent">
                <div className="flex items-start gap-4 flex-1 min-w-0">
                  <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden bg-gray-100 dark:bg-zinc-800 shrink-0 border border-gray-200/70 dark:border-zinc-700">
                    <img
                      src={shop.image}
                      alt={shop.name}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-1 right-1">
                      <span
                        className={`w-3 h-3 rounded-full block border-2 border-white dark:border-zinc-900 ${
                          shop.isOpen !== false ? "bg-emerald-500" : "bg-rose-500"
                        }`}
                        title={shop.isOpen !== false ? "Store is Open" : "Store is Closed"}
                      />
                    </div>
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg sm:text-xl font-black text-gray-900 dark:text-white tracking-tight truncate">
                        {shop.name}
                      </h3>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-orange-100 dark:bg-zinc-800 text-[#ff4d2d]">
                        {shop.city || "Branch"}
                      </span>
                      {isActive && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                          <FiCheck size={11} /> Active View
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-zinc-400 mt-1 truncate">
                      <FiMapPin className="text-[#ff4d2d] shrink-0" />
                      <span className="truncate">{shop.address || `${shop.city}, ${shop.state}`}</span>
                    </div>

                    {/* Stats Pill Bar */}
                    <div className="flex flex-wrap items-center gap-2 mt-3 text-xs font-bold">
                      <span className="px-2.5 py-1 rounded-xl bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-zinc-300">
                        📋 {items.length} Total Dishes
                      </span>
                      <span className="px-2.5 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/40">
                        🟢 {availableItems.length} Available
                      </span>
                      <span className="px-2.5 py-1 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200/60 dark:border-rose-800/40">
                        🔴 {outOfStockItems.length} Sold Out
                      </span>
                      <span className="text-gray-400 text-[11px] font-medium hidden sm:inline">
                        <FiClock className="inline mr-1 text-orange-500" />
                        {shop.openTime || "09:00"} - {shop.closeTime || "22:00"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Outlet Actions */}
                <div className="flex flex-wrap items-center gap-2.5 self-end lg:self-center shrink-0">
                  {!isActive && (
                    <button
                      onClick={() => onSwitchShop(shop._id)}
                      className="px-4 py-2 rounded-xl bg-gray-100 dark:bg-zinc-800 text-gray-800 dark:text-zinc-200 hover:bg-[#ff4d2d] hover:text-white text-xs font-bold transition cursor-pointer"
                    >
                      Make Active
                    </button>
                  )}

                  <button
                    onClick={() => onNavigate(`/create-edit-shop?mode=edit&shopId=${shop._id}`)}
                    className="p-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 text-gray-600 dark:text-zinc-300 hover:bg-orange-50 hover:text-[#ff4d2d] text-xs font-bold transition cursor-pointer"
                    title="Edit Location & Operating Hours"
                  >
                    <FiEdit2 size={14} />
                  </button>

                  <button
                    onClick={() => onNavigate("/add-item")}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-50 dark:bg-zinc-800 border border-orange-200 dark:border-zinc-700 text-[#ff4d2d] text-xs font-bold hover:bg-[#ff4d2d] hover:text-white transition cursor-pointer"
                  >
                    <FiPlus size={14} /> Add Dish
                  </button>

                  <button
                    onClick={() => toggleExpand(shop._id)}
                    className="p-2.5 rounded-xl bg-gray-50 dark:bg-zinc-800 text-gray-500 hover:text-gray-900 dark:hover:text-white transition cursor-pointer"
                    title={isExpanded ? "Collapse Menu" : "Expand Menu"}
                  >
                    {isExpanded ? <FiChevronUp size={16} /> : <FiChevronDown size={16} />}
                  </button>
                </div>
              </div>

              {/* Collapsible Menu Section for this Outlet */}
              <AnimatePresence>
                {isExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="p-5 sm:p-6 bg-slate-50/50 dark:bg-zinc-950/40"
                  >
                    {/* Menu Availability Filter Strip */}
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-gray-200/60 dark:border-zinc-800">
                      <div className="flex items-center gap-2">
                        <MdOutlineFastfood className="text-orange-500" />
                        <span className="text-xs font-bold text-gray-700 dark:text-zinc-300 uppercase tracking-wider">
                          Outlet Menu Items ({items.length})
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 bg-white dark:bg-zinc-900 p-1 rounded-xl border border-gray-200/70 dark:border-zinc-800 shadow-2xs">
                        <button
                          onClick={() => setFilterByStock((prev) => ({ ...prev, [shop._id]: "all" }))}
                          className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                            currentStockFilter === "all"
                              ? "bg-[#ff4d2d] text-white shadow-xs"
                              : "text-gray-600 dark:text-zinc-400 hover:text-gray-900"
                          }`}
                        >
                          All ({items.length})
                        </button>
                        <button
                          onClick={() => setFilterByStock((prev) => ({ ...prev, [shop._id]: "available" }))}
                          className={`px-3 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                            currentStockFilter === "available"
                              ? "bg-emerald-600 text-white shadow-xs"
                              : "text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-zinc-800"
                          }`}
                        >
                          <span>🟢 Available</span>
                          <span className="opacity-80">({availableItems.length})</span>
                        </button>
                        <button
                          onClick={() => setFilterByStock((prev) => ({ ...prev, [shop._id]: "unavailable" }))}
                          className={`px-3 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                            currentStockFilter === "unavailable"
                              ? "bg-rose-600 text-white shadow-xs"
                              : "text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-zinc-800"
                          }`}
                        >
                          <span>🔴 Sold Out</span>
                          <span className="opacity-80">({outOfStockItems.length})</span>
                        </button>
                      </div>
                    </div>

                    {/* Items Grid */}
                    {visibleItems.length === 0 ? (
                      <div className="py-8 text-center flex flex-col items-center justify-center bg-white dark:bg-zinc-900 rounded-2xl border border-dashed border-gray-200 dark:border-zinc-800 p-6">
                        <FiAlertCircle className="text-2xl text-orange-400 mb-2" />
                        <p className="text-sm font-bold text-gray-700 dark:text-zinc-300">
                          {currentStockFilter === "unavailable"
                            ? "Good news! No items are currently out of stock."
                            : currentStockFilter === "available"
                            ? "No available items found under this filter."
                            : "No dishes registered for this outlet yet."}
                        </p>
                        <p className="text-xs text-gray-400 dark:text-zinc-500 mt-1 mb-4">
                          {currentStockFilter === "all"
                            ? "Add dishes specifically to this branch to start taking orders."
                            : "Switch filters to view all listed dishes."}
                        </p>
                        {currentStockFilter === "all" && (
                          <button
                            onClick={() => onNavigate("/add-item")}
                            className="px-4 py-2 rounded-xl bg-[#ff4d2d] text-white text-xs font-bold hover:bg-orange-600 transition shadow-sm cursor-pointer"
                          >
                            + Add First Dish to {shop.city || shop.name}
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                        {visibleItems.map((item) => {
                          const isAvailable = item.isAvailable !== false;
                          const isVeg = item.type?.toLowerCase() === "veg";

                          return (
                            <div
                              key={item._id}
                              className={`relative p-3.5 rounded-2xl border transition-all duration-200 bg-white dark:bg-zinc-900 flex flex-col justify-between gap-3 shadow-2xs ${
                                isAvailable
                                  ? "border-gray-200/70 dark:border-zinc-800 hover:border-orange-200"
                                  : "border-rose-200 dark:border-rose-950/50 bg-rose-50/20 dark:bg-rose-950/10"
                              }`}
                            >
                              <div className="flex items-start gap-3">
                                <div className="relative w-16 h-16 rounded-xl overflow-hidden bg-gray-100 dark:bg-zinc-800 shrink-0 border border-gray-100 dark:border-zinc-700">
                                  <img
                                    src={item.image}
                                    alt={item.name}
                                    className={`w-full h-full object-cover ${
                                      !isAvailable ? "grayscale contrast-75 brightness-75" : ""
                                    }`}
                                  />
                                  {!isAvailable && (
                                    <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                                      <span className="text-[9px] font-black uppercase text-white bg-rose-600 px-1.5 py-0.5 rounded">
                                        Sold Out
                                      </span>
                                    </div>
                                  )}
                                </div>

                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span
                                      className={`w-3.5 h-3.5 border flex items-center justify-center p-0.5 rounded-xs shrink-0 ${
                                        isVeg
                                          ? "border-green-600 text-green-600"
                                          : "border-red-600 text-red-600"
                                      }`}
                                    >
                                      <span
                                        className={`w-1.5 h-1.5 rounded-full ${
                                          isVeg ? "bg-green-600" : "bg-red-600"
                                        }`}
                                      />
                                    </span>
                                    <h4 className="font-extrabold text-sm text-gray-900 dark:text-white truncate">
                                      {item.name}
                                    </h4>
                                  </div>

                                  <div className="flex items-center gap-2 mt-1">
                                    <span className="text-xs font-black text-gray-900 dark:text-zinc-100">
                                      ₹{item.price}
                                    </span>
                                    <span className="text-[10px] text-gray-400 font-semibold uppercase">
                                      {item.category}
                                    </span>
                                  </div>

                                  {/* Availability Tag */}
                                  <div className="mt-2">
                                    {isAvailable ? (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                        <span>Available (In Stock)</span>
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800">
                                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                                        <span>Not Available (Sold Out)</span>
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              {/* Action Footer */}
                              <div className="pt-2.5 border-t border-gray-100 dark:border-zinc-800/80 flex items-center justify-between gap-2">
                                <button
                                  onClick={(e) => handleToggleStock(e, item, shop._id)}
                                  disabled={togglingItemId === item._id}
                                  className={`flex-1 py-1.5 px-2.5 rounded-xl text-[11px] font-extrabold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                                    isAvailable
                                      ? "bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 border border-rose-200/60"
                                      : "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 border border-emerald-200/60"
                                  }`}
                                  title="Change availability status immediately"
                                >
                                  <span>{isAvailable ? "Mark as Sold Out" : "Mark as Available"}</span>
                                </button>

                                <button
                                  onClick={() => onNavigate(`/edit-item/${item._id}`)}
                                  className="p-1.5 rounded-lg text-gray-500 hover:text-[#ff4d2d] hover:bg-orange-50 dark:hover:bg-zinc-800 transition cursor-pointer"
                                  title="Edit Dish Details"
                                >
                                  <FiEdit2 size={13} />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};

export default AllOutletsMenuOverview;
