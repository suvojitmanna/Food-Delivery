import { motion, AnimatePresence } from "framer-motion";
import { useSelector } from "react-redux";
import { TiShoppingCart } from "react-icons/ti";
import { FiChevronRight } from "react-icons/fi";

const FloatingCartBar = ({ onOpen }) => {
  const carts = useSelector((state) => state.cart.carts);

  const totalRestaurants = Object.keys(carts).length;

  const totalItems = Object.values(carts).reduce((shopTotal, shop) => {
    return (
      shopTotal +
      Object.values(shop.items).reduce(
        (itemTotal, item) => itemTotal + item.quantity,
        0,
      )
    );
  }, 0);

  return (
    <AnimatePresence>
      {totalRestaurants > 0 && (
        <motion.div
          initial={{ y: 100, opacity: 0, scale: 0.95 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: 100, opacity: 0, scale: 0.95 }}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          transition={{ type: "spring", stiffness: 300, damping: 25 }}
          onClick={onOpen}
          className="fixed bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2 z-50 w-[94%] sm:w-[90%] max-w-md bg-neutral-900/95 dark:bg-zinc-900/95 backdrop-blur-xl text-white border border-neutral-700/50 dark:border-zinc-700/60 rounded-2xl sm:rounded-full shadow-2xl shadow-black/40 p-2 sm:p-2.5 pr-4 sm:pr-5 flex items-center justify-between cursor-pointer group overflow-hidden"
        >
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="relative bg-emerald-500 text-white p-2.5 sm:p-3 rounded-xl sm:rounded-full flex items-center justify-center shadow-inner shrink-0">
              <TiShoppingCart className="text-xl sm:text-2xl" />
              <span className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-[#ff4d2d] rounded-full border-2 border-neutral-900"></span>
            </div>

            <div className="flex flex-col min-w-0">
              <h3 className="font-bold text-xs sm:text-sm tracking-wide text-neutral-100 truncate">
                {totalRestaurants}{" "}
                {totalRestaurants > 1 ? "Restaurants" : "Restaurant"}
              </h3>
              <p className="text-[11px] sm:text-xs text-neutral-400 font-medium mt-0.5 truncate">
                {totalItems} item{totalItems > 1 ? "s" : ""} added
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 text-emerald-400 group-hover:text-emerald-300 transition-colors shrink-0">
            <span className="font-semibold text-xs sm:text-sm">View Cart</span>
            <FiChevronRight className="text-base sm:text-lg group-hover:translate-x-1 transition-transform" />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
export default FloatingCartBar;
