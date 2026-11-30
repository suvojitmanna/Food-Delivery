import axios from "axios";
import { serverUrl, glassToast } from "../config";
import { updateShopStatus } from "../redux/ownerSlice";
import socket from "../socket";
import { getShopTimingInfo } from "./scheduleHelper";

export const isShopVerifiedStatus = (shop) =>
  Boolean(
    shop &&
      !["draft", "under_review", "rejected"].includes(shop.onboardingStatus)
  );

export const getOwnerShopStatusMeta = (shop) => {
  const isVerified = isShopVerifiedStatus(shop);
  const timing = getShopTimingInfo(shop);
  const isManualOpen = shop?.isOpen !== false;
  const isCurrentlyOpen = isVerified && timing.isCurrentlyOpen;
  const hoursRange = `${timing.formattedOpen} – ${timing.formattedClose}`;

  if (!shop) {
    return {
      isVerified: false,
      isManualOpen: false,
      isCurrentlyOpen: false,
      isClosedBySchedule: false,
      timing,
      hoursRange,
      shortLabel: "Closed",
      statusLabel: "Shop Closed",
      detailLabel: "No outlet selected",
    };
  }

  if (!isVerified) {
    const isRejected = shop.onboardingStatus === "rejected";
    return {
      isVerified: false,
      isManualOpen: false,
      isCurrentlyOpen: false,
      isClosedBySchedule: false,
      timing,
      hoursRange,
      shortLabel: isRejected ? "Rejected" : "Pending",
      statusLabel: isRejected ? "Rejected" : "Pending Verify",
      detailLabel: isRejected
        ? "Verification rejected. Update details and resubmit."
        : "Shop stays closed until Vingo Admin verifies this outlet.",
    };
  }

  if (isCurrentlyOpen) {
    return {
      isVerified: true,
      isManualOpen: true,
      isCurrentlyOpen: true,
      isClosedBySchedule: false,
      timing,
      hoursRange,
      shortLabel: "Open",
      statusLabel: "Shop Open",
      detailLabel: `Accepting customer orders · ${timing.timeText}`,
    };
  }

  if (!isManualOpen) {
    return {
      isVerified: true,
      isManualOpen: false,
      isCurrentlyOpen: false,
      isClosedBySchedule: false,
      timing,
      hoursRange,
      shortLabel: "Closed",
      statusLabel: "Shop Closed",
      detailLabel: `Manually closed · Hours ${hoursRange}`,
    };
  }

  return {
    isVerified: true,
    isManualOpen: true,
    isCurrentlyOpen: false,
    isClosedBySchedule: true,
    timing,
    hoursRange,
    shortLabel: "Closed",
    statusLabel: "Shop Closed",
    detailLabel: `Outside open hours (${hoursRange}) · ${timing.timeText}`,
  };
};

export const isShopOpenStatus = (shop) =>
  getOwnerShopStatusMeta(shop).isCurrentlyOpen;

export const toggleShopOpenStatus = async ({ shop, nextIsOpen, dispatch }) => {
  if (!shop?._id) return { ok: false };

  const isVerified = isShopVerifiedStatus(shop);
  const currentManualOpen = shop.isOpen !== false;

  if (typeof nextIsOpen !== "boolean") {
    return { ok: false };
  }

  if (!isVerified && nextIsOpen) {
    glassToast(
      shop.onboardingStatus === "rejected"
        ? "Verification rejected. Please edit & resubmit your outlet details."
        : "Pending Vingo Admin verification — outlet cannot go live yet.",
      "error"
    );
    return { ok: false };
  }

  const timingIfOpen = getShopTimingInfo({ ...shop, isOpen: true });

  if (nextIsOpen && currentManualOpen && !timingIfOpen.isCurrentlyOpen) {
    glassToast(
      `Closed by schedule (${timingIfOpen.formattedOpen} – ${timingIfOpen.formattedClose}). ${timingIfOpen.timeText}. Update Open/Close Time in Outlet Settings to open now.`,
      "error"
    );
    return { ok: false };
  }

  if (nextIsOpen === currentManualOpen) {
    return { ok: true, shop };
  }

  try {
    dispatch(updateShopStatus({ shopId: shop._id, isOpen: nextIsOpen }));

    socket.emit("update-shop-status", {
      shopId: shop._id,
      isOpen: nextIsOpen,
      rushMode: shop.rushMode,
      name: shop.name,
    });

    const res = await axios.post(
      `${serverUrl}/api/shop/toggle-status`,
      { shopId: shop._id, isOpen: nextIsOpen },
      { withCredentials: true }
    );

    if (res.data?.success) {
      if (nextIsOpen && !timingIfOpen.isCurrentlyOpen) {
        glassToast(
          `${shop.name} schedule enabled (${timingIfOpen.formattedOpen} – ${timingIfOpen.formattedClose}). Currently closed until ${timingIfOpen.formattedOpen}.`,
          "success"
        );
      } else {
        glassToast(
          nextIsOpen
            ? `🟢 ${shop.name} (${shop.city || "Outlet"}) is now OPEN & Accepting Orders`
            : `🔴 ${shop.name} (${shop.city || "Outlet"}) is now CLOSED`,
          nextIsOpen ? "success" : "error"
        );
      }
      return { ok: true, shop: res.data.shop };
    }
    return { ok: true };
  } catch (error) {
    dispatch(updateShopStatus({ shopId: shop._id, isOpen: currentManualOpen }));
    socket.emit("update-shop-status", {
      shopId: shop._id,
      isOpen: currentManualOpen,
      rushMode: shop.rushMode,
      name: shop.name,
    });
    console.error("Shop status toggle error:", error);
    glassToast(
      error.response?.data?.message || `Failed to update status for ${shop.name}`,
      "error"
    );
    return { ok: false };
  }
};
