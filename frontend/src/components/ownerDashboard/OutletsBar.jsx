import { motion } from "framer-motion";
import { FiMapPin, FiCheck, FiPlus } from "react-icons/fi";

const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", stiffness: 260, damping: 26 },
  },
};

const OutletsBar = ({ myShops, shopData, onSwitchShop, onNavigate }) => {
  return (
    <motion.div
      variants={itemVariants}
      className="bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md rounded-2xl p-4 border border-orange-100/70 dark:border-zinc-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 -mt-3"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-gray-700 dark:text-zinc-300 flex items-center gap-1.5">
          <FiMapPin className="text-[#ff4d2d]" />
          Your Outlets ({myShops?.length || 1}):
        </span>
        <div className="flex flex-wrap gap-1.5">
          {(myShops && myShops.length > 0 ? myShops : [shopData]).map((s) => (
            <button
              key={s._id}
              onClick={() => onSwitchShop(s._id)}
              className={`px-3 py-1 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${shopData?._id === s._id
                  ? "bg-[#ff4d2d] text-white shadow-xs"
                  : "bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-zinc-300 hover:bg-orange-50 dark:hover:bg-zinc-700"
                }`}
            >
              <span>{s.name}</span>
              <span className="text-[10px] opacity-80 font-normal">
                ({s.outletName || s.city})
              </span>
              {shopData?._id === s._id && <FiCheck size={12} />}
            </button>
          ))}
        </div>
      </div>
      <button
        onClick={() => onNavigate("/create-edit-shop?mode=new")}
        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-orange-50 dark:bg-zinc-800 border border-orange-200 dark:border-zinc-700 text-[#ff4d2d] hover:bg-[#ff4d2d] hover:text-white text-xs font-bold transition cursor-pointer self-start sm:self-auto shadow-2xs"
      >
        <FiPlus size={14} /> Add New Outlet / Branch
      </button>
    </motion.div>
  );
};

export default OutletsBar;
