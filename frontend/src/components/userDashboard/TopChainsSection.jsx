import { useRef } from "react";
import { FiChevronLeft, FiChevronRight } from "react-icons/fi";
import { isShopCurrentlyOpen } from "../../utils/scheduleHelper";

const TopChainsSection = ({ shops, city, onNavigate }) => {
  const brandsRef = useRef(null);

  const scrollBrands = (direction) => {
    if (brandsRef.current) {
      brandsRef.current.scrollBy({
        left: direction === "left" ? -300 : 300,
        behavior: "smooth",
      });
    }
  };

  const onlineShops = (shops || []).filter((shop) => isShopCurrentlyOpen(shop));
  if (onlineShops.length === 0) return null;

  return (
    <section className="w-full -mt-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            Top restaurant chains in {city}
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5 font-medium">
            Popular food chains trusted by thousands
          </p>
        </div>
        <div className="hidden sm:flex gap-2">
          <button
            onClick={() => scrollBrands("left")}
            aria-label="Previous brands"
            className="w-8 h-8 rounded-full bg-white dark:bg-zinc-900 shadow-xs border border-slate-200/80 dark:border-zinc-800 flex items-center justify-center text-slate-700 dark:text-zinc-300 hover:text-[#ff4d2d] hover:border-[#ff4d2d] cursor-pointer transition-colors"
          >
            <FiChevronLeft size={16} />
          </button>
          <button
            onClick={() => scrollBrands("right")}
            aria-label="Next brands"
            className="w-8 h-8 rounded-full bg-white dark:bg-zinc-900 shadow-xs border border-slate-200/80 dark:border-zinc-800 flex items-center justify-center text-slate-700 dark:text-zinc-300 hover:text-[#ff4d2d] hover:border-[#ff4d2d] cursor-pointer transition-colors"
          >
            <FiChevronRight size={16} />
          </button>
        </div>
      </div>

      <div
        ref={brandsRef}
        className="flex items-center gap-4 sm:gap-5 overflow-x-auto scrollbar-none scroll-smooth"
      >
        {onlineShops.slice(0, 8).map((shop) => (
          <div
            key={shop._id}
            onClick={() => onNavigate(`/menu/${shop._id}`)}
            className="flex-shrink-0 w-36 sm:w-44 bg-white dark:bg-zinc-900 rounded-3xl border border-slate-200/70 dark:border-zinc-800/80 p-3.5 shadow-[0_2px_12px_rgba(0,0,0,0.03)] hover:shadow-md hover:border-orange-200 dark:hover:border-zinc-700 transition-all cursor-pointer flex flex-col items-center text-center group"
          >
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden border border-slate-100 dark:border-zinc-800 mb-2.5 shadow-inner">
              <img
                src={shop.image}
                alt={shop.name}
                className="w-full h-full object-cover group-hover:scale-108 transition-transform duration-300"
              />
            </div>
            <h4 className="font-bold text-sm text-slate-800 dark:text-zinc-100 truncate w-full group-hover:text-[#ff4d2d] transition-colors">
              {shop.name}
            </h4>
            {shop.rushMode ? (
              <p className="text-[11px] font-extrabold text-amber-600 dark:text-amber-400 mt-1 flex items-center justify-center gap-1">
                <span>⚡</span>
                <span>{(shop.deliveryTime || 30) + 15} mins • Rush</span>
              </p>
            ) : (
              <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                {shop.deliveryTime || 30} mins
              </p>
            )}
          </div>
        ))}
      </div>
    </section>
  );
};

export default TopChainsSection;
