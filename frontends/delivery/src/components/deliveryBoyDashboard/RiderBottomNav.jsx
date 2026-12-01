import { useLocation, useNavigate } from "react-router-dom";
import { FiShield } from "react-icons/fi";
import { MdOutlineAccountBalanceWallet } from "react-icons/md";
import { RiEBikeLine } from "react-icons/ri";

const RiderBottomNav = ({ requestsCount = 0, isDutyOnline = false }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const pathname = location.pathname;

  const tabs = [
    {
      label: "Orders",
      path: "/",
      icon: RiEBikeLine,
      badge: requestsCount > 0 ? requestsCount : null,
      liveDot: isDutyOnline,
    },
    {
      label: "Earnings",
      path: "/delivery-earnings",
      icon: MdOutlineAccountBalanceWallet,
    },
    {
      label: "Partner ID",
      path: "/partner-registration",
      icon: FiShield,
    },
  ];

  return (
    <nav
      aria-label="Rider navigation"
      className="fixed bottom-0 inset-x-0 z-40 flex justify-center pointer-events-none px-3 pb-3 sm:pb-4"
    >
      <div className="pointer-events-auto w-full max-w-xl bg-white/95 dark:bg-zinc-950/95 backdrop-blur-xl border border-gray-200/80 dark:border-zinc-800 rounded-2xl shadow-[0_10px_35px_-10px_rgba(0,0,0,0.2)] dark:shadow-[0_10px_35px_-10px_rgba(0,0,0,0.75)] px-2 py-1.5 flex items-center justify-around">
        {tabs.map((tab) => {
          const isActive = pathname === tab.path;
          const Icon = tab.icon;
          return (
            <button
              key={tab.path}
              type="button"
              onClick={() => navigate(tab.path)}
              className={`relative flex-1 flex flex-col items-center justify-center gap-0.5 py-2 px-3 rounded-xl transition-all cursor-pointer ${
                isActive
                  ? "text-[#E23744] bg-rose-50/90 dark:bg-rose-950/35"
                  : "text-gray-500 dark:text-zinc-400 hover:text-gray-800 dark:hover:text-zinc-200 hover:bg-gray-50 dark:hover:bg-zinc-900"
              }`}
            >
              <div className="relative">
                <Icon size={20} />
                {tab.badge ? (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#E23744] text-white text-[10px] font-black flex items-center justify-center shadow-sm">
                    {tab.badge}
                  </span>
                ) : tab.liveDot ? (
                  <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-zinc-950" />
                ) : null}
              </div>
              <span
                className={`text-[11px] tracking-tight ${
                  isActive ? "font-black" : "font-semibold"
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export default RiderBottomNav;
