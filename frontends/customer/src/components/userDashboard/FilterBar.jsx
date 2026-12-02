import { FiFilter, FiStar, FiClock, FiX } from "react-icons/fi";
import { FaCrown } from "react-icons/fa6";
import { MdOutlineCurrencyRupee } from "react-icons/md";
import FilterDropdown from "./FilterDropdown";

const FilterBar = ({
  selectedSort,
  setSelectedSort,
  selectedRating,
  setSelectedRating,
  selectedDeliveryTime,
  setSelectedDeliveryTime,
  selectedVeg,
  setSelectedVeg,
  selectedGoldOnly,
  setSelectedGoldOnly,
  goldEnabled = true,
  openFilter,
  setOpenFilter,
  hasActiveFilters,
  clearAllFilters,
  filteredCount,
}) => {
  return (
    <div className="sticky top-15 z-30 bg-[#F8FAFC]/95 dark:bg-[black]/95 backdrop-blur-md py-2 border-y border-slate-200/50 dark:border-zinc-800/50 transition-colors -mt-4 -mb-4">
      <div className="flex items-center gap-2.5 justify-between">
        <div className="flex items-center gap-2.5 overflow-x-auto scrollbar-none py-1">
          <FilterDropdown
            id="sort"
            label="Sort By"
            icon={<FiFilter className="text-sm" />}
            value={selectedSort}
            defaultValue="Relevance"
            openFilter={openFilter}
            setOpenFilter={setOpenFilter}
            options={[
              {
                value: "Cost: Low to High",
                label: "Cost: Low to High",
                icon: <MdOutlineCurrencyRupee className="text-sm text-emerald-600" />,
              },
              {
                value: "Cost: High to Low",
                label: "Cost: High to Low",
                icon: <MdOutlineCurrencyRupee className="text-sm text-rose-500" />,
              },
            ]}
            onChange={setSelectedSort}
          />

          <FilterDropdown
            id="rating"
            label="Rating"
            icon={<FiStar className="text-amber-500 fill-amber-500 text-xs" />}
            value={selectedRating}
            openFilter={openFilter}
            setOpenFilter={setOpenFilter}
            options={[
              {
                value: "4.5+",
                label: "4.5+ Rating",
                icon: <FiStar className="text-amber-500 fill-amber-500 text-xs" />,
              },
              {
                value: "4.0+",
                label: "4.0+ Rating",
                icon: <FiStar className="text-amber-500 fill-amber-500 text-xs" />,
              },
              {
                value: "3.5+",
                label: "3.5+ Rating",
                icon: <FiStar className="text-amber-500 fill-amber-500 text-xs" />,
              },
              {
                value: "below-3.5",
                label: "Less than 3.5",
                icon: <FiStar className="text-slate-400 text-xs" />,
              },
            ]}
            onChange={setSelectedRating}
          />

          <FilterDropdown
            id="delivery"
            label="Delivery Time"
            icon={<FiClock className="text-[#ff4d2d] text-sm" />}
            value={selectedDeliveryTime}
            openFilter={openFilter}
            setOpenFilter={setOpenFilter}
            options={[
              {
                value: "Under 15 min",
                label: "Under 15 min",
                icon: <FiClock className="text-emerald-500 text-xs" />,
              },
              {
                value: "15-30 min",
                label: "15–30 min",
                icon: <FiClock className="text-[#ff4d2d] text-xs" />,
              },
              {
                value: "30-45 min",
                label: "30–45 min",
                icon: <FiClock className="text-orange-500 text-xs" />,
              },
              {
                value: "45+ min",
                label: "45+ min",
                icon: <FiClock className="text-slate-400 text-xs" />,
              },
            ]}
            onChange={setSelectedDeliveryTime}
          />

          <FilterDropdown
            id="veg"
            label="Pure Veg"
            icon={
              <span className="w-2 h-2 rounded-full border border-emerald-600 bg-emerald-600" />
            }
            value={selectedVeg}
            openFilter={openFilter}
            setOpenFilter={setOpenFilter}
            options={[
              {
                value: "Pure Veg",
                label: "Pure Veg",
                icon: (
                  <span className="w-2.5 h-2.5 rounded-full border border-emerald-600 bg-emerald-600" />
                ),
              },
              {
                value: "Non-Veg",
                label: "Non-Veg",
                icon: (
                  <span className="w-2.5 h-2.5 rounded-full border border-rose-600 bg-rose-600" />
                ),
              },
              {
                value: "All",
                label: "All Restaurants",
                icon: (
                  <span className="w-2.5 h-2.5 rounded-full border border-slate-400 bg-transparent" />
                ),
              },
            ]}
            onChange={setSelectedVeg}
          />

          {goldEnabled && (
            <button
              type="button"
              onClick={() => setSelectedGoldOnly?.(!selectedGoldOnly)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer shrink-0 whitespace-nowrap border shadow-xs ${selectedGoldOnly
                  ? "bg-gradient-to-r from-amber-400 to-yellow-400 dark:from-zinc-950 dark:via-amber-950 dark:to-zinc-950 text-zinc-950 dark:text-amber-300 border-amber-500 dark:border-amber-400/80"
                  : "bg-white dark:bg-zinc-900 text-amber-700 dark:text-amber-300 border-amber-300/70 dark:border-amber-800/50 hover:bg-amber-50 dark:hover:bg-amber-950/30"
                }`}
            >
              <FaCrown
                className={selectedGoldOnly ? "text-zinc-950 dark:text-amber-400" : "text-amber-500 dark:text-amber-400"}
                size={12}
              />
              <span>Gold Offers</span>
            </button>
          )}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="px-3 py-2 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 flex items-center gap-1.5 transition-all cursor-pointer shrink-0 whitespace-nowrap shadow-xs"
            >
              <FiX size={14} />
              <span>Clear All</span>
            </button>
          )}
        </div>

        <div className="ml-auto hidden md:flex items-center text-xs font-bold text-slate-400 shrink-0">
          <span>
            {filteredCount} restaurants
          </span>
        </div>
      </div>
    </div>
  );
};

export default FilterBar;
