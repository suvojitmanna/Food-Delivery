import { motion } from "framer-motion";
import { BiSortAlt2 } from "react-icons/bi";
import { category } from "../../category";
import { ChevronDownIcon } from "../SvgIcons";

const MenuCategoryFilter = ({
  activeTab,
  setActiveTab,
  sortBy,
  setSortBy,
  isAscending,
  toggleSortDirection,
}) => {
  return (
    <>
      <div className="flex flex-col md:flex-row items-start md:items-end justify-between gap-6 mb-2 pb-4 border-b border-gray-100 dark:border-zinc-800 -mt-3 transition-colors duration-200">
        <div>
          <p className="text-[10px] tracking-[0.15em] text-orange-600/70 dark:text-orange-400 font-bold uppercase select-none">
            MENU MANAGEMENT
          </p>
          <h2 className="text-2xl font-black text-gray-900 dark:text-white mt-1 tracking-tight">
            Explore Categories
          </h2>
        </div>

        <div className="group/main relative flex items-center gap-2.5 self-stretch sm:self-auto h-12 px-3.5 rounded-2xl border border-gray-200/70 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm hover:shadow-md hover:border-orange-200 dark:hover:border-zinc-700 transition-all duration-300 select-none">
          <button
            type="button"
            onClick={toggleSortDirection}
            className="relative flex items-center justify-center w-8 h-8 rounded-xl bg-orange-50 dark:bg-zinc-800 border border-orange-100/50 dark:border-zinc-700 text-[#ff4d2d] shrink-0 cursor-pointer hover:scale-105 active:scale-95 transition-all duration-200"
          >
            <BiSortAlt2 className="text-base" />
          </button>

          <div className="relative flex-1 sm:flex-none min-w-[180px]">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="appearance-none bg-transparent w-full h-9 pl-1 pr-8 rounded-xl text-xs font-bold tracking-wide text-gray-700 dark:text-zinc-200 hover:text-gray-950 dark:hover:text-white outline-none cursor-pointer z-10 border-none"
            >
              <option value="newest" className="bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-200">Added: Newest First</option>
              <option value="rating" className="bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-200">Rating: Highest First</option>
              <option value="priceLow" className="bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-200">Price: Low to High</option>
              <option value="priceHigh" className="bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-200">Price: High to Low</option>
            </select>
            <button
              type="button"
              onClick={toggleSortDirection}
              title={
                sortBy === "priceLow" || isAscending
                  ? "Descending"
                  : "Ascending"
              }
              className="absolute right-0 top-1/2 -translate-y-1/2 z-20 flex items-center justify-center w-6 h-6 rounded-lg bg-gray-50 dark:bg-zinc-800 border border-gray-100 dark:border-zinc-700 shadow-sm cursor-pointer transition-all duration-200"
            >
              <ChevronDownIcon
                className={`w-3 h-3 transition-transform duration-300 ease-out ${sortBy === "priceLow" || isAscending
                    ? "rotate-180 text-orange-500"
                    : "rotate-0 text-gray-500 dark:text-zinc-400"
                  }`}
                strokeWidth={3}
              />
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-4 mb-6 -mt-2">
        {category.map((t) => {
          const isActive = activeTab === t.category;

          return (
            <button
              key={t.category}
              type="button"
              onClick={() => setActiveTab(t.category)}
              className={`group/btn relative flex flex-col items-center justify-center p-4 rounded-2xl border transition-all duration-300 select-none cursor-pointer outline-none ${isActive
                  ? "bg-gradient-to-b from-orange-50/60 to-orange-100/20 dark:from-orange-950/30 dark:to-orange-900/10 border-[#ff4d2d] dark:border-[#ff4d2d] shadow-md shadow-orange-500/5 scale-[1.02]"
                  : "bg-white dark:bg-zinc-900 border-gray-100 dark:border-zinc-800 hover:border-orange-200 dark:hover:border-zinc-700 hover:bg-orange-50/5 dark:hover:bg-zinc-800/40 hover:shadow-sm"
                }`}
            >
              <div className={`w-14 h-14 rounded-full overflow-hidden flex items-center justify-center border transition-all duration-300 pointer-events-none ${isActive
                  ? "border-[#ff4d2d] bg-white dark:bg-zinc-800 scale-105 shadow-sm"
                  : "border-gray-100 dark:border-zinc-800 bg-gray-50 dark:bg-zinc-800/80 group-hover/btn:scale-105 group-hover/btn:border-orange-200 dark:group-hover/btn:border-zinc-700"
                }`}
              >
                <img
                  src={t.image}
                  alt={t.category}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover/btn:scale-105"
                />
              </div>

              <span className={`text-xs mt-3 font-semibold tracking-wide transition-colors duration-200 text-center pointer-events-none whitespace-nowrap overflow-hidden text-ellipsis w-full px-1 ${isActive
                  ? "text-gray-900 dark:text-white font-bold"
                  : "text-gray-500 dark:text-zinc-400 group-hover/btn:text-gray-800 dark:group-hover/btn:text-zinc-200"
                }`}
              >
                {t.category}
              </span>

              {isActive && (
                <motion.div
                  layoutId="activeTabUnderlineIndicator"
                  className="absolute bottom-1.5 w-6 h-1 bg-[#ff4d2d] rounded-full"
                  transition={{ type: "spring", stiffness: 350, damping: 25 }}
                />
              )}
            </button>
          );
        })}
      </div>
    </>
  );
};

export default MenuCategoryFilter;
