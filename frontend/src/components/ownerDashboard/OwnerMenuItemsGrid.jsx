import { motion, AnimatePresence } from "framer-motion";
import OwnerItemCard from "../ownerItemCard";
import { PlusIcon, ArrowRightIcon } from "../SvgIcons";

const OwnerMenuItemsGrid = ({ processedItems, activeTab, onNavigate }) => {
  return (
    <AnimatePresence mode="wait">
      {processedItems.length === 0 ? (
        <motion.div
          key={`empty-${activeTab}`}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          className="bg-gradient-to-b from-white to-gray-50/40 dark:from-zinc-900 dark:to-zinc-900/60 backdrop-blur-md border border-dashed border-gray-200 dark:border-zinc-800 hover:border-orange-200/80 dark:hover:border-zinc-700 rounded-2xl p-10 sm:p-16 text-center flex flex-col items-center shadow-sm transition-colors duration-300"
        >
          <div className="w-14 h-14 rounded-2xl bg-orange-50 dark:bg-zinc-800/80 flex items-center justify-center mb-5 border border-orange-100/50 dark:border-zinc-700 text-[#ff4d2d]">
            <PlusIcon size={24} strokeWidth={2.5} />
          </div>

          <h3 className="font-sans text-base font-bold text-gray-900 dark:text-white mb-2 tracking-tight">
            {activeTab === "All"
              ? "Your menu is empty"
              : `No items in ${activeTab}`}
          </h3>
          <p className="text-xs sm:text-sm text-gray-400 dark:text-zinc-400 leading-relaxed max-w-sm mx-auto mb-8 font-normal">
            {activeTab === "All"
              ? "Add your first dish to start receiving orders through the platform."
              : `You haven't listed any dishes under the ${activeTab.toLowerCase()} category yet.`}
          </p>

          <motion.button
            whileHover={{ scale: 1.02, backgroundColor: "#ea3d1d" }}
            whileTap={{ scale: 0.98 }}
            onClick={() => onNavigate("/add-item")}
            className="inline-flex items-center gap-2 bg-[#ff4d2d] text-white border-none rounded-xl px-6 py-3 text-xs font-bold cursor-pointer font-sans transition-all duration-200 shadow-md shadow-orange-500/10"
          >
            Add a dish
            <ArrowRightIcon size={14} strokeWidth={2.5} />
          </motion.button>
        </motion.div>
      ) : (
        <motion.div
          key={`grid-${activeTab}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="grid grid-cols-1 gap-4 w-full"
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
