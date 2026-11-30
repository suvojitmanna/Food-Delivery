import { useEffect, useState } from "react";
import axios from "axios";
import { FiCheckCircle, FiMail, FiSend, FiShield } from "react-icons/fi";
import { serverUrl, glassToast } from "../../config";

const EmailOtpVerifier = ({
  email,
  onEmailChange,
  verifiedEmail,
  onVerified,
  disabled = false,
  label = "Contact Email",
  placeholder = "partner@email.com",
  required = true,
}) => {
  const [otpInput, setOtpInput] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  const normalizedEmail = (email || "").trim().toLowerCase();
  const isAlreadyVerified =
    Boolean(normalizedEmail) &&
    Boolean(verifiedEmail) &&
    normalizedEmail === verifiedEmail.trim().toLowerCase();

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleSendOtp = async () => {
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      glassToast("Enter a valid email address first", "error");
      return;
    }
    setSendingOtp(true);
    try {
      const { data } = await axios.post(
        `${serverUrl}/api/user/send-contact-email-otp`,
        { email: normalizedEmail },
        { withCredentials: true }
      );
      if (data?.success) {
        setOtpSent(true);
        setCooldown(45);
        glassToast(data.message || `Verification OTP sent to ${normalizedEmail}`, "success");
      }
    } catch (error) {
      glassToast(
        error.response?.data?.message || "Failed to send verification code",
        "error"
      );
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    const trimmedOtp = otpInput.trim();
    if (!trimmedOtp) {
      glassToast("Enter the OTP sent to your email", "error");
      return;
    }
    setVerifyingOtp(true);
    try {
      const { data } = await axios.post(
        `${serverUrl}/api/user/verify-contact-email-otp`,
        { email: normalizedEmail, otp: trimmedOtp },
        { withCredentials: true }
      );
      if (data?.success) {
        setOtpInput("");
        setOtpSent(false);
        onVerified?.(data.verifiedEmail || normalizedEmail, data.user);
        glassToast("Email verified successfully", "success");
      }
    } catch (error) {
      glassToast(
        error.response?.data?.message || "Invalid or expired OTP",
        "error"
      );
    } finally {
      setVerifyingOtp(false);
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-bold text-gray-700 dark:text-zinc-300 flex items-center gap-1.5">
          <FiMail size={13} className="text-gray-400" />
          <span>
            {label}
            {required ? " *" : ""}
          </span>
        </label>
        {isAlreadyVerified && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
            <FiCheckCircle size={11} />
            OTP Verified
          </span>
        )}
      </div>

      <div className="flex gap-2">
        <input
          type="email"
          disabled={disabled}
          value={email}
          onChange={(e) => {
            onEmailChange?.(e.target.value);
            if (otpSent) setOtpSent(false);
          }}
          placeholder={placeholder}
          className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800/70 text-sm text-gray-900 dark:text-zinc-100 focus:outline-none focus:border-[#E23744] disabled:opacity-60"
        />
        {!isAlreadyVerified && (
          <button
            type="button"
            disabled={disabled || sendingOtp || cooldown > 0}
            onClick={handleSendOtp}
            className="px-3.5 py-2.5 rounded-xl bg-gray-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-bold flex items-center gap-1.5 hover:opacity-90 disabled:opacity-50 cursor-pointer shrink-0 transition"
          >
            <FiSend size={13} />
            <span>
              {sendingOtp
                ? "Sending..."
                : cooldown > 0
                  ? `${cooldown}s`
                  : otpSent
                    ? "Resend"
                    : "Verify OTP"}
            </span>
          </button>
        )}
      </div>

      {otpSent && !isAlreadyVerified && (
        <div className="p-3 rounded-xl bg-rose-50/70 dark:bg-rose-950/20 border border-rose-200/80 dark:border-rose-900/40 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <FiShield size={15} className="text-[#E23744] shrink-0" />
            <input
              type="text"
              maxLength={6}
              value={otpInput}
              onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ""))}
              placeholder="Enter 4-6 digit OTP"
              className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 text-xs font-bold tracking-widest text-gray-900 dark:text-zinc-100 focus:outline-none focus:border-[#E23744] tabular-nums"
            />
          </div>
          <button
            type="button"
            disabled={verifyingOtp || !otpInput.trim()}
            onClick={handleVerifyOtp}
            className="px-4 py-1.5 rounded-lg bg-[#E23744] text-white text-xs font-bold hover:bg-rose-600 disabled:opacity-50 cursor-pointer shrink-0 transition"
          >
            {verifyingOtp ? "Checking..." : "Confirm OTP"}
          </button>
        </div>
      )}
    </div>
  );
};

export default EmailOtpVerifier;
