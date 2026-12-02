import crypto from "crypto";
import dotenv from "dotenv";
import Razorpay from "razorpay";
import User from "../models/user.model.js";
import PlatformSettings from "../models/platformSettings.model.js";
import GoldSubscription from "../models/goldSubscription.model.js";
import { getGlobalPlatformSettings } from "../../../shared/utils/platformSettings.js";
import {
  isUserGoldActive,
  normalizeGoldConfig,
  sanitizeUserGold,
} from "../../../shared/utils/goldMembership.js";
import {
  isValidObjectId,
  timingSafeEqualStr,
} from "../../../shared/utils/cryptoUtils.js";
import { sanitizeUser } from "../../../shared/utils/sanitize.js";
import { isProduction } from "../../../shared/config/env.js";

dotenv.config();

const razorpayInstance = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

const emitGoldRealtimeEvents = (
  io,
  {
    user,
    subscription = null,
    action = "updated",
    reason = "updated",
    toastMessage = null,
  } = {},
) => {
  if (!io) return;
  const now = new Date();
  const uid = (user?._id || subscription?.user)?.toString();
  const membership = user ? sanitizeUserGold(user, now) : null;

  if (uid && user) {
    const userPayload = {
      userId: uid,
      goldMembership: user.goldMembership,
      membership,
      ...(subscription ? { subscription } : {}),
      action,
      reason,
      ...(toastMessage ? { toastMessage } : {}),
    };
    io.to(uid).emit("gold-membership-updated", userPayload);
    io.to(`user_${uid}`).emit("gold-membership-updated", userPayload);
  }

  if (uid && subscription) {
    const subPayload = {
      userId: uid,
      subscription,
      action,
      reason,
    };
    io.to(uid).emit("gold-subscription-updated", subPayload);
    io.to(`user_${uid}`).emit("gold-subscription-updated", subPayload);
  }

  io.to("admin").emit("gold-admin-updated", {
    userId: uid || null,
    action,
    reason,
    ...(subscription ? { subscription } : {}),
    ...(user
      ? {
          member: {
            _id: uid,
            fullName: user.fullName,
            email: user.email,
            mobile: user.mobile,
            profilePic: user.profilePic,
            goldMembership: user.goldMembership,
            membership,
          },
        }
      : {}),
  });
};

const syncExpiredMembershipIfNeeded = async (user, io = null) => {
  if (!user) return user;
  const gm = user.goldMembership;
  if (gm?.isActive && gm?.expiresAt && new Date(gm.expiresAt) <= new Date()) {
    user.goldMembership.isActive = false;
    user.goldMembership.status = "expired";
    await user.save();
    emitGoldRealtimeEvents(io, {
      user,
      action: "expired",
      reason: "expired",
    });
  }
  return user;
};

export const getGoldOverview = async (req, res) => {
  try {
    const [platformSettings, user, subscriptions] = await Promise.all([
      getGlobalPlatformSettings(PlatformSettings),
      User.findById(req.userId).select("-password"),
      GoldSubscription.find({ user: req.userId })
        .sort({ createdAt: -1 })
        .limit(15)
        .lean(),
    ]);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    await syncExpiredMembershipIfNeeded(user, req.app.get("io"));
    const goldConfig = normalizeGoldConfig(platformSettings?.goldConfig);

    return res.status(200).json({
      success: true,
      goldConfig,
      membership: sanitizeUserGold(user),
      subscriptions,
    });
  } catch (error) {
    console.error("Get Gold overview error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch Vingo Gold details: " + error.message,
    });
  }
};

export const createGoldSubscriptionOrder = async (req, res) => {
  try {
    const { planId } = req.body;
    if (!planId) {
      return res.status(400).json({
        success: false,
        message: "Please select a Gold membership plan.",
      });
    }

    const platformSettings = await getGlobalPlatformSettings(PlatformSettings);
    const goldConfig = normalizeGoldConfig(platformSettings?.goldConfig);

    if (!goldConfig.enabled) {
      return res.status(400).json({
        success: false,
        message: "Vingo Gold memberships are currently paused by admin.",
      });
    }

    const selectedPlan = goldConfig.plans.find(
      (p) => p.id === String(planId).trim() && p.isActive !== false,
    );

    if (!selectedPlan) {
      return res.status(404).json({
        success: false,
        message: "Selected Gold plan is unavailable or inactive.",
      });
    }

    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
      return res.status(500).json({
        success: false,
        message: "Payment gateway is not configured.",
      });
    }

    const amountPaise = Math.round(Number(selectedPlan.price) * 100);
    const razorpayOrder = await razorpayInstance.orders.create({
      amount: amountPaise,
      currency: "INR",
      receipt: `gold_${req.userId.toString().slice(-6)}_${Date.now()}`,
      notes: {
        userId: req.userId.toString(),
        planId: selectedPlan.id,
        type: "vingo_gold_subscription",
      },
    });

    const subscription = await GoldSubscription.create({
      user: req.userId,
      planId: selectedPlan.id,
      planName: selectedPlan.name,
      durationDays: selectedPlan.durationDays,
      amountPaid: selectedPlan.price,
      originalPrice: selectedPlan.originalPrice || selectedPlan.price,
      paymentMethod: "online",
      paymentStatus: "pending",
      razorpayOrderId: razorpayOrder.id,
      nonRefundable: true,
    });

    emitGoldRealtimeEvents(req.app.get("io"), {
      subscription: subscription.toObject
        ? subscription.toObject()
        : subscription,
      action: "pending",
      reason: "checkout_initiated",
    });

    return res.status(201).json({
      success: true,
      subscription,
      plan: selectedPlan,
      razorpay: {
        key: process.env.RAZORPAY_KEY_ID,
        orderId: razorpayOrder.id,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
      },
    });
  } catch (error) {
    console.error("Create Gold subscription order error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to initiate Gold membership payment: " + error.message,
    });
  }
};

export const verifyGoldSubscriptionPayment = async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      subscriptionId,
    } = req.body || {};

    if (
      !isValidObjectId(subscriptionId) ||
      !razorpay_order_id ||
      !razorpay_payment_id ||
      !razorpay_signature
    ) {
      return res.status(400).json({
        success: false,
        message: "Missing or invalid Razorpay payment verification fields.",
      });
    }

    const subscription = await GoldSubscription.findById(subscriptionId);
    if (!subscription) {
      return res.status(404).json({
        success: false,
        message: "Subscription record not found",
      });
    }

    if (subscription.user.toString() !== req.userId.toString()) {
      return res.status(403).json({
        success: false,
        message: "Unauthorized subscription verification",
      });
    }

    if (subscription.paymentStatus === "paid") {
      const user = await User.findById(req.userId);
      return res.status(200).json({
        success: true,
        message: "Vingo Gold membership is already active.",
        subscription,
        user: sanitizeUser(user, { includeKyc: false }),
        membership: sanitizeUserGold(user),
      });
    }

    if (subscription.razorpayOrderId !== razorpay_order_id) {
      return res.status(400).json({
        success: false,
        message: "Razorpay order mismatch",
      });
    }

    const generatedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET || "")
      .update(`${subscription.razorpayOrderId}|${razorpay_payment_id}`)
      .digest("hex");

    if (!timingSafeEqualStr(generatedSignature, String(razorpay_signature))) {
      await GoldSubscription.findOneAndUpdate(
        { _id: subscriptionId, paymentStatus: "pending" },
        { $set: { paymentStatus: "failed" } },
      );
      return res.status(400).json({
        success: false,
        message: "Payment signature verification failed",
      });
    }

    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const now = new Date();
    const currentlyActive = isUserGoldActive(user, now);
    const baseStart = currentlyActive
      ? new Date(user.goldMembership.expiresAt)
      : now;
    const nextExpiresAt = new Date(
      baseStart.getTime() +
        Number(subscription.durationDays) * 24 * 60 * 60 * 1000,
    );

    const startedAt =
      currentlyActive && user.goldMembership?.startedAt
        ? user.goldMembership.startedAt
        : now;

    const claimedSubscription = await GoldSubscription.findOneAndUpdate(
      { _id: subscriptionId, user: req.userId, paymentStatus: { $ne: "paid" } },
      {
        $set: {
          paymentStatus: "paid",
          razorpayPaymentId: razorpay_payment_id,
          razorpaySignature: razorpay_signature,
          startsAt: baseStart,
          expiresAt: nextExpiresAt,
        },
      },
      { returnDocument: "after" },
    );

    if (!claimedSubscription) {
      return res.status(200).json({
        success: true,
        message: "Vingo Gold membership is already active.",
        subscription,
        user: sanitizeUser(user, { includeKyc: false }),
        membership: sanitizeUserGold(user),
      });
    }

    user.goldMembership = {
      isActive: true,
      planId: claimedSubscription.planId,
      planName: claimedSubscription.planName,
      status: "active",
      startedAt,
      expiresAt: nextExpiresAt,
      autoRenew: Boolean(user.goldMembership?.autoRenew),
      totalSaved: Number(user.goldMembership?.totalSaved || 0),
      goldOrdersCount: Number(user.goldMembership?.goldOrdersCount || 0),
    };
    await user.save();

    const membership = sanitizeUserGold(user, now);
    const action = currentlyActive ? "extended" : "activated";
    emitGoldRealtimeEvents(req.app.get("io"), {
      user,
      subscription: claimedSubscription.toObject
        ? claimedSubscription.toObject()
        : claimedSubscription,
      action,
      reason: "payment_verified",
    });

    return res.status(200).json({
      success: true,
      message: currentlyActive
        ? `Your Vingo Gold membership has been extended by ${claimedSubscription.durationDays} days!`
        : `Welcome to Vingo Gold! Your ${claimedSubscription.planName} is now active.`,
      subscription: claimedSubscription,
      user: sanitizeUser(user, { includeKyc: false }),
      membership,
    });
  } catch (error) {
    console.error("Verify Gold subscription payment error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to verify Gold subscription: " + error.message,
    });
  }
};

export const markGoldSubscriptionFailed = async (req, res) => {
  try {
    const { subscriptionId } = req.body || {};
    if (!isValidObjectId(subscriptionId)) {
      return res
        .status(400)
        .json({ success: false, message: "Valid subscriptionId required" });
    }
    const subscription = await GoldSubscription.findOne({
      _id: subscriptionId,
      user: req.userId,
    });
    if (subscription && subscription.paymentStatus === "pending") {
      subscription.paymentStatus = "failed";
      await subscription.save();
      emitGoldRealtimeEvents(req.app.get("io"), {
        subscription: subscription.toObject
          ? subscription.toObject()
          : subscription,
        action: "failed",
        reason: "payment_failed",
      });
    }
    return res.status(200).json({ success: true, subscription });
  } catch (error) {
    console.error("Mark Gold payment failed error:", error.message);
    return res.status(500).json({
      success: false,
      message: isProduction() ? "Internal Server Error" : error.message,
    });
  }
};

export const toggleGoldAutoRenew = async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }
    await syncExpiredMembershipIfNeeded(user, req.app.get("io"));

    if (!isUserGoldActive(user)) {
      return res.status(400).json({
        success: false,
        message: "Active Vingo Gold membership required to manage auto-renew.",
      });
    }

    const nextAutoRenew =
      typeof req.body?.autoRenew === "boolean"
        ? req.body.autoRenew
        : !user.goldMembership?.autoRenew;

    user.goldMembership.autoRenew = nextAutoRenew;
    await user.save();

    const membership = sanitizeUserGold(user);
    emitGoldRealtimeEvents(req.app.get("io"), {
      user,
      action: "auto_renew_updated",
      reason: "auto_renew_updated",
    });

    return res.status(200).json({
      success: true,
      message: `Gold auto-renew turned ${nextAutoRenew ? "ON" : "OFF"}`,
      user: sanitizeUser(user, { includeKyc: false }),
      membership,
    });
  } catch (error) {
    console.error("Toggle Gold auto-renew error:", error.message);
    return res.status(500).json({
      success: false,
      message: isProduction() ? "Internal Server Error" : error.message,
    });
  }
};

export const cancelGoldMembership = async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }
    if (!isUserGoldActive(user)) {
      return res.status(400).json({
        success: false,
        message: "No active Vingo Gold membership to cancel.",
      });
    }

    user.goldMembership.isActive = false;
    user.goldMembership.status = "cancelled";
    user.goldMembership.autoRenew = false;
    await user.save();

    const membership = sanitizeUserGold(user);
    emitGoldRealtimeEvents(req.app.get("io"), {
      user,
      action: "cancelled",
      reason: "user_cancelled",
    });

    return res.status(200).json({
      success: true,
      message: "Your Vingo Gold membership has been cancelled.",
      user: sanitizeUser(user, { includeKyc: false }),
      membership,
    });
  } catch (error) {
    console.error("Cancel Gold membership error:", error.message);
    return res.status(500).json({
      success: false,
      message: isProduction() ? "Internal Server Error" : error.message,
    });
  }
};
