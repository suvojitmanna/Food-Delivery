import { useEffect, useState } from "react";
import axios from "axios";
import { useDispatch } from "react-redux";
import { FiMail, FiRefreshCw, FiCheck } from "react-icons/fi";
import { glassToast, serverUrl } from "../../config";
import { setUserData } from "../../redux/userSlice";
import { setMyShopData, setMyShops } from "../../redux/ownerSlice";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const EmailOtpVerifier = ({
  email = "",
  purpose = "primary",
  shopId = "",
  buttonLabel = "Verify via OTP",
  onVerified,
  compact = false,
}) => {
  const dispatch = useDispatch();
  const [sentToEmail, setSentToEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);

  const cleanEmail = email.trim().toLowerCase();
  const isOtpStepOpen = Boolean(cleanEmail && sentToEmail === cleanEmail);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const timer = setInterval(() => {
      setResendTimer((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendTimer]);

  const handleSendOtp = async () => {
    if (!EMAIL_PATTERN.test(cleanEmail)) {
      glassToast("Enter a valid email address before sending OTP.", "error");
      return;
    }
    setSending(true);
    try {
      const { data } = await axios.post(
        `${serverUrl}/api/shop/send-business-email-otp`,
        { email: cleanEmail, purpose },
        { withCredentials: true }
      );
      if (data.success) {
        setSentToEmail(cleanEmail);
        setOtp("");
        setResendTimer(30);
        glassToast(data.message || `OTP sent to ${cleanEmail}`, "success");
      }
    } catch (error) {
      glassToast(
        error.response?.data?.message || "Failed to send OTP email.",
        "error"
      );
    } finally {
      setSending(false);
    }
  };

  const handleVerifyOtp = async () => {
    const cleanOtp = otp.trim();
    if (cleanOtp.length !== 6) {
      glassToast("Enter the 6-digit OTP sent to your email.", "error");
      return;
    }
    setVerifying(true);
    try {
      const { data } = await axios.post(
        `${serverUrl}/api/shop/verify-business-email-otp`,
        { email: cleanEmail, otp: cleanOtp, purpose, shopId: shopId || undefined },
        { withCredentials: true }
      );
      if (data.success) {
        if (data.user) dispatch(setUserData(data.user));
        if (data.shop && shopId) dispatch(setMyShopData(data.shop));
        if (Array.isArray(data.shops) && shopId) dispatch(setMyShops(data.shops));
        setSentToEmail("");
        setOtp("");
        setResendTimer(0);
        glassToast(data.message || `${cleanEmail} verified!`, "success");
        onVerified?.(data);
      }
    } catch (error) {
      glassToast(
        error.response?.data?.message || "Invalid or expired OTP.",
        "error"
      );
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="space-y-2">
      {!isOtpStepOpen ? (
        <button
          type="button"
          onClick={handleSendOtp}
          disabled={sending || !EMAIL_PATTERN.test(cleanEmail)}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#E23744] hover:bg-[#cc2c39] text-white font-bold transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
            compact ? "px-3 h-9 text-[11px]" : "px-3.5 h-10 text-xs"
          }`}
        >
          <FiMail size={13} />
          <span>{sending ? "Sending OTP..." : buttonLabel}</span>
        </button>
      ) : (
        <div className="p-2.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/20 border border-rose-200/80 dark:border-rose-900/40 space-y-2">
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-700 dark:text-zinc-200">
            <span className="truncate">
              OTP sent to <strong>{cleanEmail}</strong>
            </span>
            <button
              type="button"
              onClick={handleSendOtp}
              disabled={sending || resendTimer > 0}
              className="text-[#E23744] font-bold hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-50"
            >
              <FiRefreshCw size={11} className={sending ? "animate-spin" : ""} />
              <span>{resendTimer > 0 ? `Resend (${resendTimer}s)` : "Resend"}</span>
            </button>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="6-digit OTP"
              value={otp}
              onChange={(e) =>
                setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
              }
              className="flex-1 h-9 px-3 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-extrabold tracking-widest text-slate-800 dark:text-zinc-100 outline-none focus:border-[#E23744] tabular-nums"
            />
            <button
              type="button"
              onClick={handleVerifyOtp}
              disabled={verifying || otp.trim().length !== 6}
              className="px-3.5 h-9 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <FiCheck size={13} />
              <span>{verifying ? "Checking..." : "Verify"}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default EmailOtpVerifier;
