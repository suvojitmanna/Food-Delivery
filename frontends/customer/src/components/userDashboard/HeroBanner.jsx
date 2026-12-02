import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { FaCrown } from "react-icons/fa6";
import { sanitizeUserGold } from "../../utils/goldMembership";

const HeroBanner = ({ greeting, userName, city }) => {
  const navigate = useNavigate();
  const { userData, platformSettings } = useSelector((state) => state.user);
  const membership = sanitizeUserGold(userData);
  const goldConfig = platformSettings?.goldConfig || { minOrderValue: 199, maxFreeDeliveryKm: 7, enabled: true };

  return (
    <div className="relative overflow-hidden rounded-[32px] bg-gradient-to-br from-white via-orange-50/50 to-amber-50/40 dark:from-zinc-900 dark:via-zinc-900/90 dark:to-orange-950/20 border border-orange-100/80 dark:border-zinc-800/80 p-6 sm:p-8 shadow-[0_8px_30px_rgba(255,77,45,0.05)] dark:shadow-none mt-10 sm:-mt-3">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8">
        <div className=" max-w-xl flex-1 ">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-50 dark:bg-[#ff4d2d]/20 border border-orange-200/60 dark:border-transparent text-[#ff4d2d] text-xs font-bold">
            <span className="w-2 h-2 rounded-full bg-[#ff4d2d] animate-pulse"></span>
            <span>
              {greeting}, {userName?.split(" ")[0] || "Foodie"}
            </span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight leading-tight">
            Craving delicious food in{" "}
            <span className="bg-gradient-to-r from-[#ff4d2d] via-orange-500 to-amber-500 bg-clip-text text-transparent capitalize">
              {city}
            </span>
            ?
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 font-medium">
            Order from premier partner kitchens, prepared fresh and delivered fast.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-2 text-[11px] font-bold text-slate-700 dark:text-zinc-300">
            <span className="px-2.5 py-1 rounded-xl bg-white/90 dark:bg-zinc-800/80 border border-slate-200/70 dark:border-zinc-700/60 flex items-center gap-1.5 shadow-xs">
              ⚡ 30-min Express
            </span>
            <span className="px-2.5 py-1 rounded-xl bg-white/90 dark:bg-zinc-800/80 border border-slate-200/70 dark:border-zinc-700/60 flex items-center gap-1.5 shadow-xs">
              🛡️ Verified Kitchens
            </span>
            {goldConfig?.enabled !== false && (
              <button
                type="button"
                onClick={() => navigate("/gold")}
                className={`px-3 py-1 rounded-xl border flex items-center gap-1.5 shadow-xs cursor-pointer transition-transform active:scale-95 ${
                  membership.isActive
                    ? "bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-300 dark:from-zinc-950 dark:via-amber-950 dark:to-zinc-950 text-amber-950 dark:text-amber-300 border-amber-400 dark:border-amber-400/60"
                    : "bg-gradient-to-r from-amber-100 to-yellow-100 dark:from-amber-950/50 dark:to-yellow-950/30 text-amber-900 dark:text-amber-300 border-amber-300/80 dark:border-amber-700/50 hover:brightness-95"
                }`}
              >
                <FaCrown className="text-amber-600 dark:text-amber-400" size={12} />
                <span>
                  {membership.isActive
                    ? `Gold Active • ₹${membership.totalSaved} saved`
                    : `Vingo Gold • Free delivery ₹${goldConfig.minOrderValue ?? 199}+`}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default HeroBanner;
