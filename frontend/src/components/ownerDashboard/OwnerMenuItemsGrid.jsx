import { motion, AnimatePresence } from "framer-motion";
import OwnerItemCard from "../ownerItemCard";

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
          className="bg-gradient-to-b from-white to-gray-50/40 backdrop-blur-md border border-dashed border-gray-200 hover:border-orange-200/80 rounded-2xl p-10 sm:p-16 text-center flex flex-col items-center shadow-sm transition-colors duration-300"
        >
          <div className="w-14 h-14 rounded-2xl bg-orange-50 flex items-center justify-center mb-5 border border-orange-100/50 text-[#ff4d2d]">
            <svg
              className="w-6 h-6"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2.5}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 4.5v15m7.5-7.5h-15"
              />
            </svg>
          </div>

          <h3 className="font-sans text-base font-bold text-gray-900 mb-2 tracking-tight">
            {activeTab === "All"
              ? "Your menu is empty"
              : `No items in ${activeTab}`}
          </h3>
          <p className="text-xs sm:text-sm text-gray-400 leading-relaxed max-w-sm mx-auto mb-8 font-normal">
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
            <svg
              className="w-3.5 h-3.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2.5}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3"
              />
            </svg>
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
