import { motion } from "framer-motion";
import RestaurantCard from "./RestaurantCard";

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.04 },
  },
};

const RestaurantGrid = ({
  city,
  filteredShops,
  favorites,
  onToggleFavorite,
  onNavigate,
  onClearFilters,
}) => {
  return (
    <section className="w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
            Delivery Restaurants in {city}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mt-0.5 font-medium">
            Showing {filteredShops.length} restaurants ready to deliver
          </p>
        </div>
      </div>

      {filteredShops.length === 0 ? (
        <div className="w-full py-16 flex flex-col items-center justify-center text-center bg-white dark:bg-zinc-900/60 rounded-[32px] border border-dashed border-slate-200 dark:border-zinc-800 p-6 shadow-xs">
          <div className="w-16 h-16 rounded-full bg-orange-50 dark:bg-orange-950/40 text-[#ff4d2d] flex items-center justify-center text-3xl mb-3 shadow-xs">
            🍽️
          </div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            No restaurants match your filters
          </h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 max-w-sm">
            Try clearing some filters or search for another dish in {city}.
          </p>
          <button
            onClick={onClearFilters}
            className="mt-4 px-5 py-2.5 bg-gradient-to-r from-[#ff4d2d] to-amber-500 text-white text-xs font-bold rounded-xl shadow-md shadow-orange-500/20 hover:opacity-95 transition-all cursor-pointer"
          >
            Reset All Filters
          </button>
        </div>
      ) : (
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="show"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7"
        >
          {filteredShops.map((shop) => (
            <RestaurantCard
              key={shop._id}
              shop={shop}
              isFavorite={Boolean(favorites[shop._id])}
              onToggleFavorite={onToggleFavorite}
              onClick={() => onNavigate(`/menu/${shop._id}`)}
            />
          ))}
        </motion.div>
      )}
    </section>
  );
};

export default RestaurantGrid;
