import { motion } from "framer-motion";

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.08, delayChildren: 0.02 },
  },
};

const fadeUp = {
  hidden: { opacity: 0, y: 12 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", stiffness: 220, damping: 24 },
  },
};

const EmptyState = ({ onNavigate }) => (
  <motion.div
    initial="hidden"
    animate="show"
    variants={containerVariants}
    className="flex flex-col items-center justify-center min-h-[calc(100vh-120px)] text-center px-4 max-w-xl mx-auto"
  >
    <motion.div
      variants={fadeUp}
      className="inline-flex items-center gap-2 bg-orange-50 dark:bg-zinc-800/80 border border-orange-100 dark:border-zinc-700 rounded-full px-4 py-1.5 text-[11px] tracking-wider text-[#ff4d2d] dark:text-orange-400 mb-8 font-bold uppercase shadow-sm shadow-orange-500/5 transition-colors duration-200"
    >
      ✦ Restaurant owner portal
    </motion.div>

    <motion.div
      variants={fadeUp}
      className="w-20 h-20 rounded-3xl bg-gradient-to-b from-white to-orange-50/30 dark:from-zinc-800 dark:to-zinc-900 border border-orange-100/80 dark:border-zinc-800 flex items-center justify-center mx-auto mb-8 text-3xl shadow-[0_10px_30px_-10px_rgba(255,77,45,0.1)] transition-colors duration-200"
    >
      🍽️
    </motion.div>

    <motion.h1
      variants={fadeUp}
      className="font-serif text-4xl sm:text-5xl lg:text-6xl font-black leading-[1.1] tracking-tight text-gray-900 dark:text-white mb-4 transition-colors duration-200"
    >
      List your restaurant{" "}
      <em className="not-italic text-[#ff4d2d] relative inline-block">today</em>
    </motion.h1>

    <motion.p
      variants={fadeUp}
      className="text-sm sm:text-base leading-relaxed text-gray-500 dark:text-zinc-400 max-w-md mx-auto mb-10 font-normal transition-colors duration-200"
    >
      Join our curated network of culinary partners and bring your kitchen to
      thousands of local food lovers.
    </motion.p>

    <motion.button
      variants={fadeUp}
      whileHover={{ backgroundColor: "#ea3d1d", y: -2, scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      onClick={() => onNavigate("/create-edit-shop")}
      className="inline-flex items-center gap-2 bg-[#ff4d2d] text-white border-none rounded-2xl px-8 py-4 text-xs sm:text-sm font-bold cursor-pointer font-sans shadow-lg shadow-orange-500/20 transition-all duration-300 tracking-wide"
    >
      Add your restaurant →
    </motion.button>
  </motion.div>
);

export default EmptyState;
