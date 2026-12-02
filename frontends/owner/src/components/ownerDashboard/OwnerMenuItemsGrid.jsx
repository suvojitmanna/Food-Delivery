import { motion, AnimatePresence } from "framer-motion";
import OwnerItemCard from "../ownerItemCard";
import { PlusIcon, ArrowRightIcon } from "../common/SvgIcons";

const OwnerMenuItemsGrid = ({ processedItems, activeTab, onNavigate }) => {
  return (
    <AnimatePresence mode="wait">
      {processedItems.length === 0 ? (
        <motion.div
          key={`empty-${activeTab}`}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="bg-white dark:bg-zinc-900 border border-dashed border-slate-300 dark:border-zinc-800 rounded-3xl p-10 sm:p-14 text-center flex flex-col items-center shadow-xs"
        >
          <div className="w-14 h-14 rounded-2xl bg-orange-50 dark:bg-zinc-800 flex items-center justify-center mb-4 border border-orange-100 dark:border-zinc-700 text-[#ff4d2d]">
            <PlusIcon size={24} strokeWidth={2.5} />
          </div>

          <h3 className="text-base font-extrabold text-slate-900 dark:text-white mb-1.5 tracking-tight">
            {activeTab === "All"
              ? "No matching dishes found"
              : `No items in ${activeTab}`}
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 leading-relaxed max-w-sm mx-auto mb-6">
            {activeTab === "All"
              ? "Add your first dish or adjust your stock/search filters."
              : `You haven't listed any dishes matching this filter under ${activeTab.toLowerCase()}.`}
          </p>

          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => onNavigate("/add-item")}
            className="inline-flex items-center gap-2 bg-[#ff4d2d] hover:bg-[#e53e1f] text-white rounded-xl px-6 py-3 text-xs font-extrabold cursor-pointer transition shadow-md shadow-orange-500/20"
          >
            <span>Add a dish</span>
            <ArrowRightIcon size={14} strokeWidth={2.5} />
          </motion.button>
        </motion.div>
      ) : (
        <motion.div
          key={`grid-${activeTab}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="grid grid-cols-1 lg:grid-cols-0 gap-4 w-full"
        >
          {processedItems.map((item) => (
            <OwnerItemCard data={item} key={item.id ?? item._id} />
          ))}
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default OwnerMenuItemsGrid;
