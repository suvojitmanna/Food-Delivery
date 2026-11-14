import { motion } from "framer-motion";
import { FiShoppingBag } from "react-icons/fi";

const CartEmptyState = ({ onNavigate }) => {
  return (
    <div className="min-h-screen bg-[#f8f8f8] dark:bg-[#0c0c0e] flex flex-col items-center justify-center p-6 text-center font-sans text-slate-800 dark:text-zinc-100 transition-colors duration-200">
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", damping: 20, stiffness: 200 }}
        className="w-32 h-32 bg-white dark:bg-zinc-900 rounded-full shadow-lg flex items-center justify-center text-gray-300 dark:text-zinc-600 mb-6 border border-gray-100 dark:border-zinc-800"
      >
        <FiShoppingBag size={50} />
      </motion.div>
      <h2 className="text-2xl font-black text-gray-900 dark:text-white mb-2">
        Your cart is empty
      </h2>
      <p className="text-gray-500 dark:text-zinc-400 mb-8 max-w-[280px]">
        Good food is always cooking! Go ahead, order some yummy items from the
        menu.
      </p>
      <button
        onClick={onNavigate}
        className="bg-[#E23744] text-white px-8 py-3.5 rounded-xl font-bold shadow-lg shadow-red-500/30 active:scale-95 transition-all cursor-pointer"
      >
        Browse Restaurants
      </button>
    </div>
  );
};

export default CartEmptyState;
