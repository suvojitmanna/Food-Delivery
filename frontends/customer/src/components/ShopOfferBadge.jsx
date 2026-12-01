import { FiTag } from "react-icons/fi";

const ShopOfferBadge = ({ bestOffer, className = "" }) => {
  if (!bestOffer) return null;

  return (
    <div
      className={`px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-orange-50 via-rose-50/70 to-amber-50 dark:from-rose-950/40 dark:via-orange-950/30 dark:to-amber-950/30 border border-orange-200/70 dark:border-rose-900/40 flex items-center justify-between gap-2 text-[11px] ${className}`}
    >
      <span className="font-extrabold text-[#E23744] dark:text-rose-400 flex items-center gap-1.5 truncate">
        <FiTag size={12} className="shrink-0" />
        <span className="truncate">{bestOffer.label}</span>
      </span>
      <span className="font-mono font-black text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-white/90 dark:bg-zinc-900/90 text-slate-800 dark:text-zinc-200 border border-dashed border-orange-300 dark:border-rose-700/60 shrink-0">
        {bestOffer.code}
      </span>
    </div>
  );
};

export default ShopOfferBadge;
