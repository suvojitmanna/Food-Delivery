import { MdOutlineAccountBalanceWallet } from "react-icons/md";
import { FiChevronRight, FiCheckCircle, FiTrendingUp } from "react-icons/fi";

const EarningsSummaryCard = ({ summary, onNavigate }) => {
  const todayEarnings = Number(summary?.todayEarnings || 0);
  const todayDeliveries = Number(summary?.todayDeliveries || 0);
  const availableForCashout = Number(summary?.availableForCashout || 0);

  return (
    <div
      onClick={onNavigate}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onNavigate?.();
        }
      }}
      className="bg-white dark:bg-zinc-900 rounded-3xl p-4 border border-gray-200/80 dark:border-zinc-800 shadow-sm hover:shadow-md transition-all cursor-pointer active:scale-[0.99]"
    >
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <MdOutlineAccountBalanceWallet size={20} />
          </div>
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-zinc-500">
              Today&apos;s Pocket
            </p>
            <h3 className="text-sm font-black text-gray-900 dark:text-white leading-tight">
              Earnings &amp; Payouts
            </h3>
          </div>
        </div>

        <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#E23744] bg-rose-50 dark:bg-rose-950/40 px-3 py-1.5 rounded-full">
          Details <FiChevronRight size={14} />
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-100 dark:border-emerald-900/40 px-3 py-2.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            Earned Today
          </p>
          <p className="text-lg font-black text-gray-900 dark:text-white tabular-nums mt-0.5">
            ₹{todayEarnings.toFixed(0)}
          </p>
        </div>

        <div className="rounded-2xl bg-gray-50 dark:bg-zinc-800/70 border border-gray-100 dark:border-zinc-800 px-3 py-2.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-zinc-400 flex items-center gap-1">
            <FiCheckCircle size={10} className="text-[#E23744]" /> Trips
          </p>
          <p className="text-lg font-black text-gray-900 dark:text-white tabular-nums mt-0.5">
            {todayDeliveries}
          </p>
        </div>

        <div className="rounded-2xl bg-gray-50 dark:bg-zinc-800/70 border border-gray-100 dark:border-zinc-800 px-3 py-2.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-zinc-400 flex items-center gap-1">
            <FiTrendingUp size={10} className="text-emerald-500" /> Cashout
          </p>
          <p className="text-lg font-black text-gray-900 dark:text-white tabular-nums mt-0.5">
            ₹{availableForCashout.toFixed(0)}
          </p>
        </div>
      </div>
    </div>
  );
};

export default EarningsSummaryCard;
