import { MdOutlineAccountBalanceWallet } from "react-icons/md";
import { FiChevronRight } from "react-icons/fi";

const EarningsSummaryCard = ({ onNavigate }) => {
  return (
    <div
      onClick={onNavigate}
      className="bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white rounded-2xl p-4 flex justify-between items-center shadow-sm cursor-pointer transition active:scale-98"
    >
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-xl bg-white/20 text-white shrink-0">
          <MdOutlineAccountBalanceWallet size={22} />
        </div>
        <div>
          <p className="text-[11px] font-bold text-emerald-100 uppercase tracking-wide">
            Partner Earnings & Payouts
          </p>
          <h3 className="text-sm font-black text-white">
            View Today&apos;s Earnings & History
          </h3>
        </div>
      </div>
      <div className="flex items-center gap-1 text-xs font-bold bg-white text-emerald-800 px-3 py-1.5 rounded-xl shadow-xs">
        <span>View</span>
        <FiChevronRight size={14} />
      </div>
    </div>
  );
};

export default EarningsSummaryCard;
