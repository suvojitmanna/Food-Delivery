import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import {
  getOwnerShopStatusMeta,
  toggleShopOpenStatus,
} from "../../utils/shopStatus";
import { glassToast } from "../../config";

const ShopOpenCloseToggle = ({
  shop,
  variant = "segmented",
  onUnverifiedClick,
}) => {
  const dispatch = useDispatch();
  const [updating, setUpdating] = useState(false);
  const [, setScheduleTick] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setScheduleTick((t) => t + 1);
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  if (!shop) return null;

  const statusMeta = getOwnerShopStatusMeta(shop);
  const { isVerified, isCurrentlyOpen, isClosedBySchedule, detailLabel } =
    statusMeta;
  const isNav = variant === "nav";

  const handleSelect = async (nextIsOpen) => {
    if (updating) return;
    if (!isVerified) {
      if (onUnverifiedClick) {
        onUnverifiedClick(shop);
      } else {
        glassToast(
          shop.onboardingStatus === "rejected"
            ? "Verification rejected. Update & resubmit your outlet details first."
            : "Pending Vingo Admin verification — outlet cannot open yet.",
          "error"
        );
      }
      return;
    }

    if (nextIsOpen && isCurrentlyOpen) return;
    if (!nextIsOpen && !statusMeta.isManualOpen) return;

    setUpdating(true);
    try {
      await toggleShopOpenStatus({ shop, nextIsOpen, dispatch });
    } finally {
      setUpdating(false);
    }
  };

  if (!isVerified) {
    const isRejected = shop.onboardingStatus === "rejected";
    return (
      <button
        type="button"
        onClick={() => handleSelect(true)}
        title="Locked until Vingo Admin verifies your outlet"
        className={`inline-flex items-center gap-1.5 rounded-xl font-extrabold border transition cursor-pointer ${
          isNav ? "px-2.5 py-1.5 text-[11px]" : "px-3 py-1.5 text-xs"
        } ${
          isRejected
            ? "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60"
            : "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60"
        }`}
      >
        <span
          className={`w-2 h-2 rounded-full shrink-0 ${
            isRejected ? "bg-rose-500" : "bg-amber-500"
          }`}
        />
        <span>{isRejected ? "Rejected" : "Pending Verify"}</span>
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label={`Set ${shop.name || "shop"} open or closed`}
      title={detailLabel}
      className={`inline-flex items-center rounded-xl border border-slate-200/80 dark:border-zinc-700/80 bg-slate-100/90 dark:bg-zinc-900 p-0.5 shrink-0 ${
        updating ? "opacity-70" : ""
      }`}
    >
      <button
        type="button"
        disabled={updating}
        aria-pressed={isCurrentlyOpen}
        onClick={() => handleSelect(true)}
        className={`inline-flex items-center gap-1.5 rounded-lg font-extrabold transition cursor-pointer disabled:cursor-wait ${
          isNav ? "px-2 sm:px-2.5 py-1 text-[11px]" : "px-3 py-1.5 text-xs"
        } ${
          isCurrentlyOpen
            ? "bg-emerald-600 text-white shadow-xs"
            : "text-slate-600 dark:text-zinc-400 hover:text-emerald-700 dark:hover:text-emerald-400"
        }`}
        title={
          isClosedBySchedule
            ? `${detailLabel}. Update hours in Outlet Settings to open now.`
            : "Open shop to accept customer orders"
        }
      >
        <span
          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
            isCurrentlyOpen ? "bg-white animate-pulse" : "bg-emerald-500/70"
          }`}
        />
        <span>{isNav ? "Open" : "Shop Open"}</span>
      </button>

      <button
        type="button"
        disabled={updating}
        aria-pressed={!isCurrentlyOpen}
        onClick={() => handleSelect(false)}
        className={`inline-flex items-center gap-1.5 rounded-lg font-extrabold transition cursor-pointer disabled:cursor-wait ${
          isNav ? "px-2 sm:px-2.5 py-1 text-[11px]" : "px-3 py-1.5 text-xs"
        } ${
          !isCurrentlyOpen
            ? "bg-rose-600 text-white shadow-xs"
            : "text-slate-600 dark:text-zinc-400 hover:text-rose-700 dark:hover:text-rose-400"
        }`}
        title={
          isClosedBySchedule
            ? `${detailLabel}. Click to manually pause orders.`
            : "Close shop to pause incoming orders"
        }
      >
        <span
          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
            !isCurrentlyOpen ? "bg-white" : "bg-rose-500/70"
          }`}
        />
        <span>{isNav ? "Closed" : "Shop Closed"}</span>
      </button>
    </div>
  );
};

export default ShopOpenCloseToggle;
