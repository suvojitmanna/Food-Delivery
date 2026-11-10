import { FiArrowLeft } from "react-icons/fi";
import { FaStar } from "react-icons/fa";

const CartHeader = ({ shop, distanceInfo, onBack }) => {
  return (
    <header className="sticky top-0 z-50 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md shadow-sm dark:shadow-none border-b border-gray-100 dark:border-zinc-800 px-3.5 sm:px-6 py-2.5 sm:py-3.5 flex items-center justify-between">
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
        <button
          onClick={onBack}
          className="p-1.5 -ml-1 rounded-full hover:bg-gray-100 dark:hover:bg-zinc-800 active:scale-90 transition-transform cursor-pointer shrink-0"
        >
          <FiArrowLeft size={22} className="text-gray-800 dark:text-zinc-200" />
        </button>
        <div className="flex flex-col min-w-0">
          <h1 className="font-extrabold text-base sm:text-xl text-gray-900 dark:text-white leading-tight truncate max-w-[150px] xs:max-w-[210px] sm:max-w-[340px] md:max-w-none">
            {shop?.name || "Checkout"}
          </h1>
          <p className="text-[11px] sm:text-xs text-gray-500 dark:text-zinc-400 font-medium mt-0.5 flex items-center gap-1 truncate">
            <span className="w-1.5 h-1.5 rounded-full bg-[#24963F] shrink-0"></span>
            <span className="truncate">{distanceInfo.distance} • {distanceInfo.time}</span>
          </p>
        </div>
      </div>

      <div className="flex flex-col items-center bg-[#24963F] text-white rounded-xl shadow-sm overflow-hidden shrink-0 ml-2">
        <div className="px-2.5 sm:px-3 py-1 sm:py-1.5 flex items-center gap-1 font-bold text-sm sm:text-lg">
          {shop?.rating || "4.2"} <FaStar className="text-[11px] sm:text-[12px]" />
        </div>
        <div className="bg-white dark:bg-zinc-800 text-gray-500 dark:text-zinc-300 text-[8px] sm:text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 sm:py-1 w-full text-center border-t border-gray-100 dark:border-zinc-700">
          {shop?.totalReviews >= 1000
            ? `${(shop.totalReviews / 1000).toFixed(1)}k`
            : shop?.totalReviews || "1k+"}{" "}
          Ratings
        </div>
      </div>
    </header>
  );
};

export default CartHeader;
