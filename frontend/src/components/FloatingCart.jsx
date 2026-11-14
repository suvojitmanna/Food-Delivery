import { motion, AnimatePresence } from "framer-motion";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { TiShoppingCart } from "react-icons/ti";
import { FiChevronRight } from "react-icons/fi";

const FloatingCartBar = ({ onOpen }) => {
  const navigate = useNavigate();
  const carts = useSelector((state) => state.cart.carts);

  const activeCarts = Object.entries(carts || {}).filter(
    ([, c]) => c?.items && Object.keys(c.items).length > 0
  );
  const totalRestaurants = activeCarts.length;

  const totalItems = activeCarts.reduce((shopTotal, [, shop]) => {
    return (
      shopTotal +
      Object.values(shop.items || {}).reduce(
        (itemTotal, item) => itemTotal + item.quantity,
        0
      )
    );
  }, 0);

  const handleActionClick = (e) => {
    e.stopPropagation();
    if (totalRestaurants > 1) {
      navigate("/multi-cart");
    } else if (totalRestaurants === 1) {
      navigate(`/cart/${activeCarts[0][0]}`);
    } else {
      onOpen?.();
    }
  };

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
          className="fixed bottom-1 sm:bottom-6 left-1/2 -translate-x-1/2 z-50 w-[94%] sm:w-[90%] max-w-md bg-neutral-900/95 dark:bg-zinc-900/95 backdrop-blur-xl text-white border border-neutral-700/50 dark:border-zinc-700/60 rounded-2xl sm:rounded-full shadow-2xl shadow-black/40 p-2 sm:p-2.5 pr-3 sm:pr-4 flex items-center justify-between cursor-pointer group overflow-hidden"
        >
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
            <div className="relative bg-emerald-500 text-white p-2.5 sm:p-3 rounded-xl sm:rounded-full flex items-center justify-center shadow-inner shrink-0">
              <TiShoppingCart className="text-xl sm:text-2xl" />
              <span className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-[#ff4d2d] rounded-full border-2 border-neutral-900"></span>
            </div>

            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-xs sm:text-sm tracking-wide text-neutral-100 truncate">
                  {totalRestaurants}{" "}
                  {totalRestaurants > 1 ? "Restaurants" : "Restaurant"}
                </h3>
                {totalRestaurants > 1 && (
                  <span className="bg-amber-400 text-amber-950 text-[10px] font-black px-1.5 py-0.2 rounded-md uppercase">
                    Multi-Cart
                  </span>
                )}
              </div>
              <p className="text-[11px] sm:text-xs text-neutral-400 font-medium mt-0.5 truncate">
                {totalItems} item{totalItems > 1 ? "s" : ""} added
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleActionClick}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl sm:rounded-full font-black text-xs sm:text-sm transition-all shrink-0 cursor-pointer shadow-md active:scale-95 ${
              totalRestaurants > 1
                ? "bg-[#24963F] hover:bg-[#1f8236] text-white"
                : "bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25"
            }`}
          >
            <span>{totalRestaurants > 1 ? "Check Out All" : "View Cart"}</span>
            <FiChevronRight className="text-base" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default FloatingCartBar;
