import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FiTag, FiZap, FiVolume2, FiVolumeX, FiCheck, FiPower } from "react-icons/fi";
import { FaCrown } from "react-icons/fa6";
import axios from "axios";
import { serverUrl, glassToast, playNotificationSound } from "../../config";
import { useDispatch } from "react-redux";
import { updateShopStatus } from "../../redux/ownerSlice";
import socket from "../../socket";

const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", stiffness: 260, damping: 26 },
  },
};

const OwnerHeader = ({ shopData, onNavigate, onOpenCouponModal }) => {
  const dispatch = useDispatch();
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);
  const [isTogglingRush, setIsTogglingRush] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [showStatusModal, setShowStatusModal] = useState(false);

  const isVerified = !["draft", "under_review", "rejected"].includes(
    shopData?.onboardingStatus
  );
  const isOpen = isVerified && shopData?.isOpen !== false;
  const isRushMode = shopData?.rushMode === true;

  const handleToggleOnlineStatus = async () => {
    if (!isVerified) {
      glassToast(
        shopData?.onboardingStatus === "rejected"
          ? "Verification rejected. Update & resubmit your details first."
          : "Pending Vingo Admin verification — outlet cannot go live yet.",
        "error"
      );
      setShowStatusModal(false);
      return;
    }
    try {
      setIsTogglingStatus(true);
      const nextIsOpen = !isOpen;

      dispatch(updateShopStatus({ shopId: shopData._id, isOpen: nextIsOpen }));

      socket.emit("update-shop-status", {
        shopId: shopData._id,
        isOpen: nextIsOpen,
        rushMode: shopData.rushMode,
        name: shopData.name,
      });

      const res = await axios.post(
        `${serverUrl}/api/shop/toggle-status`,
        { shopId: shopData._id, isOpen: nextIsOpen },
        { withCredentials: true }
      );

      if (res.data?.success) {
        glassToast(
          nextIsOpen
            ? "🟢 Restaurant is now ONLINE & Accepting Orders"
            : "🔴 Restaurant is now PAUSED (Closed)",
          nextIsOpen ? "success" : "error"
        );
      }
      setShowStatusModal(false);
    } catch (error) {
      dispatch(updateShopStatus({ shopId: shopData._id, isOpen }));
      socket.emit("update-shop-status", {
        shopId: shopData._id,
        isOpen,
        rushMode: shopData.rushMode,
        name: shopData.name,
      });
      console.error("Status toggle error:", error);
      glassToast("Failed to update store status", "error");
    } finally {
      setIsTogglingStatus(false);
    }
  };

  const handleToggleRushMode = async () => {
    try {
      setIsTogglingRush(true);
      const nextRush = !isRushMode;

      dispatch(updateShopStatus({ shopId: shopData._id, rushMode: nextRush }));

      socket.emit("update-shop-status", {
        shopId: shopData._id,
        isOpen: shopData.isOpen !== false,
        rushMode: nextRush,
        name: shopData.name,
      });

      const res = await axios.post(
        `${serverUrl}/api/shop/toggle-status`,
        { shopId: shopData._id, rushMode: nextRush },
        { withCredentials: true }
      );

      if (res.data?.success) {
        glassToast(
          nextRush
            ? "⚡ Kitchen Rush Mode Active (+15m prep buffer)"
            : "Standard prep timing restored",
          "success"
        );
      }
    } catch (error) {
      dispatch(updateShopStatus({ shopId: shopData._id, rushMode: isRushMode }));
      socket.emit("update-shop-status", {
        shopId: shopData._id,
        isOpen: shopData.isOpen !== false,
        rushMode: isRushMode,
        name: shopData.name,
      });
      console.error("Rush mode error:", error);
      glassToast("Failed to toggle rush mode", "error");
    } finally {
      setIsTogglingRush(false);
    }
  };

  return (
    <>
      <motion.div
        variants={itemVariants}
        className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-orange-100/70 dark:border-zinc-800 pb-4 -mt-5"
      >
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] tracking-[0.18em] text-[#ff4d2d] font-black uppercase flex items-center gap-1.5">
              <FaCrown className="text-amber-500" />
              {shopData?.isFranchise
                ? `OFFICIAL ${shopData.name?.toUpperCase()} FRANCHISE PARTNER`
                : "VINGO RESTAURANT PARTNER"}
            </span>
            <span className="w-1 h-1 rounded-full bg-gray-300 dark:bg-zinc-700" />
            <span className="text-[10px] font-bold text-gray-500 dark:text-zinc-400">
              ID: {shopData?._id ? shopData._id.slice(-6).toUpperCase() : ""}
            </span>
          </div>

          <h1 className="font-serif text-2xl sm:text-3xl md:text-4xl font-black tracking-tight text-gray-900 dark:text-white m-0 flex flex-wrap items-center gap-2">
            <span>{shopData?.name}</span>
            {shopData?.outletName && (
              <span className="text-xs sm:text-sm font-sans font-extrabold px-2.5 py-0.5 rounded-full bg-orange-100 dark:bg-orange-950/60 text-[#ff4d2d] dark:text-orange-400 border border-orange-200 dark:border-zinc-700">
                {shopData.outletName}
              </span>
            )}
            {isVerified ? (
              <span
                className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-emerald-500 text-white text-[10px] font-black"
                title="Verified Merchant Partner"
              >
                ✓
              </span>
            ) : (
              <span className="text-[10px] font-sans font-black uppercase px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800/50">
                {shopData?.onboardingStatus === "rejected"
                  ? "Rejected"
                  : "Pending Admin Verify"}
              </span>
            )}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start md:self-center">

          <button
            onClick={() => {
              if (!isVerified) {
                glassToast(
                  "Pending Vingo Admin verification — your outlet cannot go live yet.",
                  "error"
                );
                return;
              }
              setShowStatusModal(true);
            }}
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-black transition-all shadow-sm cursor-pointer border ${
              !isVerified
                ? "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60"
                : isOpen
                  ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100"
                  : "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800/60 hover:bg-rose-100"
            }`}
            title={
              isVerified
                ? "Click to toggle restaurant accepting orders"
                : "Locked until Vingo Admin verifies your outlet"
            }
          >
            <span
              className={`w-2 h-2 rounded-full ${
                !isVerified
                  ? "bg-amber-500"
                  : isOpen
                    ? "bg-emerald-500 animate-ping"
                    : "bg-rose-500"
              }`}
            />
            <span>
              {!isVerified
                ? "NOT LIVE (Awaiting Verification)"
                : isOpen
                  ? "ONLINE (Accepting Orders)"
                  : "OFFLINE (Paused)"}
            </span>
          </button>

          <button
            onClick={handleToggleRushMode}
            disabled={isTogglingRush}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all shadow-sm cursor-pointer border ${
              isRushMode
                ? "bg-amber-500 text-white border-amber-600 shadow-amber-500/20"
                : "bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-zinc-300 border-gray-200 dark:border-zinc-700 hover:bg-gray-200"
            }`}
            title="Rush mode adds +15m prep buffer to all orders"
          >
            <FiZap size={13} className={isRushMode ? "animate-bounce" : ""} />
            <span>{isRushMode ? "Rush Mode ON (+15m)" : "Rush Mode"}</span>
          </button>

          <button
            onClick={() => {
              playNotificationSound();
              setSoundEnabled(!soundEnabled);
              glassToast(
                soundEnabled ? "Audio alert verified 🔔" : "Audio unmuted 🔔",
                "success"
              );
            }}
            className="p-2 rounded-full bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-zinc-300 hover:bg-gray-200 dark:hover:bg-zinc-700 transition cursor-pointer border border-gray-200 dark:border-zinc-700"
            title="Kitchen audio chime test"
          >
            {soundEnabled ? (
              <FiVolume2 size={15} className="text-[#ff4d2d]" />
            ) : (
              <FiVolumeX size={15} className="text-gray-400" />
            )}
          </button>

          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => onNavigate("/shop-earnings")}
            className="inline-flex items-center gap-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-full px-4 py-1.5 text-xs font-bold shadow-md shadow-emerald-500/20 cursor-pointer transition"
          >
            💰 Payouts
          </motion.button>

          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={onOpenCouponModal}
            className="inline-flex items-center gap-1.5 bg-gradient-to-r from-orange-500 to-rose-500 text-white rounded-full px-3.5 py-1.5 text-xs font-bold shadow-md shadow-orange-500/20 cursor-pointer transition"
          >
            <FiTag size={13} />
            <span>Offers</span>
          </motion.button>
        </div>
      </motion.div>

      <AnimatePresence>
        {showStatusModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white dark:bg-zinc-900 rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-gray-200 dark:border-zinc-800 text-center"
            >
              <div
                className={`w-14 h-14 rounded-2xl mx-auto flex items-center justify-center mb-4 ${
                  isOpen
                    ? "bg-rose-100 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400"
                    : "bg-emerald-100 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400"
                }`}
              >
                <FiPower size={28} />
              </div>

              <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                {isOpen ? "Pause Incoming Orders?" : "Open Restaurant for Orders?"}
              </h3>
              <p className="text-xs text-gray-500 dark:text-zinc-400 mt-2 leading-relaxed">
                {isOpen
                  ? "Marking your restaurant OFFLINE will prevent new customers from placing orders until you turn it back on."
                  : "Going ONLINE will immediately list your restaurant on customer search and start broadcasting new orders."}
              </p>

              <div className="flex gap-2.5 mt-6">
                <button
                  onClick={() => setShowStatusModal(false)}
                  className="flex-1 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-zinc-300 font-bold text-xs cursor-pointer hover:bg-gray-50 dark:hover:bg-zinc-800 transition"
                >
                  Cancel
                </button>
                <button
                  disabled={isTogglingStatus}
                  onClick={handleToggleOnlineStatus}
                  className={`flex-1 py-2.5 rounded-xl text-white font-bold text-xs cursor-pointer shadow-md transition ${
                    isOpen
                      ? "bg-rose-600 hover:bg-rose-700 shadow-rose-600/20"
                      : "bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20"
                  }`}
                >
                  {isTogglingStatus
                    ? "Updating..."
                    : isOpen
                    ? "Confirm Offline"
                    : "Go Online Now"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};

export default OwnerHeader;
