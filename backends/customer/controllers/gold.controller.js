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

dotenv.config();

const razorpayInstance = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

const syncExpiredMembershipIfNeeded = async (user) => {
  if (!user) return user;
  const gm = user.goldMembership;
  if (gm?.isActive && gm?.expiresAt && new Date(gm.expiresAt) <= new Date()) {
    user.goldMembership.isActive = false;
    user.goldMembership.status = "expired";
    await user.save();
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

    await syncExpiredMembershipIfNeeded(user);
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
      (p) => p.id === String(planId).trim() && p.isActive !== false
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
    } = req.body;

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
      const user = await User.findById(req.userId).select("-password");
      return res.status(200).json({
        success: true,
        message: "Vingo Gold membership is already active.",
        subscription,
        user,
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
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${subscription.razorpayOrderId}|${razorpay_payment_id}`)
      .digest("hex");

    if (generatedSignature !== razorpay_signature) {
      subscription.paymentStatus = "failed";
      await subscription.save();
      return res.status(400).json({
        success: false,
        message: "Payment signature verification failed",
      });
    }

    const user = await User.findById(req.userId).select("-password");
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const now = new Date();
    const currentlyActive = isUserGoldActive(user, now);
    const baseStart = currentlyActive ? new Date(user.goldMembership.expiresAt) : now;
    const nextExpiresAt = new Date(
      baseStart.getTime() + Number(subscription.durationDays) * 24 * 60 * 60 * 1000
    );

    const startedAt =
      currentlyActive && user.goldMembership?.startedAt
        ? user.goldMembership.startedAt
        : now;

    subscription.paymentStatus = "paid";
    subscription.razorpayPaymentId = razorpay_payment_id;
    subscription.razorpaySignature = razorpay_signature;
    subscription.startsAt = baseStart;
    subscription.expiresAt = nextExpiresAt;
    await subscription.save();

    user.goldMembership = {
      isActive: true,
      planId: subscription.planId,
      planName: subscription.planName,
      status: "active",
      startedAt,
      expiresAt: nextExpiresAt,
      autoRenew: Boolean(user.goldMembership?.autoRenew),
      totalSaved: Number(user.goldMembership?.totalSaved || 0),
      goldOrdersCount: Number(user.goldMembership?.goldOrdersCount || 0),
    };
    await user.save();

    const membership = sanitizeUserGold(user, now);
    const io = req.app.get("io");
    if (io) {
      const uid = user._id.toString();
      const payload = {
        userId: uid,
        goldMembership: user.goldMembership,
        membership,
      };
      io.to(uid).emit("gold-membership-updated", payload);
      io.to(`user_${uid}`).emit("gold-membership-updated", payload);
    }

    return res.status(200).json({
      success: true,
      message: currentlyActive
        ? `Your Vingo Gold membership has been extended by ${subscription.durationDays} days!`
        : `Welcome to Vingo Gold! Your ${subscription.planName} is now active.`,
      subscription,
      user,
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
    const { subscriptionId } = req.body;
    if (!subscriptionId) {
      return res.status(400).json({ success: false, message: "subscriptionId required" });
    }
    const subscription = await GoldSubscription.findOne({
      _id: subscriptionId,
      user: req.userId,
    });
    if (subscription && subscription.paymentStatus === "pending") {
      subscription.paymentStatus = "failed";
      await subscription.save();
    }
    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("Mark Gold payment failed error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};
