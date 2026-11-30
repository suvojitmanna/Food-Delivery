import { motion } from "framer-motion";
import { FiClock, FiEdit2, FiMapPin } from "react-icons/fi";
import { getOwnerShopStatusMeta } from "../../utils/shopStatus";

const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", stiffness: 260, damping: 26 },
  },
};

const RestaurantBanner = ({ shopData, onNavigate }) => {
  const statusMeta = getOwnerShopStatusMeta(shopData);
  const isVerified = statusMeta.isVerified;
  const isOpen = statusMeta.isCurrentlyOpen;

  return (
    <motion.div
      variants={itemVariants}
      className="bg-white dark:bg-zinc-900 rounded-md border border-slate-200/80 dark:border-zinc-800 overflow-hidden shadow-xs group transition-colors duration-200"
    >
      <div className="relative h-52 sm:h-72 overflow-hidden bg-zinc-900">
        {shopData.image && (
          <motion.img
            src={shopData.image}
            alt={shopData.name}
            className="w-full h-full object-cover brightness-[0.75] block"
            whileHover={{ scale: 1.02 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />

        <div className="absolute bottom-0 left-0 right-0 p-5 sm:p-7 flex items-end justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full bg-[#ff4d2d]/90 text-white text-[10px] tracking-wider font-extrabold uppercase">
                {shopData.city ? shopData.city.toUpperCase() : "ACTIVE"} · PARTNER
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] tracking-wider font-extrabold uppercase ${
                  !isVerified
                    ? "bg-amber-500/90 text-white"
                    : isOpen
                      ? "bg-emerald-500/90 text-white"
                      : "bg-rose-600/90 text-white"
                }`}
              >
                {!isVerified
                  ? "Pending Verify"
                  : isOpen
                    ? "Shop Open"
                    : "Shop Closed"}
              </span>
              {shopData.fssaiNumber && (
                <span className="px-2.5 py-0.5 rounded-full bg-white/15 backdrop-blur-md text-zinc-100 text-[10px] font-bold">
                  FSSAI: {shopData.fssaiNumber}
                </span>
              )}
            </div>
            <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-white m-0 truncate">
              {shopData.name}
            </h2>
          </div>
          <motion.button
            type="button"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => onNavigate(`/create-edit-shop?mode=edit&shopId=${shopData._id}`)}
            aria-label="Edit restaurant"
            title="Edit restaurant details"
            className="w-11 h-11 rounded-2xl bg-white/95 dark:bg-zinc-800/95 backdrop-blur-md border border-white/20 flex items-center justify-center cursor-pointer text-slate-800 dark:text-zinc-200 hover:bg-[#ff4d2d] hover:text-white shrink-0 shadow-lg transition-all duration-200"
          >
            <FiEdit2 size={17} />
          </motion.button>
        </div>
      </div>

      <div className="px-5 py-4 sm:px-7 flex items-start justify-between gap-4 border-t border-slate-100 dark:border-zinc-800/80 bg-white dark:bg-zinc-900">
        <div className="min-w-0 flex items-start gap-2.5">
          <FiMapPin className="text-[#ff4d2d] mt-1 shrink-0" size={15} />
          <div className="min-w-0">
            <p className="text-[10px] tracking-widest text-slate-400 dark:text-zinc-500 font-extrabold m-0 uppercase">
              Restaurant Address
            </p>
            <p className="text-xs sm:text-sm text-slate-700 dark:text-zinc-300 font-medium mt-0.5 m-0 break-words">
              {shopData.address}
            </p>
          </div>
        </div>
      </div>

      <div className="px-5 py-3.5 sm:px-7 border-t border-slate-100 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="flex items-center gap-1.5 font-bold text-slate-700 dark:text-zinc-300">
            <FiClock className="text-[#ff4d2d]" />
            <span>Operating Hours:</span>
            <span className="text-slate-900 dark:text-white font-extrabold tabular-nums">
              {statusMeta.hoursRange} ({statusMeta.timing.timeText})
            </span>
          </span>
          <span
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
              shopData.scheduleForLater
                ? "bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800/40"
                : "bg-slate-200/70 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400 dark:border dark:border-zinc-700"
            }`}
          >
            {shopData.scheduleForLater ? "📅 Schedule For Later Enabled" : "⚡ Direct Orders Only"}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onNavigate(`/create-edit-shop?mode=edit&shopId=${shopData._id}`)}
          className="text-xs font-extrabold text-[#ff4d2d] hover:underline cursor-pointer flex items-center gap-1"
        >
          Edit Outlet & Timings →
        </button>
      </div>
    </motion.div>
  );
};

export default RestaurantBanner;
