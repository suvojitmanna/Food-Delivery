import { MdOutlineMarkEmailUnread, MdVerifiedUser } from "react-icons/md";
import { FiLoader, FiShield } from "react-icons/fi";

const OtpVerifyModal = ({
  showOtpBox,
  setShowOtpBox,
  currentOrder,
  isSendingOtp,
  sendDeliveryOtp,
  otp,
  setOtp,
  isVerifyingOtp,
  sendVerifyOtp,
}) => {
  if (!showOtpBox) {
    return (
      <div className="bg-white dark:bg-zinc-900 rounded-3xl p-4 border border-gray-200/80 dark:border-zinc-800 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <p className="text-xs font-black uppercase tracking-wider text-gray-500 dark:text-zinc-400">
              Handover &amp; Completion
            </p>
          </div>
          <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 rounded-full">
            OTP Required
          </span>
        </div>

        <button
          type="button"
          className={`w-full flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-700 hover:to-green-700 text-white font-black py-4 px-4 rounded-2xl shadow-lg shadow-emerald-600/20 transition-all uppercase tracking-wider text-sm cursor-pointer focus:outline-none ${
            isSendingOtp ? "opacity-75 cursor-not-allowed" : "active:scale-[0.98]"
          }`}
          onClick={sendDeliveryOtp}
          disabled={isSendingOtp}
        >
          {isSendingOtp ? (
            <>
              <FiLoader className="animate-spin" size={20} />
              Sending Delivery OTP...
            </>
          ) : (
            <>
              <MdOutlineMarkEmailUnread size={20} />
              Mark as Delivered &amp; Send OTP
            </>
          )}
        </button>
      </div>
    );
  }

  return (
    <div className="p-5 border border-emerald-200 dark:border-emerald-900/50 rounded-3xl bg-white dark:bg-zinc-900 shadow-md space-y-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
          <FiShield size={20} />
        </div>
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
            Customer Handover Verification
          </p>
          <p className="text-sm font-bold text-gray-800 dark:text-zinc-200">
            Enter OTP shared by{" "}
            <span className="font-black text-gray-900 dark:text-white">
              {currentOrder?.deliveryAddress?.receiverName || "Customer"}
            </span>
          </p>
        </div>
      </div>

      <input
        type="text"
        inputMode="numeric"
        autoFocus
        className="w-full border-2 border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 px-4 py-3.5 rounded-2xl text-center tracking-[0.5em] font-black text-xl text-gray-900 dark:text-white placeholder:tracking-normal placeholder:font-semibold placeholder:text-sm focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all"
        placeholder="Enter 4–6 digit OTP"
        onChange={(e) => setOtp(e.target.value)}
        value={otp}
        maxLength={6}
      />

      <div className="flex gap-2.5">
        <button
          type="button"
          className="w-1/3 bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-zinc-300 py-3.5 rounded-2xl font-bold hover:bg-gray-200 dark:hover:bg-zinc-700 transition-all focus:outline-none active:scale-95 cursor-pointer text-sm"
          onClick={() => setShowOtpBox(false)}
        >
          Cancel
        </button>
        <button
          type="button"
          className={`w-2/3 flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-700 hover:to-green-700 text-white py-3.5 rounded-2xl font-black transition-all focus:outline-none cursor-pointer text-sm uppercase tracking-wider shadow-md ${
            isVerifyingOtp || !otp ? "opacity-60 cursor-not-allowed" : "active:scale-[0.98]"
          }`}
          onClick={sendVerifyOtp}
          disabled={isVerifyingOtp || !otp}
        >
          {isVerifyingOtp ? (
            <>
              <FiLoader className="animate-spin" size={18} />
              Verifying...
            </>
          ) : (
            <>
              <MdVerifiedUser size={18} />
              Verify &amp; Complete
            </>
          )}
        </button>
      </div>
    </div>
  );
};

export default OtpVerifyModal;
