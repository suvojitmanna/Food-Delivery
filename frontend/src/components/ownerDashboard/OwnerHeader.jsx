import { motion } from "framer-motion";
import { FiTag } from "react-icons/fi";

const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", stiffness: 260, damping: 26 },
  },
};

const OwnerHeader = ({ shopName, onNavigate, onOpenCouponModal }) => {
  return (
    <motion.div
      variants={itemVariants}
      className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-orange-100/70 dark:border-zinc-800 pb-2 -mt-5"
    >
      <div>
        <p className="text-[10px] tracking-[0.15em] text-orange-600/70 dark:text-orange-400 font-bold mb-1 uppercase">
          PARTNER DASHBOARD
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl font-black tracking-tight text-gray-900 dark:text-white m-0">
          Welcome back,{" "}
          <span className="text-[#ff4d2d]">{shopName}</span>
        </h1>
      </div>
      <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-center">
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => onNavigate("/shop-earnings")}
          className="inline-flex items-center gap-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-full px-4 py-1.5 text-xs font-bold shadow-md shadow-emerald-500/20 cursor-pointer transition"
        >
          💰 View Earnings →
        </motion.button>
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={onOpenCouponModal}
          className="inline-flex items-center gap-1.5 bg-gradient-to-r from-orange-500 to-rose-500 text-white rounded-full px-4 py-1.5 text-xs font-bold shadow-md shadow-orange-500/20 cursor-pointer transition"
        >
          <FiTag size={13} />
          <span>Offers & Coupons</span>
        </motion.button>
        <div className="inline-flex items-center gap-2 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-100/80 dark:border-emerald-900/40 rounded-full px-3.5 py-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-semibold shadow-sm">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block animate-pulse" />
          Live on platform
        </div>
      </div>
    </motion.div>
  );
};

export default OwnerHeader;
