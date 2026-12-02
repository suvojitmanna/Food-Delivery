import Razorpay from "razorpay";
import Order from "../../models/order.model.js";
import Item from "../../models/item.model.js";
import User from "../../models/user.model.js";
import Coupon from "../../models/coupon.model.js";
import { sanitizeUserGold } from "../../utils/goldMembership.js";
import {
  emitItemStockUpdates,
  restoreOrderItemsStock,
} from "../../utils/itemStock.js";
import { computeCouponDiscountAmount } from "../../utils/couponUtils.js";
import { sanitizeUser } from "../../utils/sanitize.js";

let razorpayInstance = null;
let razorpayKeyFingerprint = "";

export const getRazorpayInstance = () => {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() || "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || "";
  if (!keyId || !keySecret) return null;

  const fp = `${keyId}:${keySecret}`;
  if (!razorpayInstance || razorpayKeyFingerprint !== fp) {
    razorpayInstance = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });
    razorpayKeyFingerprint = fp;
  }
  return razorpayInstance;
};

export const parseTimeToMinutes = (timeStr = "09:00") => {
  if (!timeStr) return 540;
  const isPM = /pm/i.test(timeStr);
  const isAM = /am/i.test(timeStr);
  const clean = String(timeStr)
    .replace(/(am|pm)/i, "")
    .trim();
  const parts = clean.split(":").map(Number);
  let h = parts[0] || 0;
  const m = parts[1] || 0;
  if (isPM && h < 12) h += 12;
  if (isAM && h === 12) h = 0;
  return h * 60 + m;
};

export const isShopCurrentlyOpen = (shop) => {
  if (!shop || shop.isOpen === false) return false;
  const openMins = parseTimeToMinutes(shop.openTime || "09:00");
  const closeMins = parseTimeToMinutes(shop.closeTime || "22:00");
  const now = new Date();
  const currentMins = now.getHours() * 60 + now.getMinutes();
  if (openMins < closeMins) {
    return currentMins >= openMins && currentMins < closeMins;
  }
  return currentMins >= openMins || currentMins < closeMins;
};

export const emitToShopOwner = (io, shopOrder, eventName, payload) => {
  if (!io || !shopOrder) return;
  const ownerSocketId = shopOrder.owner?.socketId;
  const ownerId = (shopOrder.owner?._id || shopOrder.owner)?.toString();
  const shopIdStr = (shopOrder.shop?._id || shopOrder.shop)?.toString();

  if (ownerSocketId) {
    io.to(ownerSocketId).emit(eventName, payload);
  }
  if (ownerId) {
    io.to(ownerId).emit(eventName, payload);
    io.to(`user_${ownerId}`).emit(eventName, payload);
  }
  if (shopIdStr) {
    io.to(`shop_${shopIdStr}`).emit(eventName, payload);
  }
};

export const emitToCustomer = (io, user, eventName, payload) => {
  if (!io || !user) return;
  const uid = (user?._id || user)?.toString();
  if (user?.socketId) {
    io.to(user.socketId).emit(eventName, payload);
  }
  if (uid) {
    io.to(uid).emit(eventName, payload);
    io.to(`user_${uid}`).emit(eventName, payload);
  }
};

export const creditUserGoldSavingsIfEligible = async (order, io) => {
  if (!order || !order.isGoldOrder) return null;
  const totalSavedNow =
    Math.max(0, Number(order.goldDeliverySaved || 0)) +
    Math.max(0, Number(order.goldDiscount || 0));

  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, goldSavingsCredited: { $ne: true } },
    { $set: { goldSavingsCredited: true } },
    { returnDocument: "after" },
  );
  if (!claimed) return null;

  const updatedUser = await User.findByIdAndUpdate(
    order.user?._id || order.user,
    {
      $inc: {
        "goldMembership.totalSaved": totalSavedNow,
        "goldMembership.goldOrdersCount": 1,
      },
    },
    { returnDocument: "after" },
  );

  if (io && updatedUser) {
    const uid = updatedUser._id.toString();
    const membership = sanitizeUserGold(updatedUser);
    const payload = {
      userId: uid,
      orderId: order._id.toString(),
      goldMembership: updatedUser.goldMembership,
      membership,
      action: "order_savings_credited",
      reason: "order_savings_credited",
    };
    io.to(uid).emit("gold-membership-updated", payload);
    io.to(`user_${uid}`).emit("gold-membership-updated", payload);
    io.to("admin").emit("gold-admin-updated", {
      userId: uid,
      orderId: order._id.toString(),
      action: "gold_order_placed",
      reason: "order_savings_credited",
      goldDeliverySaved: Number(order.goldDeliverySaved || 0),
      goldDiscount: Number(order.goldDiscount || 0),
      membership,
    });
  }
  return sanitizeUser(updatedUser, { includeKyc: false });
};

export const revertUserGoldSavingsIfCredited = async (order, io) => {
  if (!order || !order.isGoldOrder) return null;
  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, goldSavingsCredited: true },
    { $set: { goldSavingsCredited: false } },
    { returnDocument: "after" },
  );
  if (!claimed) return null;

  const totalSavedNow =
    Math.max(0, Number(order.goldDeliverySaved || 0)) +
    Math.max(0, Number(order.goldDiscount || 0));

  const userDoc = await User.findById(order.user?._id || order.user);
  if (!userDoc) return null;

  if (!userDoc.goldMembership) {
    userDoc.goldMembership = {};
  }
  userDoc.goldMembership.totalSaved = Math.max(
    0,
    Number(userDoc.goldMembership.totalSaved || 0) - totalSavedNow,
  );
  userDoc.goldMembership.goldOrdersCount = Math.max(
    0,
    Number(userDoc.goldMembership.goldOrdersCount || 0) - 1,
  );
  await userDoc.save();

  if (io) {
    const uid = userDoc._id.toString();
    const membership = sanitizeUserGold(userDoc);
    const payload = {
      userId: uid,
      orderId: order._id.toString(),
      goldMembership: userDoc.goldMembership,
      membership,
      action: "order_savings_reverted",
      reason: "order_cancelled",
    };
    io.to(uid).emit("gold-membership-updated", payload);
    io.to(`user_${uid}`).emit("gold-membership-updated", payload);
    io.to("admin").emit("gold-admin-updated", {
      userId: uid,
      orderId: order._id.toString(),
      action: "gold_order_cancelled",
      reason: "order_cancelled",
      membership,
    });
  }
  return sanitizeUser(userDoc, { includeKyc: false });
};

export const restoreCancelledOrderStock = async (order, io) => {
  if (!order?.stockDeducted || order?.stockRestored) return;
  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, stockDeducted: true, stockRestored: { $ne: true } },
    { $set: { stockRestored: true } },
    { returnDocument: "after" },
  );
  if (!claimed) return;

  const unRestoredShopOrders = (order.shopOrders || []).filter(
    (so) => !so.stockRestored,
  );
  const restoredItems = await restoreOrderItemsStock(
    Item,
    unRestoredShopOrders,
  );
  (order.shopOrders || []).forEach((so) => {
    so.stockRestored = true;
  });
  order.stockRestored = true;
  await order.save();
  emitItemStockUpdates(io, restoredItems);
};

export const recordCouponUsageOnce = async ({
  couponCode,
  userId,
  orderId,
}) => {
  if (!couponCode || !orderId) return null;
  const cleanCode = String(couponCode).trim().toUpperCase();
  if (!cleanCode) return null;

  return Coupon.findOneAndUpdate(
    {
      code: cleanCode,
      "usedBy.order": { $ne: orderId },
    },
    {
      $inc: { usedCount: 1 },
      $push: {
        usedBy: {
          user: userId,
          order: orderId,
          usedAt: new Date(),
        },
      },
    },
    { returnDocument: "after" },
  );
};

export const revertCouponUsageIfApplied = async (order) => {
  if (!order?.couponCode) return null;
  const cleanCode = String(order.couponCode).trim().toUpperCase();
  if (!cleanCode) return null;

  const updated = await Coupon.findOneAndUpdate(
    {
      code: cleanCode,
      "usedBy.order": order._id,
    },
    {
      $pull: { usedBy: { order: order._id } },
      $inc: { usedCount: -1 },
    },
    { returnDocument: "after" },
  );

  if (updated && Number(updated.usedCount) < 0) {
    await Coupon.updateOne(
      { _id: updated._id, usedCount: { $lt: 0 } },
      { $set: { usedCount: 0 } },
    );
  }
  return updated;
};

export const validateOrderCoupon = async ({
  couponCode,
  userId,
  shopOrders = [],
  itemTotal = 0,
}) => {
  const cleanCode = String(couponCode || "")
    .trim()
    .toUpperCase();
  if (!cleanCode) {
    return {
      ok: true,
      discount: 0,
      couponCode: "",
      couponFundedBy: "none",
    };
  }

  const coupon = await Coupon.findOne({ code: cleanCode }).populate(
    "shop",
    "name",
  );
  if (!coupon) {
    return {
      ok: false,
      status: 400,
      message: `Coupon code '${cleanCode}' is invalid`,
    };
  }

  const now = new Date();
  if (!coupon.isActive) {
    return {
      ok: false,
      status: 400,
      message: "Selected coupon is currently inactive",
    };
  }
  if (coupon.expiryDate <= now) {
    return {
      ok: false,
      status: 400,
      message: "Selected coupon has expired",
    };
  }
  if (coupon.startDate && coupon.startDate > now) {
    return {
      ok: false,
      status: 400,
      message: "Selected coupon is not yet active",
    };
  }
  if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) {
    return {
      ok: false,
      status: 400,
      message: "Selected coupon has reached its maximum usage limit",
    };
  }

  if (userId && Array.isArray(coupon.usedBy) && coupon.usedBy.length > 0) {
    const userCount = coupon.usedBy.filter(
      (entry) => entry.user && entry.user.toString() === userId.toString(),
    ).length;
    if (coupon.perUserLimit > 0 && userCount >= coupon.perUserLimit) {
      return {
        ok: false,
        status: 400,
        message: "You have already reached the usage limit for this coupon",
      };
    }
  }

  let eligibleAmount = itemTotal;
  if (coupon.scope === "shop") {
    const couponShopId = (coupon.shop?._id || coupon.shop)?.toString();
    const matchedShopOrder = shopOrders.find(
      (so) => (so.shop?._id || so.shop)?.toString() === couponShopId,
    );
    if (!matchedShopOrder) {
      return {
        ok: false,
        status: 400,
        message: `Coupon '${cleanCode}' is not valid for the selected restaurant`,
      };
    }
    eligibleAmount = Number(matchedShopOrder.subtotal) || 0;
  }

  if (eligibleAmount < Number(coupon.minOrderValue || 0)) {
    return {
      ok: false,
      status: 400,
      message: `Minimum order of ₹${coupon.minOrderValue} is required for coupon '${cleanCode}'`,
    };
  }

  const discount = computeCouponDiscountAmount(coupon, eligibleAmount);
  const couponFundedBy =
    discount > 0
      ? coupon.creatorRole === "owner" || coupon.scope === "shop"
        ? "owner"
        : "admin"
      : "none";

  return {
    ok: true,
    discount,
    couponCode: cleanCode,
    couponFundedBy,
  };
};
