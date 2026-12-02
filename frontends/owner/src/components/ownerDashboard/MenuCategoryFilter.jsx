import { motion } from "framer-motion";
import { BiSortAlt2 } from "react-icons/bi";
import { FiSearch, FiX } from "react-icons/fi";
import { category } from "../../category";
import { ChevronDownIcon } from "../common/SvgIcons";

const MenuCategoryFilter = ({
  activeTab,
  setActiveTab,
  sortBy,
  setSortBy,
  isAscending,
  toggleSortDirection,
  shopData,
  menuSearch = "",
  setMenuSearch,
  availabilityFilter = "all",
  setAvailabilityFilter,
  availabilityCounts = { total: 0, available: 0, unavailable: 0 },
}) => {
  return (
    <div className="mb-5">
      <div className="flex flex-col md:flex-row items-start md:items-end justify-between gap-4 mb-4 pb-4 border-b border-slate-200/70 dark:border-zinc-800 sm:-mt-3">
        <div>
          <p className="text-[10px] tracking-[0.16em] text-[#ff4d2d] font-extrabold uppercase select-none">
            Menu Management
          </p>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-0.5 tracking-tight">
            Explore Categories
          </h2>
        </div>

        <div className="flex items-center gap-2 self-stretch sm:self-auto h-11 px-3 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xs hover:border-orange-200 dark:hover:border-zinc-700 transition-all select-none">
          <button
            type="button"
            onClick={toggleSortDirection}
            className="flex items-center justify-center w-7 h-7 rounded-lg bg-orange-50 dark:bg-zinc-800 text-[#ff4d2d] shrink-0 cursor-pointer hover:scale-105 active:scale-95 transition"
            title="Toggle sort direction"
          >
            <BiSortAlt2 className="text-base" />
          </button>

          <div className="relative flex-1 sm:flex-none min-w-[175px]">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="appearance-none bg-transparent w-full h-8 pl-1 pr-7 rounded-lg text-xs font-bold text-slate-700 dark:text-zinc-200 outline-none cursor-pointer border-none"
            >
              <option value="newest" className="bg-white dark:bg-zinc-900">
                Added: Newest First
              </option>
              <option value="rating" className="bg-white dark:bg-zinc-900">
                Rating: Highest First
              </option>
              <option value="priceLow" className="bg-white dark:bg-zinc-900">
                Price: Low to High
              </option>
              <option value="priceHigh" className="bg-white dark:bg-zinc-900">
                Price: High to Low
              </option>
            </select>
            <button
              type="button"
              onClick={toggleSortDirection}
              title={sortBy === "priceLow" || isAscending ? "Descending" : "Ascending"}
              className="absolute right-0 top-1/2 -translate-y-1/2 flex items-center justify-center w-6 h-6 rounded-md bg-slate-100 dark:bg-zinc-800 cursor-pointer transition"
            >
              <ChevronDownIcon className={`w-3 h-3 transition-transform duration-300 ${sortBy === "priceLow" || isAscending
                ? "rotate-180 text-[#ff4d2d]"
                : "rotate-0 text-slate-500 dark:text-zinc-400"
                }`}
                strokeWidth={3}
              />
            </button>
          </div>
        </div>
      </div>
      <div className="mb-5 bg-white dark:bg-zinc-900 rounded-2xl p-4 border border-slate-200/80 dark:border-zinc-800 shadow-xs flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div>
          <p className="text-[10px] tracking-wider text-orange-600 dark:text-orange-400 font-extrabold uppercase">
            Dish Availability Control
          </p>
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
            {shopData?.name || "Restaurant"} ({shopData?.outletName || shopData?.city || "Current Outlet"})
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:w-56">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
            <input
              type="text"
              value={menuSearch}
              onChange={(e) => setMenuSearch?.(e.target.value)}
              placeholder="Search dishes..."
              className="w-full h-9 pl-8 pr-7 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200/80 dark:border-zinc-700 text-xs font-medium text-slate-800 dark:text-zinc-100 placeholder:text-slate-400 focus:outline-none focus:border-[#ff4d2d]"
            />
            {menuSearch && (
              <button
                type="button"
                onClick={() => setMenuSearch?.("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <FiX size={12} />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 bg-slate-100/80 dark:bg-zinc-800/80 p-1 rounded-xl border border-slate-200/70 dark:border-zinc-700">
            <button
              type="button"
              onClick={() => setAvailabilityFilter?.("all")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${availabilityFilter === "all"
                ? "bg-[#ff4d2d] text-white shadow-xs"
                : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white"
                }`}
            >
              All ({availabilityCounts?.total ?? 0})
            </button>
            <button
              type="button"
              onClick={() => setAvailabilityFilter?.("available")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer ${availabilityFilter === "available"
                ? "bg-emerald-600 text-white shadow-xs"
                : "text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-zinc-700"
                }`}
            >
              <span>🟢 In Stock</span>
              <span>({availabilityCounts?.available ?? 0})</span>
            </button>
            <button
              type="button"
              onClick={() => setAvailabilityFilter?.("unavailable")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer ${availabilityFilter === "unavailable"
                ? "bg-rose-600 text-white shadow-xs"
                : "text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-zinc-700"
                }`}
            >
              <span>🔴 Out of Stock</span>
              <span>({availabilityCounts?.unavailable ?? 0})</span>
            </button>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-11 gap-2.5">
        {category.map((t) => {
          const isActive = activeTab === t.category;

          return (
            <button
              key={t.category}
              type="button"
              onClick={() => setActiveTab(t.category)}
              className={`group/btn relative flex flex-col items-center justify-center p-2.5 rounded-2xl border transition-all duration-200 select-none cursor-pointer outline-none ${isActive
                ? "bg-orange-50/80 dark:bg-orange-950/30 border-[#ff4d2d] shadow-sm"
                : "bg-white dark:bg-zinc-900 border-slate-200/70 dark:border-zinc-800 hover:border-orange-200 dark:hover:border-zinc-700"
                }`}
            >
              <div className={`w-11 h-11 rounded-full overflow-hidden flex items-center justify-center border transition-all duration-200 pointer-events-none ${isActive
                ? "border-[#ff4d2d] scale-105 shadow-xs"
                : "border-slate-100 dark:border-zinc-800 group-hover/btn:scale-105"
                }`}
              >
                <img
                  src={t.image}
                  alt={t.category}
                  className="w-full h-full object-cover"
                />
              </div>

              <span className={`text-[11px] mt-2 font-bold tracking-tight transition-colors text-center pointer-events-none truncate w-full ${isActive
                ? "text-[#ff4d2d]"
                : "text-slate-600 dark:text-zinc-400 group-hover/btn:text-slate-900 dark:group-hover/btn:text-zinc-200"
                }`}
              >
                {t.category}
              </span>

              {isActive && (
                <motion.div
                  layoutId="activeTabUnderlineIndicator"
                  className="absolute bottom-1 w-5 h-0.5 bg-[#ff4d2d] rounded-full"
                  transition={{ type: "spring", stiffness: 350, damping: 25 }}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default MenuCategoryFilter;
