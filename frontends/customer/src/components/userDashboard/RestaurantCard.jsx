import { FiStar, FiHeart, FiClock, FiChevronRight } from "react-icons/fi";
import { FaCrown } from "react-icons/fa6";
import { useSelector } from "react-redux";
import { motion } from "framer-motion";
import { getShopTimingInfo } from "../../utils/scheduleHelper";
import { isUserGoldActive } from "../../utils/goldMembership";
import ShopOfferBadge from "../ShopOfferBadge";

const cardVariants = {
  hidden: { opacity: 0, y: 16 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", stiffness: 130, damping: 18 },
  },
};

const RestaurantCard = ({ shop, isFavorite, onToggleFavorite, onClick }) => {
  const { userData, platformSettings } = useSelector((state) => state.user);
  const timing = getShopTimingInfo(shop);
  const isOffline = !timing.isCurrentlyOpen;
  const isRushMode = shop?.rushMode === true && !isOffline;
  const goldEnabled = platformSettings?.goldConfig?.enabled !== false;
  const isGoldPartner = goldEnabled && shop?.isGoldPartner !== false;
  const userGoldActive = goldEnabled && isUserGoldActive(userData);
  const goldDiscountPct = Number(shop?.goldExtraDiscountPercent ?? 10);
  const maxFreeKm = Number(platformSettings?.goldConfig?.maxFreeDeliveryKm ?? 7);
  const minGoldMov = Number(platformSettings?.goldConfig?.minOrderValue ?? 199);
  const withinGoldKm = shop?.distanceKm == null || Number(shop.distanceKm) <= maxFreeKm;

  return (
    <motion.div
      variants={cardVariants}
      whileHover={{ y: isOffline ? 0 : -6 }}
      onClick={onClick}
      className={`bg-white dark:bg-zinc-900/90 rounded-[28px] overflow-hidden border ${
        isOffline
          ? "border-rose-200/60 dark:border-rose-950/40 opacity-90"
          : isRushMode
          ? "border-amber-300/80 dark:border-amber-800/60 hover:border-amber-400 dark:hover:border-amber-700"
          : "border-slate-200/70 dark:border-zinc-800/80 hover:border-orange-300 dark:hover:border-zinc-700"
      } shadow-[0_4px_20px_rgba(0,0,0,0.04)] hover:shadow-[0_16px_36px_rgba(255,77,45,0.09)] dark:hover:shadow-[0_14px_36px_rgba(0,0,0,0.5)] transition-all duration-300 cursor-pointer p-3 sm:p-3.5 group flex flex-col justify-between`}
    >
      <div>
        <div className="relative aspect-[16/10] rounded-2xl overflow-hidden bg-slate-100 dark:bg-zinc-800">
          <img
            src={shop.image}
            alt={shop.name}
            className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ${
              isOffline ? "grayscale contrast-75 brightness-75" : ""
            }`}
          />

          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/10 opacity-60 group-hover:opacity-40 transition-opacity" />

          {isOffline && (
            <div className="absolute inset-0 bg-black/70 backdrop-blur-[2px] flex flex-col items-center justify-center p-3 text-center z-10">
              <span className="px-3 py-1 rounded-full bg-rose-600 text-white text-xs font-black uppercase tracking-wider shadow-lg flex items-center gap-1.5 animate-pulse">
                <span className="w-2 h-2 rounded-full bg-white"></span>
                <span>CLOSED</span>
              </span>
              <span className="text-xs text-rose-200 mt-1.5 font-bold">
                {timing.nextOpenText || "Opens next day"}
              </span>
              <span className="text-[10px] text-zinc-300 mt-0.5 font-medium">
                Timing: {timing.formattedOpen} – {timing.formattedClose}
              </span>
            </div>
          )}

          <button
            onClick={(e) => onToggleFavorite(shop._id, e)}
            className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/95 dark:bg-zinc-900/90 backdrop-blur-md flex items-center justify-center shadow-md text-slate-600 dark:text-zinc-300 hover:text-[#ff4d2d] transition-transform active:scale-90 cursor-pointer z-20"
            aria-label="Toggle favorite"
          >
            <FiHeart
              className={`text-sm ${isFavorite ? "fill-[#ff4d2d] text-[#ff4d2d]" : ""}`}
            />
          </button>


          {!isOffline && isRushMode && (
            <div className="absolute bottom-2.5 left-2.5 bg-gradient-to-r from-amber-600 to-orange-600 text-white text-[10px] font-black px-2.5 py-1 rounded-lg shadow-md uppercase tracking-wider flex items-center gap-1 z-10 animate-pulse">
              <span>⚡</span>
              <span>RUSH HOUR</span>
            </div>
          )}

          <div className="absolute bottom-2.5 right-2.5 bg-black/70 backdrop-blur-md text-white text-[10px] font-bold px-2 py-0.5 rounded-lg shadow-sm flex items-center gap-1 z-10">
            <FiClock size={10} className={isRushMode ? "text-amber-400" : ""} />
            <span>{isRushMode ? (shop.deliveryTime || 30) + 15 : (shop.deliveryTime || 30)} mins</span>
            <span>•</span>
            <span>{shop.distance || "2.5 km"}</span>
          </div>

          <div className="absolute top-3 left-3 flex flex-col gap-1.5 z-10">
            {isGoldPartner && (
              <div className="bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 dark:from-zinc-950 dark:via-amber-950 dark:to-zinc-950 text-amber-950 dark:text-amber-300 border border-amber-500/60 dark:border-amber-400/50 px-2.5 py-0.5 rounded-full text-[10px] font-black flex items-center gap-1 shadow-md uppercase tracking-wider">
                <FaCrown size={9} className="text-amber-900 dark:text-amber-400" />
                <span>
                  GOLD{goldDiscountPct > 0 ? ` • ${goldDiscountPct}% OFF` : ""}
                </span>
              </div>
            )}
            {shop.isVeg && (
              <div className="bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md px-2 py-0.5 rounded-full text-[10px] font-black text-emerald-600 flex items-center gap-1 shadow-sm">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                <span>PURE VEG</span>
              </div>
            )}
            {isRushMode && (
              <div className="bg-amber-500 text-white px-2 py-0.5 rounded-full text-[9px] font-extrabold flex items-center gap-1 shadow-sm uppercase tracking-wider">
                <span>⚡</span>
                <span>Busy</span>
              </div>
            )}
          </div>
        </div>

        <div className="pt-3 pb-1">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-black text-base sm:text-lg text-slate-900 dark:text-white truncate tracking-tight group-hover:text-[#ff4d2d] transition-colors flex items-center gap-1.5">
              <span>{shop.name}</span>
              {isOffline ? (
                <span className="text-[10px] px-1.5 py-0.5 rounded font-extrabold bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 shrink-0">
                  Offline
                </span>
              ) : isRushMode ? (
                <span className="text-[10px] px-1.5 py-0.5 rounded font-extrabold bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 shrink-0">
                  Rush Mode
                </span>
              ) : (
                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" title="Online now" />
              )}
            </h3>
            <div className="bg-emerald-600 text-white text-xs font-black px-2 py-0.5 rounded-lg flex items-center gap-1 shrink-0 shadow-xs">
              <span>{shop.rating || 4.2}</span>
              <FiStar size={10} className="fill-white" />
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400 mt-1">
            <p className="truncate max-w-[65%] font-medium">
              {Array.isArray(shop.categories) &&
                shop.categories.length > 0
                ? shop.categories.slice(0, 3).join(", ")
                : shop.address ||
                [shop.city, shop.state]
                  .filter(Boolean)
                  .join(", ") ||
                "North Indian, Fast Food"}
            </p>
            <span className="font-semibold text-slate-700 dark:text-zinc-300 shrink-0">
              ₹{shop.priceForTwo || 300} for two
            </span>
          </div>

          {!isOffline && shop.bestOffer && (
            <ShopOfferBadge bestOffer={shop.bestOffer} className="mt-2.5" />
          )}
        </div>
      </div>

      <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-zinc-400">
        {isOffline ? (
          <div className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400 font-bold truncate max-w-[70%]">
            <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
            <span className="truncate">{timing.nextOpenText || "Closed right now"}</span>
          </div>
        ) : isRushMode ? (
          <div className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-bold">
            <span className="text-xs animate-bounce">⚡</span>
            <span className="truncate max-w-[200px]">Delivery partner busy • Delay expected</span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 font-medium">
            {userGoldActive && isGoldPartner && withinGoldKm ? (
              <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300 font-extrabold">
                <FaCrown size={10} className="text-amber-500" />
                <span>FREE delivery ₹{minGoldMov}+</span>
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                <span>
                  {shop.deliveryFee > 0 ? `Delivery ₹${shop.deliveryFee}` : "Accepting orders"}
                </span>
              </span>
            )}
          </div>
        )}
        <span
          className={`font-bold flex items-center gap-1 transition-transform ${
            isOffline
              ? "text-rose-500 dark:text-rose-400"
              : "text-[#ff4d2d] group-hover:translate-x-0.5"
          }`}
        >
          <span>{isOffline ? "Closed" : "View Menu"}</span>
          <FiChevronRight size={12} />
        </span>
      </div>
    </motion.div>
  );
};

export default RestaurantCard;
