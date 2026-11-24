import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FiMapPin,
  FiPlus,
  FiCheck,
  FiEdit2,
  FiClock,
  FiZap,
  FiPower,
  FiTag,
  FiDollarSign,
  FiVolume2,
  FiVolumeX,
  FiLayers,
  FiShoppingBag,
  FiArrowRight,
} from "react-icons/fi";
import { FaCrown, FaStore } from "react-icons/fa6";
import { MdStorefront } from "react-icons/md";
import axios from "axios";
import { serverUrl, glassToast, playNotificationSound } from "../../config";
import { useDispatch, useSelector } from "react-redux";
import { updateShopStatus, switchActiveShop } from "../../redux/ownerSlice";
import socket from "../../socket";

const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", stiffness: 260, damping: 26 },
  },
};

const AllShopsSection = ({
  myShops = [],
  activeShop,
  onSwitchShop,
  onNavigate,
  onOpenCouponModal,
}) => {
  const dispatch = useDispatch();
  const { myOrders } = useSelector((state) => state.user);

  const [togglingShopId, setTogglingShopId] = useState(null);
  const [togglingRushId, setTogglingRushId] = useState(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [statusModalShop, setStatusModalShop] = useState(null);

  const shopsList = Array.isArray(myShops) && myShops.length > 0 ? myShops : activeShop ? [activeShop] : [];

  const onlineCount = shopsList.filter((s) => s.isOpen !== false).length;
  const offlineCount = shopsList.length - onlineCount;
  const rushCount = shopsList.filter((s) => s.rushMode === true).length;

  const getActiveOrdersCountForShop = (shopId) => {
    if (!Array.isArray(myOrders) || !shopId) return 0;
    let count = 0;
    myOrders.forEach((order) => {
      order.shopOrders?.forEach((so) => {
        const soShopId = (so.shop?._id || so.shop)?.toString();
        if (
          soShopId === shopId.toString() &&
          (so.status === "pending" ||
            so.status === "placed" ||
            so.status === "accepted" ||
            so.status === "preparing" ||
            so.status === "ready")
        ) {
          count++;
        }
      });
    });
    return count;
  };

  const handleToggleOnlineStatus = async (shop) => {
    if (!shop?._id) return;
    const currentIsOpen = shop.isOpen !== false;
    const nextIsOpen = !currentIsOpen;

    try {
      setTogglingShopId(shop._id);
      dispatch(updateShopStatus({ shopId: shop._id, isOpen: nextIsOpen }));

      socket.emit("update-shop-status", {
        shopId: shop._id,
        isOpen: nextIsOpen,
        rushMode: shop.rushMode,
        name: shop.name,
      });

      const res = await axios.post(
        `${serverUrl}/api/shop/toggle-status`,
        { shopId: shop._id, isOpen: nextIsOpen },
        { withCredentials: true }
      );

      if (res.data?.success) {
        glassToast(
          nextIsOpen
            ? `🟢 ${shop.name} (${shop.city || "Outlet"}) is now ONLINE & Accepting Orders`
            : `🔴 ${shop.name} (${shop.city || "Outlet"}) is now PAUSED (Closed)`,
          nextIsOpen ? "success" : "error"
        );
      }
      setStatusModalShop(null);
    } catch (error) {
      dispatch(updateShopStatus({ shopId: shop._id, isOpen: currentIsOpen }));
      socket.emit("update-shop-status", {
        shopId: shop._id,
        isOpen: currentIsOpen,
        rushMode: shop.rushMode,
        name: shop.name,
      });
      console.error("Status toggle error:", error);
      glassToast(`Failed to update status for ${shop.name}`, "error");
    } finally {
      setTogglingShopId(null);
    }
  };

  const handleToggleRushMode = async (shop) => {
    if (!shop?._id) return;
    const currentRush = shop.rushMode === true;
    const nextRush = !currentRush;

    try {
      setTogglingRushId(shop._id);
      dispatch(updateShopStatus({ shopId: shop._id, rushMode: nextRush }));

      socket.emit("update-shop-status", {
        shopId: shop._id,
        isOpen: shop.isOpen !== false,
        rushMode: nextRush,
        name: shop.name,
      });

      const res = await axios.post(
        `${serverUrl}/api/shop/toggle-status`,
        { shopId: shop._id, rushMode: nextRush },
        { withCredentials: true }
      );

      if (res.data?.success) {
        glassToast(
          nextRush
            ? `⚡ ${shop.name} (${shop.city || "Outlet"}): Rush Mode Active (+15m prep buffer)`
            : `⚡ ${shop.name} (${shop.city || "Outlet"}): Standard prep timing restored`,
          "success"
        );
      }
    } catch (error) {
      dispatch(updateShopStatus({ shopId: shop._id, rushMode: currentRush }));
      socket.emit("update-shop-status", {
        shopId: shop._id,
        isOpen: shop.isOpen !== false,
        rushMode: currentRush,
        name: shop.name,
      });
      console.error("Rush mode error:", error);
      glassToast(`Failed to toggle rush mode for ${shop.name}`, "error");
    } finally {
      setTogglingRushId(null);
    }
  };

  return (
    <motion.div variants={itemVariants} className="w-full flex flex-col gap-4 sm:gap-5 -mt-3">

      <div className="bg-white dark:bg-zinc-900 rounded-3xl p-4 sm:p-6 border border-gray-200/80 dark:border-zinc-800 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="text-[10px] tracking-[0.16em] text-[#ff4d2d] font-black uppercase flex items-center gap-1.5">
              <FaCrown className="text-amber-500" />
              Zomato Restaurant Partner Hub
            </span>
            <span className="w-1 h-1 rounded-full bg-gray-300 dark:bg-zinc-700" />
            <span className="text-[11px] font-bold text-gray-500 dark:text-zinc-400">
              Multi-Outlet Management
            </span>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl md:text-3xl font-black text-gray-900 dark:text-white tracking-tight flex items-center gap-2">
              <MdStorefront className="text-[#ff4d2d]" />
              <span>All Restaurant Outlets</span>
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-orange-100 dark:bg-orange-950/80 text-[#ff4d2d] border border-orange-200 dark:border-orange-800/60">
              {shopsList.length} {shopsList.length === 1 ? "Outlet" : "Outlets"}
            </span>
          </div>

          <div className="flex items-center gap-2 mt-2 flex-wrap text-xs font-semibold">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/40">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              {onlineCount} Online
            </span>
            {offlineCount > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200/60 dark:border-rose-800/40">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                {offlineCount} Paused
              </span>
            )}
            {rushCount > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200/60 dark:border-amber-800/40">
                <FiZap size={11} className="text-amber-500 animate-bounce" />
                {rushCount} Rush Mode
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2.5 self-stretch sm:self-auto justify-end flex-wrap">
          <button
            onClick={() => {
              playNotificationSound();
              setSoundEnabled(!soundEnabled);
              glassToast(
                soundEnabled ? "Audio chime alert verified 🔔" : "Audio unmuted 🔔",
                "success"
              );
            }}
            className="p-2.5 rounded-2xl bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-zinc-300 hover:bg-gray-200 dark:hover:bg-zinc-700 transition cursor-pointer border border-gray-200 dark:border-zinc-700 shadow-xs"
            title="Kitchen audio chime test"
          >
            {soundEnabled ? (
              <FiVolume2 size={16} className="text-[#ff4d2d]" />
            ) : (
              <FiVolumeX size={16} className="text-gray-400" />
            )}
          </button>

          <button
            onClick={() => onNavigate("/create-edit-shop?mode=new")}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#ff4d2d] to-orange-500 text-white font-extrabold text-xs sm:text-sm shadow-md shadow-orange-500/20 hover:from-[#e53e1f] hover:to-orange-600 transition active:scale-95 cursor-pointer"
          >
            <FiPlus size={16} />
            <span>Add Outlet in Another Location</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
        {shopsList.map((shop) => {
          const isActive = shop._id?.toString() === activeShop?._id?.toString();
          const isOpen = shop.isOpen !== false;
          const isRushMode = shop.rushMode === true;
          const activeOrdersCount = getActiveOrdersCountForShop(shop._id);
          const totalItemsCount = shop.items?.length || 0;

          return (
            <motion.div
              key={shop._id}
              whileHover={{ y: -2 }}
              transition={{ duration: 0.2 }}
              className={`bg-white dark:bg-zinc-900 rounded-3xl border transition-all duration-300 overflow-hidden flex flex-col justify-between shadow-xs sm:shadow-sm ${isActive
                ? "border-[#ff4d2d] ring-2 ring-orange-500/20 shadow-md dark:border-[#ff4d2d]"
                : "border-gray-200/80 dark:border-zinc-800 hover:border-orange-200 dark:hover:border-zinc-700"
                }`}
            >

              <div className="p-4 sm:p-5 pb-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
                    <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-2xl overflow-hidden bg-gray-100 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 shrink-0 shadow-xs">
                      {shop.image ? (
                        <img
                          src={shop.image}
                          alt={shop.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[#ff4d2d] bg-orange-50 dark:bg-orange-500/10">
                          <FaStore size={22} />
                        </div>
                      )}
                      <span
                        className={`absolute top-1.5 right-1.5 w-3 h-3 rounded-full border-2 border-white dark:border-zinc-900 ${isOpen ? "bg-emerald-500" : "bg-rose-500"
                          }`}
                        title={isOpen ? "Store is ONLINE" : "Store is OFFLINE"}
                      />
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h3 className="font-extrabold text-base sm:text-lg text-gray-900 dark:text-white tracking-tight truncate">
                          {shop.name}
                        </h3>
                        <span
                          className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-emerald-500 text-white text-[9px] font-black shrink-0"
                          title="Verified Outlet"
                        >
                          ✓
                        </span>
                        {shop.outletName ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-orange-100 dark:bg-orange-950/60 text-[#ff4d2d] shrink-0 border border-orange-200 dark:border-zinc-700">
                            {shop.outletName}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-orange-100 dark:bg-orange-950/60 text-[#ff4d2d] shrink-0">
                            {shop.city || "Branch"}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 text-xs text-gray-500 dark:text-zinc-400 mt-0.5 truncate font-medium">
                        <FiMapPin size={12} className="text-[#ff4d2d] shrink-0" />
                        <span className="truncate">
                          {shop.address || `${shop.city || ""}, ${shop.state || ""}`}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 mt-1.5 flex-wrap text-[11px] font-bold">
                        <span className="text-gray-600 dark:text-zinc-300">
                          📋 {totalItemsCount} Dishes
                        </span>
                        <span>•</span>
                        <span className="text-amber-600 dark:text-amber-400">
                          ⭐ {shop.rating || "4.8"}
                        </span>
                        {activeOrdersCount > 0 && (
                          <>
                            <span>•</span>
                            <span className="text-[#ff4d2d] font-extrabold animate-pulse">
                              🔥 {activeOrdersCount} Live {activeOrdersCount === 1 ? "Order" : "Orders"}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() =>
                        onNavigate(
                          `/create-edit-shop?mode=edit&shopId=${shop._id}`
                        )
                      }
                      className="p-2 rounded-xl text-gray-400 hover:text-gray-700 dark:hover:text-zinc-200 hover:bg-gray-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                      title="Edit Outlet details"
                    >
                      <FiEdit2 size={15} />
                    </button>
                  </div>
                </div>
              </div>

              <div className="px-4 sm:px-5 py-3 bg-gray-50/80 dark:bg-zinc-950/60 border-t border-b border-gray-100 dark:border-zinc-800/80 flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
                    Separate Outlet Controls:
                  </span>
                  {isActive && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-full border border-emerald-200/60 dark:border-emerald-800/60">
                      <FiCheck size={11} /> Kitchen View Active
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">

                  <button
                    onClick={() => setStatusModalShop(shop)}
                    disabled={togglingShopId === shop._id}
                    className={`col-span-1 px-2.5 py-2 rounded-xl text-xs font-extrabold transition-all border flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer active:scale-95 ${isOpen
                      ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100"
                      : "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60 hover:bg-rose-100"
                      }`}
                    title="Toggle outlet accepting incoming orders"
                  >
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${isOpen ? "bg-emerald-500 animate-ping" : "bg-rose-500"
                        }`}
                    />
                    <span className="truncate">
                      {isOpen ? "ONLINE" : "OFFLINE"}
                    </span>
                  </button>

                  <button
                    onClick={() => handleToggleRushMode(shop)}
                    disabled={togglingRushId === shop._id}
                    className={`col-span-1 px-2.5 py-2 rounded-xl text-xs font-extrabold transition-all border flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer active:scale-95 ${isRushMode
                      ? "bg-amber-500 text-white border-amber-600 shadow-amber-500/20 hover:bg-amber-600"
                      : "bg-white dark:bg-zinc-800 text-gray-700 dark:text-zinc-300 border-gray-200 dark:border-zinc-700 hover:bg-gray-100 dark:hover:bg-zinc-700/80"
                      }`}
                    title="Rush mode adds +15m prep buffer for this shop"
                  >
                    <FiZap
                      size={13}
                      className={isRushMode ? "text-white animate-bounce shrink-0" : "text-amber-500 shrink-0"}
                    />
                    <span className="truncate">
                      {isRushMode ? "Rush ON" : "Rush Mode"}
                    </span>
                  </button>

                  <button
                    onClick={() => onNavigate(`/shop-earnings?shopId=${shop._id}`)}
                    className="col-span-1 px-2.5 py-2 rounded-xl text-xs font-extrabold bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-2xs shadow-emerald-600/20 flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition"
                    title={`View Financials & Settlement ledger for ${shop.name}`}
                  >
                    <FiDollarSign size={13} className="shrink-0" />
                    <span className="truncate">Payouts</span>
                  </button>

                  <button
                    onClick={() => onOpenCouponModal(shop)}
                    className="col-span-1 px-2.5 py-2 rounded-xl text-xs font-extrabold bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600 text-white shadow-2xs shadow-orange-500/20 flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition"
                    title={`Manage Discount Coupons & Offers for ${shop.name}`}
                  >
                    <FiTag size={13} className="shrink-0" />
                    <span className="truncate">Offers</span>
                  </button>
                </div>
              </div>

              <div className="p-3 sm:p-4 px-4 sm:px-5 flex items-center justify-between gap-3 bg-white dark:bg-zinc-900">
                <div className="flex items-center gap-1 text-[11px] text-gray-400 dark:text-zinc-500 font-medium">
                  <FiClock size={12} className="text-orange-500 shrink-0" />
                  <span>
                    {shop.openTime || "09:00"} - {shop.closeTime || "22:00"}
                  </span>
                </div>

                {isActive ? (
                  <span className="inline-flex items-center gap-1 text-xs font-black text-[#ff4d2d] bg-orange-50 dark:bg-orange-500/10 px-3 py-1.5 rounded-xl border border-orange-200/70 dark:border-orange-500/20">
                    <FiCheck size={13} />
                    <span>Kitchen Active</span>
                  </span>
                ) : (
                  <button
                    onClick={() => {
                      onSwitchShop(shop._id);
                      glassToast(`Switched kitchen view to ${shop.name} (${shop.city || "Outlet"})`, "success");
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gray-100 dark:bg-zinc-800 hover:bg-[#ff4d2d] hover:text-white text-gray-800 dark:text-zinc-200 text-xs font-extrabold transition-all cursor-pointer shadow-2xs active:scale-95"
                  >
                    <span>Manage Kitchen</span>
                    <FiArrowRight size={13} />
                  </button>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>

      <AnimatePresence>
        {statusModalShop && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white dark:bg-zinc-900 rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-gray-200 dark:border-zinc-800 text-center"
            >
              <div
                className={`w-14 h-14 rounded-2xl mx-auto flex items-center justify-center mb-4 ${statusModalShop.isOpen !== false
                  ? "bg-rose-100 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400"
                  : "bg-emerald-100 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400"
                  }`}
              >
                <FiPower size={26} />
              </div>

              <h3 className="text-lg font-black text-gray-900 dark:text-white">
                {statusModalShop.isOpen !== false
                  ? `Pause Orders for ${statusModalShop.name}?`
                  : `Open ${statusModalShop.name} for Orders?`}
              </h3>

              <p className="text-xs text-gray-500 dark:text-zinc-400 mt-2 leading-relaxed">
                {statusModalShop.isOpen !== false
                  ? `Marking ${statusModalShop.name} (${statusModalShop.city || "Branch"}) OFFLINE will prevent customers from placing orders at this location.`
                  : `Going ONLINE will immediately make ${statusModalShop.name} (${statusModalShop.city || "Branch"}) visible on customer search and accept new orders.`}
              </p>

              <div className="flex gap-2.5 mt-6">
                <button
                  onClick={() => setStatusModalShop(null)}
                  className="flex-1 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-zinc-300 font-bold text-xs cursor-pointer hover:bg-gray-50 dark:hover:bg-zinc-800 transition"
                >
                  Cancel
                </button>
                <button
                  disabled={togglingShopId === statusModalShop._id}
                  onClick={() => handleToggleOnlineStatus(statusModalShop)}
                  className={`flex-1 py-2.5 rounded-xl text-white font-bold text-xs cursor-pointer shadow-md transition ${statusModalShop.isOpen !== false
                    ? "bg-rose-600 hover:bg-rose-700 shadow-rose-600/20"
                    : "bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20"
                    }`}
                >
                  {togglingShopId === statusModalShop._id
                    ? "Updating..."
                    : statusModalShop.isOpen !== false
                      ? "Confirm Offline"
                      : "Go Online Now"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default AllShopsSection;