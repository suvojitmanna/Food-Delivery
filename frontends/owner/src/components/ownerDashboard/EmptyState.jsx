import { motion } from "framer-motion";
import { FiZap, FiTrendingUp, FiLayers, FiArrowRight } from "react-icons/fi";
import { MdSoupKitchen } from "react-icons/md";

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

const highlights = [
  {
    icon: MdSoupKitchen,
    title: "Live Kitchen KDS",
    desc: "Accept orders with custom prep times & print KOT slips.",
    color: "text-[#ff4d2d] bg-orange-50 dark:bg-orange-950/40 border-orange-200/60 dark:border-orange-900/40",
  },
  {
    icon: FiLayers,
    title: "Menu & 86'd Control",
    desc: "Toggle dish stock & prices with instant customer sync.",
    color: "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 border-blue-200/60 dark:border-blue-900/40",
  },
  {
    icon: FiTrendingUp,
    title: "Instant Payouts Hub",
    desc: "Track daily revenue trends, commissions & bank settlements.",
    color: "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200/60 dark:border-emerald-900/40",
  },
];

const EmptyState = ({ onNavigate }) => (
  <motion.div
    initial="hidden"
    animate="show"
    variants={containerVariants}
    className="flex flex-col items-center justify-center min-h-[calc(100vh-140px)] text-center px-4 max-w-3xl mx-auto py-8"
  >
    <motion.div
      variants={fadeUp}
      className="inline-flex items-center gap-2 bg-orange-50 dark:bg-zinc-900 border border-orange-200/70 dark:border-zinc-800 rounded-full px-4 py-1.5 text-[11px] tracking-wider text-[#ff4d2d] dark:text-orange-400 mb-6 font-extrabold uppercase shadow-xs"
    >
      <FiZap className="text-amber-500" />
      <span>Restaurant Partner Portal</span>
    </motion.div>

    <motion.div
      variants={fadeUp}
      className="w-20 h-20 rounded-3xl bg-gradient-to-br from-[#ff4d2d]/10 via-orange-50 to-amber-50 dark:from-zinc-800 dark:to-zinc-900 border border-orange-200/60 dark:border-zinc-800 flex items-center justify-center mx-auto mb-6 text-4xl shadow-lg shadow-orange-500/5"
    >
      🍽️
    </motion.div>

    <motion.h1
      variants={fadeUp}
      className="text-4xl sm:text-5xl lg:text-6xl font-black leading-[1.08] tracking-tight text-slate-900 dark:text-white mb-4"
    >
      List your restaurant{" "}
      <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#ff4d2d] to-amber-500">
        today
      </span>
    </motion.h1>

    <motion.p
      variants={fadeUp}
      className="text-sm sm:text-base leading-relaxed text-slate-500 dark:text-zinc-400 max-w-lg mx-auto mb-8 font-medium"
    >
      Join our curated network of culinary partners and bring your kitchen to
      thousands of local food lovers with real-time order & menu tools.
    </motion.p>

    <motion.button
      variants={fadeUp}
      whileHover={{ y: -2, scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      onClick={() => onNavigate("/create-edit-shop")}
      className="inline-flex items-center gap-2.5 bg-gradient-to-r from-[#ff4d2d] to-orange-500 hover:from-[#e83e1f] hover:to-orange-600 text-white rounded-2xl px-8 py-4 text-sm font-extrabold cursor-pointer shadow-lg shadow-orange-500/25 transition-all tracking-wide"
    >
      <span>Add your restaurant</span>
      <FiArrowRight size={16} />
    </motion.button>

    <motion.div
      variants={fadeUp}
      className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full mt-12 text-left"
    >
      {highlights.map((item) => {
        const Icon = item.icon;
        return (
          <div
            key={item.title}
            className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 shadow-xs"
          >
            <div className={`w-10 h-10 rounded-xl border flex items-center justify-center mb-3 ${item.color}`}>
              <Icon size={18} />
            </div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              {item.title}
            </h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 leading-relaxed">
              {item.desc}
            </p>
          </div>
        );
      })}
    </motion.div>
  </motion.div>
);

export default EmptyState;
