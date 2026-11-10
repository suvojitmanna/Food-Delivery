import { motion } from "framer-motion";

const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", stiffness: 260, damping: 26 },
  },
};

const StatCard = ({ label, value, sub, onClick, isSpecial }) => (
  <motion.div
    variants={itemVariants}
    onClick={onClick}
    className={`bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border ${
      isSpecial
        ? "border-emerald-200 dark:border-emerald-800/60 shadow-emerald-500/5 hover:border-emerald-400"
        : "border-orange-100/60 dark:border-zinc-800 hover:border-orange-300"
    } rounded-2xl p-6 shadow-sm transition-all duration-300 w-full flex flex-col justify-between ${
      onClick ? "cursor-pointer hover:-translate-y-1" : ""
    }`}
  >
    <div>
      <p
        className={`text-[10px] tracking-[0.12em] ${
          isSpecial ? "text-emerald-600 dark:text-emerald-400" : "text-orange-600/70 dark:text-orange-400"
        } font-bold uppercase mb-3`}
      >
        {label}
      </p>
      <p
        className={`font-serif text-3xl sm:text-4xl font-black ${
          isSpecial ? "text-emerald-600 dark:text-emerald-400" : "text-gray-900 dark:text-white"
        } leading-none m-0`}
      >
        {value}
      </p>
    </div>
    <p className="text-xs text-gray-500 dark:text-zinc-400 mt-4 m-0 font-normal flex items-center gap-2 bg-gray-50/60 dark:bg-zinc-800/60 border border-gray-100 dark:border-zinc-700/60 rounded-lg px-2.5 py-1 w-fit transition-colors duration-300">
      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
      <span className="tracking-wide">{sub}</span>
    </p>
  </motion.div>
);

export default StatCard;
