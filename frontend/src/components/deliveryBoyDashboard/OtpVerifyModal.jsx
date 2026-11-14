import { MdOutlineMarkEmailUnread } from "react-icons/md";
import { FiLoader } from "react-icons/fi";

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
      <button
        className={`w-full flex items-center justify-center gap-2 bg-gradient-to-br from-green-500 to-emerald-700 hover:from-green-600 hover:to-emerald-800 text-white font-semibold py-3 px-4 rounded-xl shadow-md transition-all duration-200 focus:outline-none ${isSendingOtp ? "opacity-75 cursor-not-allowed" : "active:scale-95"}`}
        onClick={sendDeliveryOtp}
        disabled={isSendingOtp}
      >
        {isSendingOtp ? (
          <>
            <FiLoader className="animate-spin" size={20} />
            Sending OTP...
          </>
        ) : (
          <>
            <MdOutlineMarkEmailUnread size={20} />
            Mark as delivered
          </>
        )}
      </button>
    );
  }

  return (
    <div className="p-5 border border-gray-200 dark:border-zinc-800 rounded-2xl bg-white dark:bg-zinc-900 shadow-sm mt-2">
      <p className="text-sm font-semibold text-gray-700 dark:text-zinc-300 mb-4">
        Enter OTP sent to{" "}
        <span className="text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded ml-1 border border-transparent dark:border-emerald-800/40">
          {currentOrder?.deliveryAddress?.receiverName || "Customer"}
        </span>
      </p>

      <input
        type="text"
        autoFocus
        className="w-full border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-4 py-3 rounded-xl mb-4 text-center tracking-[0.5em] font-bold text-lg text-gray-800 dark:text-white placeholder:tracking-normal placeholder:font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-shadow"
        placeholder="Enter OTP"
        onChange={(e) => setOtp(e.target.value)}
        value={otp}
        maxLength={6}
      />

      <div className="flex gap-2">
        <button
          className="w-1/3 bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-300 py-3 rounded-xl font-bold hover:bg-gray-200 dark:hover:bg-zinc-700 transition-all focus:outline-none active:scale-95 cursor-pointer"
          onClick={() => setShowOtpBox(false)}
        >
          Cancel
        </button>
        <button
          className={`w-2/3 flex items-center justify-center gap-2 bg-emerald-600 text-white py-3 rounded-xl font-bold hover:bg-emerald-700 transition-all focus:outline-none cursor-pointer ${isVerifyingOtp ? "opacity-75 cursor-not-allowed" : "active:scale-95"}`}
          onClick={sendVerifyOtp}
          disabled={isVerifyingOtp || !otp}
        >
          {isVerifyingOtp ? (
            <>
              <FiLoader className="animate-spin" size={18} />
              Verifying...
            </>
          ) : (
            "Submit OTP"
          )}
        </button>
      </div>
    </div>
  );
};

export default OtpVerifyModal;
