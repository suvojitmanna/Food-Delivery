import { FiAlertCircle, FiRefreshCw, FiShield, FiX, FiInfo } from "react-icons/fi";
import { FaMoneyBillWave } from "react-icons/fa";

const PaymentFailureModal = ({
  isOpen,
  onClose,
  totalAmount = 0,
  onPayWithCOD,
  onRetryOnline,
  isProcessing = false,
  allowCOD = true,
  codDisabledReason = "",
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200 font-sans">
      <div className="w-full max-w-md bg-white dark:bg-zinc-900 border-t sm:border border-slate-200 dark:border-zinc-800 rounded-t-3xl sm:rounded-3xl shadow-2xl p-5 sm:p-6 space-y-4 animate-in slide-in-from-bottom sm:zoom-in-95 duration-200 text-slate-800 dark:text-zinc-100 relative">
        <div className="w-12 h-1 bg-slate-200 dark:bg-zinc-700 rounded-full mx-auto sm:hidden mb-1"></div>

        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
        >
          <FiX size={18} />
        </button>

        <div className="text-center space-y-2 pt-1">
          <div className="w-16 h-16 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/50 text-rose-500 flex items-center justify-center mx-auto text-3xl shadow-xs">
            <FiAlertCircle />
          </div>

          <h3 className="text-xl sm:text-2xl font-black text-rose-600 dark:text-rose-500 tracking-tight">
            Payment Failed
          </h3>

          <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-300 leading-relaxed px-1">
            Your online payment could not be processed. If any money was deducted from your bank account or UPI, don&apos;t worry — it will be automatically refunded to your original source account within <strong className="font-bold text-slate-900 dark:text-white">4–7 business days</strong>.
          </p>
        </div>

        <div className="bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 rounded-2xl p-3.5 flex items-start gap-2.5 text-xs text-emerald-800 dark:text-emerald-300">
          <FiShield
            className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
            size={18}
          />
          <div className="leading-snug space-y-1">
            <strong className="font-bold block text-emerald-950 dark:text-emerald-200">
              100% Refund Guarantee (4–7 Days)
            </strong>
            <span>
              If your money was debited, your bank will automatically reverse and credit it back to your source account within 4–7 business days.
            </span>
          </div>
        </div>

        <div className="bg-slate-50 dark:bg-zinc-800/60 border border-slate-200/80 dark:border-zinc-700/60 rounded-2xl p-4 flex flex-col gap-2">
          <div className="flex items-center justify-between text-xs sm:text-sm">
            <span className="text-slate-500 dark:text-zinc-400 font-medium">
              Order Total
            </span>
            <span className="text-slate-900 dark:text-white font-black text-lg">
              ₹{Number(totalAmount).toFixed(2)}
            </span>
          </div>
          {allowCOD ? (
            <div className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/40 rounded-xl px-3 py-2 font-medium flex items-center gap-2">
              <span>💡</span>
              <span>Don&apos;t let your food wait! Would you like to switch to Cash on Delivery (COD) instead?</span>
            </div>
          ) : (
            <div className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/40 rounded-xl px-3 py-2 font-medium flex items-center gap-2">
              <FiInfo className="shrink-0" size={14} />
              <span>{codDisabledReason || "Cash on Delivery is currently disabled. Please retry online payment."}</span>
            </div>
          )}
        </div>

        <div className="space-y-2.5 pt-1">
          {allowCOD && (
            <button
              onClick={onPayWithCOD}
              disabled={isProcessing}
              className="w-full py-3.5 px-4 rounded-2xl bg-[#24963F] hover:bg-[#1f8236] disabled:opacity-50 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 active:scale-[0.99] transition cursor-pointer"
            >
              <FaMoneyBillWave size={17} />
              <span>
                {isProcessing
                  ? "Placing Order with COD..."
                  : "Switch to Cash on Delivery (COD)"}
              </span>
            </button>
          )}

          <button
            onClick={onRetryOnline}
            disabled={isProcessing}
            className="w-full py-3 px-4 rounded-2xl bg-white dark:bg-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-700 border border-slate-200 dark:border-zinc-700 disabled:opacity-50 text-slate-800 dark:text-zinc-200 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition active:scale-[0.99] cursor-pointer"
          >
            <FiRefreshCw
              size={14}
              className={isProcessing ? "animate-spin" : ""}
            />
            <span>Retry Online Payment (UPI / Card)</span>
          </button>

          <button
            onClick={onClose}
            className="w-full text-center text-xs text-slate-400 hover:text-slate-700 dark:hover:text-zinc-300 font-bold py-1.5 cursor-pointer transition"
          >
            Review Cart / Change Payment Method
          </button>
        </div>
      </div>
    </div>
  );
};

export default PaymentFailureModal;