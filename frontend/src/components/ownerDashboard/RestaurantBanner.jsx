import { motion } from "framer-motion";
import { FiClock } from "react-icons/fi";

const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", stiffness: 260, damping: 26 },
  },
};

const RestaurantBanner = ({ shopData, onNavigate }) => {
  return (
    <motion.div
      variants={itemVariants}
      className="bg-white dark:bg-zinc-900 rounded-3xl border border-orange-100/60 dark:border-zinc-800 overflow-hidden shadow-[0_20px_50px_-20px_rgba(0,0,0,0.05)] dark:shadow-none group -mt-3 transition-colors duration-200"
    >
      <div className="relative h-56 sm:h-80 overflow-hidden">
        <motion.img
          src={shopData.image}
          alt={shopData.name}
          className="w-full h-full object-cover brightness-[0.7] block"
          whileHover={{ scale: 1.02 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />

        <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8 flex items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[10px] tracking-[0.15em] font-bold text-orange-300 mb-1.5 uppercase truncate">
              {shopData.city ? shopData.city.toUpperCase() : "ACTIVE"} ·
              PREMIUM PARTNER
            </p>
            <h2 className="font-serif text-2xl sm:text-4xl font-black tracking-tight text-white m-0 truncate">
              {shopData.name}
            </h2>
          </div>
          <motion.button
            whileHover={{
              backgroundColor: "#ff4d2d",
              borderColor: "#ff4d2d",
              color: "#ffffff",
              scale: 1.05,
            }}
            whileTap={{ scale: 0.95 }}
            onClick={() => onNavigate("/create-edit-shop")}
            aria-label="Edit restaurant"
            className="w-11 h-11 rounded-2xl bg-white/95 dark:bg-zinc-800/90 backdrop-blur-md border border-gray-200/60 dark:border-zinc-700 flex items-center justify-center cursor-pointer text-gray-800 dark:text-zinc-200 flex-shrink-0 text-sm shadow-md transition-all duration-300"
          >
            ✏
          </motion.button>
        </div>
      </div>

      <div className="px-6 py-5 sm:px-8 flex items-center justify-between border-t border-gray-50 dark:border-zinc-800/80 bg-white dark:bg-zinc-900 transition-colors duration-200">
        <div className="min-w-0">
          <p className="text-[9px] tracking-widest text-gray-400 dark:text-zinc-500 font-bold m-0 uppercase">
            RESTAURANT ADDRESS
          </p>
          <p className="text-xs sm:text-sm text-gray-600 dark:text-zinc-300 font-normal mt-1 m-0 break-words">
            {shopData.address}
          </p>
        </div>
      </div>

      <div className="px-6 py-4 sm:px-8 border-t border-gray-100 dark:border-zinc-800 bg-orange-50/40 dark:bg-zinc-950/60 flex flex-wrap items-center justify-between gap-4 transition-colors duration-200">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <span className="flex items-center gap-1.5 font-bold text-gray-700 dark:text-zinc-300">
            <FiClock className="text-[#ff4d2d]" />
            <span>Operating Hours:</span>
            <span className="text-gray-900 dark:text-white font-extrabold">{shopData.openTime || "09:00"} - {shopData.closeTime || "22:00"}</span>
          </span>
          <span className="flex items-center gap-1.5 font-bold">
            <span className={`px-2.5 py-0.5 rounded-full text-[11px] ${shopData.scheduleForLater ? "bg-green-100 text-green-700 border border-green-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800/40" : "bg-gray-100 text-gray-600 dark:bg-zinc-800 dark:text-zinc-400 dark:border dark:border-zinc-700"}`}>
              {shopData.scheduleForLater ? "📅 Schedule For Later Orders Enabled" : "⚡ Direct Orders Only"}
            </span>
          </span>
        </div>
        <button
          onClick={() => onNavigate(`/create-edit-shop?mode=edit&shopId=${shopData._id}`)}
          className="text-xs font-bold text-[#ff4d2d] dark:text-[#ff6b4a] hover:underline cursor-pointer flex items-center gap-1"
        >
          Edit Outlet & Timings →
        </button>
      </div>
    </motion.div>
  );
};

export default RestaurantBanner;
