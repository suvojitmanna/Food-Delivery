import { FiStar, FiHeart, FiPercent, FiClock, FiChevronRight } from "react-icons/fi";
import { motion } from "framer-motion";

const cardVariants = {
  hidden: { opacity: 0, y: 16 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", stiffness: 130, damping: 18 },
  },
};

const RestaurantCard = ({ shop, isFavorite, onToggleFavorite, onClick }) => {
  return (
    <motion.div
      variants={cardVariants}
      whileHover={{ y: -6 }}
      onClick={onClick}
      className="bg-white dark:bg-zinc-900/90 rounded-[28px] overflow-hidden border border-slate-200/70 dark:border-zinc-800/80 hover:border-orange-300 dark:hover:border-zinc-700 shadow-[0_4px_20px_rgba(0,0,0,0.04)] hover:shadow-[0_16px_36px_rgba(255,77,45,0.09)] dark:hover:shadow-[0_14px_36px_rgba(0,0,0,0.5)] transition-all duration-300 cursor-pointer p-3 sm:p-3.5 group flex flex-col justify-between"
    >
      <div>
        <div className="relative aspect-[16/10] rounded-2xl overflow-hidden bg-slate-100 dark:bg-zinc-800">
          <img
            src={shop.image}
            alt={shop.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />

          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/10 opacity-60 group-hover:opacity-40 transition-opacity" />

          <button
            onClick={(e) => onToggleFavorite(shop._id, e)}
            className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/95 dark:bg-zinc-900/90 backdrop-blur-md flex items-center justify-center shadow-md text-slate-600 dark:text-zinc-300 hover:text-[#ff4d2d] transition-transform active:scale-90 cursor-pointer"
            aria-label="Toggle favorite"
          >
            <FiHeart
              className={`text-sm ${isFavorite ? "fill-[#ff4d2d] text-[#ff4d2d]" : ""}`}
            />
          </button>

          <div className="absolute bottom-2.5 left-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-[10px] font-black px-2.5 py-1 rounded-lg shadow-md uppercase tracking-wider flex items-center gap-1">
            <FiPercent size={11} />
            <span>50% OFF up to ₹100</span>
          </div>

          <div className="absolute bottom-2.5 right-2.5 bg-black/70 backdrop-blur-md text-white text-[10px] font-bold px-2 py-0.5 rounded-lg shadow-sm flex items-center gap-1">
            <FiClock size={10} />
            <span>{shop.deliveryTime || 30} mins</span>
            <span>•</span>
            <span>{shop.distance || "2.5 km"}</span>
          </div>

          {shop.isVeg && (
            <div className="absolute top-3 left-3 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md px-2 py-0.5 rounded-full text-[10px] font-black text-emerald-600 flex items-center gap-1 shadow-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
              <span>PURE VEG</span>
            </div>
          )}
        </div>

        <div className="pt-3 pb-1">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-black text-base sm:text-lg text-slate-900 dark:text-white truncate tracking-tight group-hover:text-[#ff4d2d] transition-colors">
              {shop.name}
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
        </div>
      </div>

      <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-zinc-400">
        <div className="flex items-center gap-1.5 text-slate-600 dark:text-zinc-400 font-medium">
          <span className="text-xs">🛵</span>
          <span>Free delivery above ₹199</span>
        </div>
        <span className="text-[#ff4d2d] font-bold flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
          <span>View Menu</span>
          <FiChevronRight size={12} />
        </span>
      </div>
    </motion.div>
  );
};

export default RestaurantCard;
