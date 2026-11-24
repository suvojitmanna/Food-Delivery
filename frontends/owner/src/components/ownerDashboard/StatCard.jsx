import { motion } from "framer-motion";
import { FiArrowUpRight } from "react-icons/fi";

const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", stiffness: 260, damping: 26 },
  },
};

const StatCard = ({ label, value, sub, onClick, isSpecial, icon: Icon }) => (
  <motion.div
    variants={itemVariants}
    onClick={onClick}
    className={`relative overflow-hidden bg-white dark:bg-zinc-900 border ${
      isSpecial
        ? "border-emerald-200/90 dark:border-emerald-800/60 hover:border-emerald-400 dark:hover:border-emerald-600"
        : "border-slate-200/80 dark:border-zinc-800 hover:border-orange-300 dark:hover:border-zinc-700"
    } rounded-2xl p-5 shadow-xs transition-all duration-300 w-full flex flex-col justify-between group ${
      onClick ? "cursor-pointer hover:-translate-y-0.5 hover:shadow-md" : ""
    }`}
  >
    <div className="flex items-start justify-between gap-3">
      <p
        className={`text-[11px] tracking-wider font-extrabold uppercase ${
          isSpecial
            ? "text-emerald-600 dark:text-emerald-400"
            : "text-slate-400 dark:text-zinc-500"
        }`}
      >
        {label}
      </p>

      {Icon ? (
        <div
          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
            isSpecial
              ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400"
              : "bg-orange-50 dark:bg-orange-950/40 text-[#ff4d2d]"
          }`}
        >
          <Icon size={17} />
        </div>
      ) : onClick ? (
        <FiArrowUpRight className="text-emerald-500 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
      ) : null}
    </div>

    <div className="mt-3">
      <p
        className={`text-2xl sm:text-3xl font-black tracking-tight tabular-nums leading-none m-0 ${
          isSpecial ? "text-emerald-600 dark:text-emerald-400" : "text-slate-900 dark:text-white"
        }`}
      >
        {value}
      </p>
    </div>

    <div className="mt-4 pt-3 border-t border-slate-100 dark:border-zinc-800/80 flex items-center gap-2 text-xs text-slate-500 dark:text-zinc-400 font-medium">
      <span
        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
          isSpecial ? "bg-emerald-500 animate-pulse" : "bg-[#ff4d2d]"
        }`}
      />
      <span className="truncate">{sub}</span>
    </div>
  </motion.div>
);

export default StatCard;
