import { motion } from "framer-motion";
import { BiSortAlt2 } from "react-icons/bi";
import { category } from "../../category";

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
      <div className="flex flex-col md:flex-row items-start md:items-end justify-between gap-6 mb-8 pb-4 border-b border-gray-100">
        <div>
          <p className="text-[10px] tracking-[0.15em] text-orange-600/70 font-bold uppercase select-none">
            MENU MANAGEMENT
          </p>
          <h2 className="text-2xl font-black text-gray-900 mt-1 tracking-tight">
            Explore Categories
          </h2>
        </div>

        <div className="group/main relative flex items-center gap-2.5 self-stretch sm:self-auto h-12 px-3.5 rounded-2xl border border-gray-200/70 bg-white shadow-sm hover:shadow-md hover:border-orange-200 transition-all duration-300 select-none">
          <button
            type="button"
            onClick={toggleSortDirection}
            className="relative flex items-center justify-center w-8 h-8 rounded-xl bg-orange-50 border border-orange-100/50 text-[#ff4d2d] shrink-0 cursor-pointer hover:scale-105 active:scale-95 transition-all duration-200"
          >
            <BiSortAlt2 className="text-base" />
          </button>

          <div className="relative flex-1 sm:flex-none min-w-[180px]">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="appearance-none bg-transparent w-full h-9 pl-1 pr-8 rounded-xl text-xs font-bold tracking-wide text-gray-700 hover:text-gray-950 outline-none cursor-pointer z-10 border-none"
            >
              <option value="newest">Added: Newest First</option>
              <option value="rating">Rating: Highest First</option>
              <option value="priceLow">Price: Low to High</option>
              <option value="priceHigh">Price: High to Low</option>
            </select>
            <button
              type="button"
              onClick={toggleSortDirection}
              title={
                sortBy === "priceLow" || isAscending
                  ? "Descending"
                  : "Ascending"
              }
              className="absolute right-0 top-1/2 -translate-y-1/2 z-20 flex items-center justify-center w-6 h-6 rounded-lg bg-gray-50 border border-gray-100 shadow-sm cursor-pointer transition-all duration-200"
            >
              <svg
                className={`w-3 h-3 transition-transform duration-300 ease-out ${
                  sortBy === "priceLow" || isAscending
                    ? "rotate-180 text-orange-500"
                    : "rotate-0 text-gray-500"
                }`}
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth="3"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M19.5 8.25l-7.5 7.5-7.5-7.5"
                />
              </svg>
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-4 mb-10">
        {category.map((t) => {
          const isActive = activeTab === t.category;

          return (
            <button
              key={t.category}
              type="button"
              onClick={() => setActiveTab(t.category)}
              className={`group/btn relative flex flex-col items-center justify-center p-4 rounded-2xl border transition-all duration-300 select-none cursor-pointer outline-none ${
                isActive
                  ? "bg-gradient-to-b from-orange-50/60 to-orange-100/20 border-[#ff4d2d] shadow-md shadow-orange-500/5 scale-[1.02]"
                  : "bg-white border-gray-100 hover:border-orange-200 hover:bg-orange-50/5 hover:shadow-sm"
              }`}
            >
              <div
                className={`w-14 h-14 rounded-full overflow-hidden flex items-center justify-center border transition-all duration-300 pointer-events-none ${
                  isActive
                    ? "border-[#ff4d2d] bg-white scale-105 shadow-sm"
                    : "border-gray-100 bg-gray-50 group-hover/btn:scale-105 group-hover/btn:border-orange-200"
                }`}
              >
                <img
                  src={t.image}
                  alt={t.category}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover/btn:scale-105"
                />
              </div>

              <span
                className={`text-xs mt-3 font-semibold tracking-wide transition-colors duration-200 text-center pointer-events-none whitespace-nowrap overflow-hidden text-ellipsis w-full px-1 ${
                  isActive
                    ? "text-gray-900 font-bold"
                    : "text-gray-500 group-hover/btn:text-gray-800"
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
