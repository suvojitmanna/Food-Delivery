import User from "../models/user.model.js";
import Shop from "../models/shop.model.js";
import Item from "../models/item.model.js";
import Order from "../models/order.model.js";
import DeliverAssignment from "../models/deliveryAssignment.model.js";
import Payout from "../models/payout.model.js";
import PlatformSettings from "../models/platformSettings.model.js";
import GoldSubscription from "../models/goldSubscription.model.js";
import "../models/brand.model.js";
import "../models/address.model.js";
import { sendDeliveryVerificationEmail } from "../utils/mail.js";
import { getGlobalPlatformSettings } from "../../../shared/utils/platformSettings.js";
import {
  isUserGoldActive,
  normalizeGoldConfig,
  sanitizeUserGold,
} from "../../../shared/utils/goldMembership.js";
import {
  calculateOrderSettlement,
  resolveOrderSettlement,
} from "../../../shared/utils/moneyDistribution.js";
import { isValidObjectId } from "../../../shared/utils/cryptoUtils.js";
import { sanitizeUser } from "../../../shared/utils/sanitize.js";
import { withResourceLock } from "../../../shared/utils/asyncLock.js";
import { isAdminOnboardingAllowed } from "../../../shared/config/env.js";

const parseTimeToMinutes = (timeStr = "09:00") => {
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

const isShopCurrentlyOpenNow = (shop, now = new Date()) => {
  if (!shop) return false;
  if (["draft", "under_review", "rejected"].includes(shop.onboardingStatus)) {
    return false;
  }
  if (shop.isOpen === false) return false;

  const weekdayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const todayShort = weekdayNames[now.getDay()];
  if (
    Array.isArray(shop.openDays) &&
    shop.openDays.length > 0 &&
    !shop.openDays.some(
      (d) =>
        String(d).trim().slice(0, 3).toLowerCase() === todayShort.toLowerCase(),
    )
  ) {
    return false;
  }

  const openMins = parseTimeToMinutes(shop.openTime || "09:00");
  const closeMins = parseTimeToMinutes(shop.closeTime || "22:00");
  const currentMins = now.getHours() * 60 + now.getMinutes();

  if (openMins < closeMins) {
    return currentMins >= openMins && currentMins < closeMins;
  }
  return currentMins >= openMins || currentMins < closeMins;
};

export const getAdminOverview = async (req, res) => {
  try {
    const [
      totalUsers,
      totalOwners,
      totalDeliveryBoys,
      onlineDeliveryBoys,
      pendingVerificationDeliveryBoys,
      verifiedDeliveryBoys,
      rejectedDeliveryBoys,
      totalShops,
      candidateOpenShops,
      pendingVerificationShops,
      rejectedShops,
      totalMenuItems,
      totalOrders,
      activeOrders,
      deliveredOrders,
      cancelledOrders,
      settledOrders,
    ] = await Promise.all([
      User.countDocuments({ role: "user" }),
      User.countDocuments({ role: "owner" }),
      User.countDocuments({ role: "deliveryBoy" }),
      User.countDocuments({
        role: "deliveryBoy",
        deliveryOnboardingStatus: "verified",
        isOnline: true,
        isDutyOnline: { $ne: false },
      }),
      User.countDocuments({
        role: "deliveryBoy",
        deliveryOnboardingStatus: "under_review",
      }),
      User.countDocuments({
        role: "deliveryBoy",
        deliveryOnboardingStatus: "verified",
      }),
      User.countDocuments({
        role: "deliveryBoy",
        deliveryOnboardingStatus: { $in: ["rejected", "suspended"] },
      }),
      Shop.countDocuments(),
      Shop.find({
        isOpen: { $ne: false },
        onboardingStatus: { $nin: ["draft", "under_review", "rejected"] },
      }).select("isOpen onboardingStatus openTime closeTime openDays"),
      Shop.countDocuments({ onboardingStatus: "under_review" }),
      Shop.countDocuments({ onboardingStatus: "rejected" }),
      Item.countDocuments(),
      Order.countDocuments(),
      Order.countDocuments({
        orderStatus: {
          $in: [
            "pending",
            "accepted",
            "preparing",
            "processing",
            "out for delivery",
          ],
        },
      }),
      Order.countDocuments({ orderStatus: "delivered" }),
      Order.countDocuments({ orderStatus: "cancelled" }),
      Order.find({
        $or: [{ paymentStatus: "paid" }, { orderStatus: "delivered" }],
      })
        .populate("deliveryAddress")
        .populate("shopOrders.shop", "location commissionRate"),
    ]);

    const now = new Date();
    const openShops = candidateOpenShops.filter((s) =>
      isShopCurrentlyOpenNow(s, now),
    ).length;

    let totalRevenue = 0;
    let platformCommission = 0;
    settledOrders.forEach((ord) => {
      const { orderBreakdown } = resolveOrderSettlement(ord);
      totalRevenue += Number(
        orderBreakdown?.customerPaid ?? ord.totalAmount ?? 0,
      );
      platformCommission += Number(orderBreakdown?.adminNetProfit ?? 0);
    });

    const recentOrders = await Order.find()
      .populate("user", "fullName email mobile profilePic")
      .populate("shopOrders.shop", "name image city")
      .populate("shopOrders.assignDeliveryBoy", "fullName mobile vehicleNumber")
      .sort({ createdAt: -1 })
      .limit(10);

    const recentShops = await Shop.find()
      .populate("owner", "fullName email mobile")
      .populate("items", "name price")
      .sort({ createdAt: -1 })
      .limit(6);

    const recentDeliveryBoys = await User.find({ role: "deliveryBoy" })
      .select("-password")
      .sort({ createdAt: -1 })
      .limit(5);

    const platformSettings = await getGlobalPlatformSettings(PlatformSettings);

    const [activeGoldMembers, paidGoldSubs] = await Promise.all([
      User.countDocuments({
        role: "user",
        "goldMembership.isActive": true,
        "goldMembership.expiresAt": { $gt: new Date() },
      }),
      GoldSubscription.find({ paymentStatus: "paid" })
        .select("amountPaid")
        .lean(),
    ]);
    const goldSubscriptionRevenue = paidGoldSubs.reduce(
      (sum, s) => sum + Number(s.amountPaid || 0),
      0,
    );

    return res.status(200).json({
      success: true,
      platformSettings,
      stats: {
        totalUsers,
        totalOwners,
        totalDeliveryBoys,
        onlineDeliveryBoys,
        pendingVerificationDeliveryBoys,
        verifiedDeliveryBoys,
        rejectedDeliveryBoys,
        totalShops,
        openShops,
        pendingVerificationShops,
        rejectedShops,
        totalMenuItems,
        totalOrders,
        activeOrders,
        deliveredOrders,
        cancelledOrders,
        totalRevenue,
        platformCommission,
        activeGoldMembers,
        goldSubscriptionRevenue,
      },
      recentOrders,
      recentShops,
      recentDeliveryBoys: recentDeliveryBoys.map((b) =>
        sanitizeUser(b, { includeKyc: true }),
      ),
    });
  } catch (error) {
    console.error("Admin Overview Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load admin overview: " + error.message,
    });
  }
};

const buildShopOrderStatsMap = async (shopIds = []) => {
  const filter =
    Array.isArray(shopIds) && shopIds.length > 0
      ? { "shopOrders.shop": { $in: shopIds } }
      : {};

  const orders = await Order.find(filter)
    .populate("deliveryAddress")
    .populate("shopOrders.shop", "location commissionRate");

  const shopIdFilterSet =
    Array.isArray(shopIds) && shopIds.length > 0
      ? new Set(shopIds.map((id) => id.toString()))
      : null;

  const map = new Map();

  orders.forEach((order) => {
    const { shopBreakdowns } = resolveOrderSettlement(order);
    (order.shopOrders || []).forEach((so, idx) => {
      const sId = (so.shop?._id || so.shop)?.toString();
      if (!sId) return;
      if (shopIdFilterSet && !shopIdFilterSet.has(sId)) return;

      if (!map.has(sId)) {
        map.set(sId, {
          totalOrders: 0,
          deliveredOrders: 0,
          cancelledOrders: 0,
          activeOrders: 0,
          grossRevenue: 0,
          platformCommission: 0,
          netPayout: 0,
        });
      }

      const stat = map.get(sId);
      stat.totalOrders += 1;

      if (so.status === "delivered") {
        stat.deliveredOrders += 1;
        const split = shopBreakdowns[idx] || {};
        stat.grossRevenue += Number(split.ownerGross ?? so.subtotal ?? 0);
        stat.platformCommission +=
          Number(split.platformCommission ?? 0) +
          Number(split.commissionGst ?? 0) +
          Number(split.pgFee ?? 0);
        stat.netPayout += Number(split.ownerNetPayout ?? 0);
      } else if (so.status === "cancelled") {
        stat.cancelledOrders += 1;
      } else {
        stat.activeOrders += 1;
      }
    });
  });

  return map;
};

const EMPTY_ORDER_STATS = {
  totalOrders: 0,
  deliveredOrders: 0,
  cancelledOrders: 0,
  activeOrders: 0,
  grossRevenue: 0,
  platformCommission: 0,
  netPayout: 0,
};

export const getAllShops = async (req, res) => {
  try {
    const shops = await Shop.find()
      .populate(
        "owner",
        "fullName email mobile profilePic authType createdAt isEmailVerified isProfileComplete",
      )
      .populate("brand", "name logo")
      .populate("verifiedBy", "fullName email")
      .populate(
        "items",
        "name price originalPrice category type image isAvailable preparationTime gst hasPackingFee packingFee description rating totalReviews dailyQuantity remainingQuantity lastQuantityResetDate",
      )
      .sort({ createdAt: -1 });

    const orderStatsMap = await buildShopOrderStatsMap();

    const enrichedShops = shops.map((shopDoc) => {
      const obj = shopDoc.toObject();
      const stats =
        orderStatsMap.get(shopDoc._id.toString()) || EMPTY_ORDER_STATS;
      return {
        ...obj,
        orderStats: stats,
      };
    });

    const pendingCount = enrichedShops.filter(
      (s) => s.onboardingStatus === "under_review",
    ).length;
    const verifiedCount = enrichedShops.filter(
      (s) =>
        !["draft", "under_review", "rejected"].includes(s.onboardingStatus),
    ).length;
    const rejectedCount = enrichedShops.filter(
      (s) => s.onboardingStatus === "rejected",
    ).length;

    return res.status(200).json({
      success: true,
      count: enrichedShops.length,
      pendingCount,
      verifiedCount,
      rejectedCount,
      shops: enrichedShops,
    });
  } catch (error) {
    console.error("Admin Get Shops Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch shops: " + error.message,
    });
  }
};

const fetchShopOrdersSummary = async (shopId) => {
  if (!shopId) return [];
  const orders = await Order.find({ "shopOrders.shop": shopId })
    .populate("user", "fullName email mobile")
    .populate("shopOrders.assignDeliveryBoy", "fullName mobile vehicleNumber")
    .sort({ createdAt: -1 })
    .limit(50);

  return orders.map((order) => {
    const subOrder = order.shopOrders.find(
      (so) => (so.shop?._id || so.shop)?.toString() === shopId.toString(),
    );
    return {
      _id: order._id,
      createdAt: order.createdAt,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      customer: order.user,
      deliveryAddress: order.deliveryAddress,
      status: subOrder?.status || order.orderStatus || "pending",
      subtotal: subOrder?.subtotal || 0,
      items: subOrder?.items || [],
      deliveryBoy: subOrder?.assignDeliveryBoy || null,
    };
  });
};

export const getShopFullDetails = async (req, res) => {
  try {
    const { shopId } = req.params;
    if (!isValidObjectId(shopId)) {
      return res.status(400).json({ success: false, message: "Invalid shop ID" });
    }
    const shop = await Shop.findById(shopId)
      .populate(
        "owner",
        "fullName email mobile profilePic authType createdAt isEmailVerified isProfileComplete",
      )
      .populate("brand", "name logo")
      .populate("verifiedBy", "fullName email")
      .populate(
        "items",
        "name price originalPrice category type image isAvailable preparationTime gst hasPackingFee packingFee description rating totalReviews dailyQuantity remainingQuantity lastQuantityResetDate",
      );

    if (!shop) {
      return res
        .status(404)
        .json({ success: false, message: "Shop not found" });
    }

    const ownerId = shop.owner?._id || shop.owner;
    const ownerShopsRaw = ownerId
      ? await Shop.find({ owner: ownerId })
          .populate(
            "items",
            "name price originalPrice category type image isAvailable",
          )
          .sort({ createdAt: -1 })
      : [shop];

    const ownerShopIds = ownerShopsRaw.map((s) => s._id);
    const statsMap = await buildShopOrderStatsMap(ownerShopIds);

    const ownerShops = ownerShopsRaw.map((s) => ({
      ...s.toObject(),
      orderStats: statsMap.get(s._id.toString()) || EMPTY_ORDER_STATS,
    }));

    const shopOrders = await fetchShopOrdersSummary(shop._id);

    const shopObj = {
      ...shop.toObject(),
      orderStats: statsMap.get(shop._id.toString()) || EMPTY_ORDER_STATS,
    };

    return res.status(200).json({
      success: true,
      shop: shopObj,
      owner: shop.owner,
      ownerShops,
      orders: shopOrders,
    });
  } catch (error) {
    console.error("Admin Get Shop Full Details Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch restaurant details: " + error.message,
    });
  }
};

export const getOwnerFullDetails = async (req, res) => {
  try {
    const { ownerId } = req.params;
    if (!isValidObjectId(ownerId)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid owner ID" });
    }
    const owner = await User.findById(ownerId).select("-password");
    if (!owner) {
      return res
        .status(404)
        .json({ success: false, message: "Owner not found" });
    }

    const ownerShopsRaw = await Shop.find({ owner: ownerId })
      .populate("brand", "name logo")
      .populate("verifiedBy", "fullName email")
      .populate(
        "items",
        "name price originalPrice category type image isAvailable preparationTime gst hasPackingFee packingFee description rating totalReviews dailyQuantity remainingQuantity lastQuantityResetDate",
      )
      .sort({ createdAt: -1 });

    const ownerShopIds = ownerShopsRaw.map((s) => s._id);
    const statsMap = await buildShopOrderStatsMap(ownerShopIds);

    const ownerShops = ownerShopsRaw.map((s) => ({
      ...s.toObject(),
      orderStats: statsMap.get(s._id.toString()) || EMPTY_ORDER_STATS,
    }));

    const primaryShop = ownerShops[0] || null;
    const shopOrders = primaryShop
      ? await fetchShopOrdersSummary(primaryShop._id)
      : [];

    return res.status(200).json({
      success: true,
      owner: sanitizeUser(owner, { includeKyc: true }),
      shop: primaryShop,
      ownerShops,
      orders: shopOrders,
    });
  } catch (error) {
    console.error("Admin Get Owner Full Details Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch owner details: " + error.message,
    });
  }
};

export const verifyShop = async (req, res) => {
  try {
    const { shopId } = req.params;
    if (!isValidObjectId(shopId)) {
      return res.status(400).json({ success: false, message: "Invalid shop ID" });
    }
    const { action, note } = req.body;

    if (!["verify", "reject", "suspend"].includes(action)) {
      return res.status(400).json({
        success: false,
        message: "Action must be verify, reject, or suspend",
      });
    }

    const shop = await Shop.findById(shopId);
    if (!shop) {
      return res
        .status(404)
        .json({ success: false, message: "Shop not found" });
    }

    if (action === "verify") {
      shop.onboardingStatus = "verified";
      shop.isOpen = true;
      shop.verifiedAt = new Date();
      shop.verifiedBy = req.user._id;
      shop.verificationNote = (note || "").trim();
    } else if (action === "reject") {
      shop.onboardingStatus = "rejected";
      shop.isOpen = false;
      shop.verificationNote =
        (note || "").trim() || "KYC or restaurant details require correction.";
    } else {
      shop.onboardingStatus = "under_review";
      shop.isOpen = false;
      shop.verificationNote = (note || "").trim();
    }

    await shop.save();
    await shop.populate(
      "owner",
      "fullName email mobile profilePic authType createdAt isEmailVerified isProfileComplete",
    );
    await shop.populate("brand", "name logo");
    await shop.populate("verifiedBy", "fullName email");
    await shop.populate("items");

    const io = req.app.get("io");
    if (io) {
      const payload = {
        shopId: shop._id.toString(),
        onboardingStatus: shop.onboardingStatus,
        verificationNote: shop.verificationNote,
        isOpen: shop.isOpen,
        name: shop.name,
      };
      io.emit("shop-verification-updated", payload);
      io.emit("shop-status-updated", {
        shopId: shop._id.toString(),
        isOpen: shop.isOpen,
        rushMode: shop.rushMode,
        name: shop.name,
      });
      if (shop.owner?._id) {
        io.to(shop.owner._id.toString()).emit(
          "shop-verification-updated",
          payload,
        );
      }
    }

    const actionLabels = {
      verify: `${shop.name} verified and is now LIVE on Vingo!`,
      reject: `${shop.name} verification rejected and taken offline.`,
      suspend: `${shop.name} moved to Pending Review and taken offline.`,
    };

    return res.status(200).json({
      success: true,
      message: actionLabels[action],
      shop,
    });
  } catch (error) {
    console.error("Admin Verify Shop Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update verification status: " + error.message,
    });
  }
};

export const updateShopStatus = async (req, res) => {
  try {
    const { shopId } = req.params;
    if (!isValidObjectId(shopId)) {
      return res.status(400).json({ success: false, message: "Invalid shop ID" });
    }
    const {
      isOpen,
      isCodEnabled,
      isGoldPartner,
      goldExtraDiscountPercent,
      goldExtraDiscountMaxCap,
      goldMinOrderValue,
      goldDineOutDiscountPercent,
      name,
      city,
      address,
      deliveryFee,
      deliveryTime,
    } = req.body;

    const shop = await Shop.findById(shopId);
    if (!shop) {
      return res
        .status(404)
        .json({ success: false, message: "Shop not found" });
    }

    if (
      isOpen === true &&
      ["draft", "under_review", "rejected"].includes(shop.onboardingStatus)
    ) {
      return res.status(400).json({
        success: false,
        message: "Verify this restaurant before opening it to customers.",
      });
    }

    if (typeof isOpen === "boolean") shop.isOpen = isOpen;
    if (typeof isCodEnabled === "boolean") shop.isCodEnabled = isCodEnabled;
    if (typeof isGoldPartner === "boolean") shop.isGoldPartner = isGoldPartner;
    if (goldExtraDiscountPercent !== undefined) {
      shop.goldExtraDiscountPercent = Math.max(
        0,
        Math.min(30, Number(goldExtraDiscountPercent) || 0),
      );
    }
    if (goldExtraDiscountMaxCap !== undefined) {
      shop.goldExtraDiscountMaxCap = Math.max(
        0,
        Number(goldExtraDiscountMaxCap) || 0,
      );
    }
    if (goldMinOrderValue !== undefined) {
      shop.goldMinOrderValue = Math.max(0, Number(goldMinOrderValue) || 0);
    }
    if (goldDineOutDiscountPercent !== undefined) {
      shop.goldDineOutDiscountPercent = Math.max(
        0,
        Math.min(60, Number(goldDineOutDiscountPercent) || 0),
      );
    }
    if (name) shop.name = name;
    if (city) shop.city = city;
    if (address) shop.address = address;
    if (deliveryFee !== undefined) shop.deliveryFee = deliveryFee;
    if (deliveryTime !== undefined) shop.deliveryTime = deliveryTime;

    await shop.save();

    const io = req.app.get("io");
    if (io) {
      io.emit("shop-status-updated", {
        shopId: shop._id.toString(),
        ...(typeof isOpen === "boolean" ? { isOpen: shop.isOpen } : {}),
        ...(typeof isCodEnabled === "boolean"
          ? { isCodEnabled: shop.isCodEnabled !== false }
          : {}),
        isGoldPartner: shop.isGoldPartner !== false,
        goldExtraDiscountPercent: shop.goldExtraDiscountPercent ?? 10,
        goldExtraDiscountMaxCap: shop.goldExtraDiscountMaxCap ?? 100,
        goldMinOrderValue: shop.goldMinOrderValue ?? 199,
        goldDineOutDiscountPercent: shop.goldDineOutDiscountPercent ?? 25,
        rushMode: shop.rushMode,
        name: shop.name,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Shop updated successfully",
      shop,
    });
  } catch (error) {
    console.error("Admin Update Shop Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update shop: " + error.message,
    });
  }
};

export const deleteShop = async (req, res) => {
  try {
    const { shopId } = req.params;
    if (!isValidObjectId(shopId)) {
      return res.status(400).json({ success: false, message: "Invalid shop ID" });
    }
    const shop = await Shop.findById(shopId);
    if (!shop) {
      return res
        .status(404)
        .json({ success: false, message: "Shop not found" });
    }

    await Item.deleteMany({ shop: shopId });
    await Shop.findByIdAndDelete(shopId);

    return res.status(200).json({
      success: true,
      message: "Shop and all its menu items deleted successfully",
    });
  } catch (error) {
    console.error("Admin Delete Shop Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to delete shop: " + error.message,
    });
  }
};

const summarizeDeliveryPartnerTrips = async (boyId) => {
  const orders = await Order.find({
    "shopOrders.assignDeliveryBoy": boyId,
  })
    .populate("user", "fullName email mobile")
    .populate("deliveryAddress")
    .populate("shopOrders.shop", "name image city address location")
    .sort({ createdAt: -1 })
    .limit(100);

  let totalTrips = 0;
  let deliveredTrips = 0;
  let activeTrips = 0;
  let cancelledTrips = 0;
  let totalEarnings = 0;
  let totalTips = 0;
  let totalDistanceKm = 0;
  const trips = [];

  orders.forEach((order) => {
    const { shopBreakdowns } = resolveOrderSettlement(order);
    (order.shopOrders || []).forEach((so, idx) => {
      if (so.assignDeliveryBoy?.toString() !== boyId.toString()) return;
      totalTrips += 1;

      const split = shopBreakdowns[idx] || {};
      const distanceKm = Number(split.distanceKm) || 0;
      const tip = Number(split.riderTip) || 0;
      const riderEarning = Number(split.riderTotalPayout) || 0;

      if (so.status === "delivered") {
        deliveredTrips += 1;
        totalEarnings += riderEarning;
        totalTips += tip;
        totalDistanceKm += distanceKm;
      } else if (so.status === "cancelled") {
        cancelledTrips += 1;
      } else {
        activeTrips += 1;
      }

      trips.push({
        orderId: order._id,
        shopOrderId: so._id,
        createdAt: order.createdAt,
        deliveredAt: so.deliveredAt || so.updatedAt || order.updatedAt,
        status: so.status || order.orderStatus || "pending",
        shop: so.shop,
        customer: order.user,
        deliveryAddress: order.deliveryAddress,
        subtotal: Number(so.subtotal || 0),
        riderEarning,
        tip,
        distanceKm,
        paymentMethod: order.paymentMethod || "cod",
        paymentStatus: order.paymentStatus || "pending",
        items: so.items || [],
      });
    });
  });

  return {
    trips,
    tripStats: {
      totalTrips,
      deliveredTrips,
      activeTrips,
      cancelledTrips,
      totalEarnings,
      totalTips,
      totalDistanceKm: parseFloat(totalDistanceKm.toFixed(1)),
    },
  };
};

export const getAllDeliveryBoys = async (req, res) => {
  try {
    const boys = await User.find({ role: "deliveryBoy" })
      .select("-password")
      .populate("deliveryVerifiedBy", "fullName email")
      .sort({ createdAt: -1 });

    const boyIds = boys.map((b) => b._id);

    const [activeAssignments, partnerOrders] =
      boyIds.length > 0
        ? await Promise.all([
            DeliverAssignment.find({
              assignedTo: { $in: boyIds },
              status: "assigned",
            }).populate("shop", "name address city"),
            Order.find({ "shopOrders.assignDeliveryBoy": { $in: boyIds } })
              .populate("deliveryAddress")
              .populate("shopOrders.shop", "location commissionRate")
              .sort({ createdAt: -1 }),
          ])
        : [[], []];

    const activeAssignmentMap = new Map();
    activeAssignments.forEach((asgn) => {
      const key = asgn.assignedTo?.toString();
      if (key && !activeAssignmentMap.has(key)) {
        activeAssignmentMap.set(key, asgn);
      }
    });

    const boyIdSet = new Set(boyIds.map((id) => id.toString()));
    const tripStatsMap = new Map();

    partnerOrders.forEach((order) => {
      const { shopBreakdowns } = resolveOrderSettlement(order);
      (order.shopOrders || []).forEach((so, idx) => {
        const riderId = so.assignDeliveryBoy?.toString();
        if (!riderId || !boyIdSet.has(riderId)) return;

        if (!tripStatsMap.has(riderId)) {
          tripStatsMap.set(riderId, {
            totalTrips: 0,
            deliveredTrips: 0,
            activeTrips: 0,
            cancelledTrips: 0,
            totalEarnings: 0,
            totalTips: 0,
            totalDistanceKm: 0,
          });
        }

        const stat = tripStatsMap.get(riderId);
        stat.totalTrips += 1;

        const split = shopBreakdowns[idx] || {};
        const distanceKm = Number(split.distanceKm) || 0;
        const tip = Number(split.riderTip) || 0;
        const riderEarning = Number(split.riderTotalPayout) || 0;

        if (so.status === "delivered") {
          stat.deliveredTrips += 1;
          stat.totalEarnings += riderEarning;
          stat.totalTips += tip;
          stat.totalDistanceKm += distanceKm;
        } else if (so.status === "cancelled") {
          stat.cancelledTrips += 1;
        } else {
          stat.activeTrips += 1;
        }
      });
    });

    const enrichedBoys = boys.map((boy) => {
      const idStr = boy._id.toString();
      const rawStats = tripStatsMap.get(idStr) || {
        totalTrips: 0,
        deliveredTrips: 0,
        activeTrips: 0,
        cancelledTrips: 0,
        totalEarnings: 0,
        totalTips: 0,
        totalDistanceKm: 0,
      };
      const tripStats = {
        ...rawStats,
        totalDistanceKm: parseFloat(rawStats.totalDistanceKm.toFixed(1)),
      };

      return {
        ...sanitizeUser(boy, { includeKyc: true }),
        deliveryOnboardingStatus:
          boy.deliveryOnboardingStatus || "not_submitted",
        activeAssignment: activeAssignmentMap.get(idStr) || null,
        completedOrdersCount: tripStats.deliveredTrips,
        tripStats,
      };
    });

    const pendingCount = enrichedBoys.filter(
      (b) => b.deliveryOnboardingStatus === "under_review",
    ).length;
    const verifiedCount = enrichedBoys.filter(
      (b) => b.deliveryOnboardingStatus === "verified",
    ).length;
    const rejectedCount = enrichedBoys.filter((b) =>
      ["rejected", "suspended"].includes(b.deliveryOnboardingStatus),
    ).length;
    const incompleteCount = enrichedBoys.filter(
      (b) =>
        !b.deliveryOnboardingStatus ||
        b.deliveryOnboardingStatus === "not_submitted",
    ).length;

    return res.status(200).json({
      success: true,
      count: enrichedBoys.length,
      pendingCount,
      verifiedCount,
      rejectedCount,
      incompleteCount,
      deliveryBoys: enrichedBoys,
    });
  } catch (error) {
    console.error("Admin Get Delivery Boys Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch delivery partners: " + error.message,
    });
  }
};

export const getDeliveryBoyFullDetails = async (req, res) => {
  try {
    const { boyId } = req.params;
    if (!isValidObjectId(boyId)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid delivery partner ID" });
    }
    const boy = await User.findOne({ _id: boyId, role: "deliveryBoy" })
      .select("-password")
      .populate("deliveryVerifiedBy", "fullName email");

    if (!boy) {
      return res.status(404).json({
        success: false,
        message: "Delivery partner not found",
      });
    }

    const [activeAssignment, tripSummary] = await Promise.all([
      DeliverAssignment.findOne({
        assignedTo: boy._id,
        status: "assigned",
      }).populate("shop", "name image address city location"),
      summarizeDeliveryPartnerTrips(boy._id),
    ]);

    return res.status(200).json({
      success: true,
      deliveryBoy: {
        ...sanitizeUser(boy, { includeKyc: true }),
        deliveryOnboardingStatus:
          boy.deliveryOnboardingStatus || "not_submitted",
        activeAssignment,
        completedOrdersCount: tripSummary.tripStats.deliveredTrips,
        tripStats: tripSummary.tripStats,
      },
      trips: tripSummary.trips,
      tripStats: tripSummary.tripStats,
    });
  } catch (error) {
    console.error("Admin Get Delivery Boy Details Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch delivery partner details: " + error.message,
    });
  }
};

export const verifyDeliveryBoy = async (req, res) => {
  try {
    const { boyId } = req.params;
    if (!isValidObjectId(boyId)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid delivery partner ID" });
    }
    const { action, note } = req.body;

    if (!["verify", "reject", "suspend"].includes(action)) {
      return res.status(400).json({
        success: false,
        message: "Action must be verify, reject, or suspend",
      });
    }

    const boy = await User.findOne({ _id: boyId, role: "deliveryBoy" });
    if (!boy) {
      return res.status(404).json({
        success: false,
        message: "Delivery partner not found",
      });
    }

    if (action === "verify") {
      const hasSubmittedKyc =
        (boy.deliveryOnboardingStatus &&
          boy.deliveryOnboardingStatus !== "not_submitted") ||
        Boolean(boy.aadhaarNumber || boy.panNumber || boy.vehicleNumber);

      if (!hasSubmittedKyc) {
        return res.status(400).json({
          success: false,
          message:
            "This delivery partner has not submitted their KYC registration details yet.",
        });
      }

      boy.deliveryOnboardingStatus = "verified";
      boy.deliveryVerifiedAt = new Date();
      boy.deliveryVerifiedBy = req.user._id;
      boy.deliveryVerificationNote = (note || "").trim();
      boy.isDutyOnline = true;
      boy.isProfileComplete = true;
    } else if (action === "reject") {
      boy.deliveryOnboardingStatus = "rejected";
      boy.isDutyOnline = false;
      boy.isOnline = false;
      boy.deliveryVerificationNote =
        (note || "").trim() ||
        "KYC, driving license, or bank details require correction.";
    } else {
      boy.deliveryOnboardingStatus = "suspended";
      boy.isDutyOnline = false;
      boy.isOnline = false;
      boy.deliveryVerificationNote =
        (note || "").trim() || "Account paused by Vingo Admin for review.";
    }

    await boy.save();
    await boy.populate("deliveryVerifiedBy", "fullName email");

    const safeBoy = sanitizeUser(boy, { includeKyc: true });

    const io = req.app.get("io");
    if (io) {
      const payload = {
        boyId: boy._id.toString(),
        deliveryOnboardingStatus: boy.deliveryOnboardingStatus,
        deliveryVerificationNote: boy.deliveryVerificationNote,
        deliveryVerifiedAt: boy.deliveryVerifiedAt,
        isDutyOnline: boy.isDutyOnline,
        isOnline: boy.isOnline,
        fullName: boy.fullName,
      };
      io.emit("delivery-verification-updated", payload);
      io.to(boy._id.toString()).emit("delivery-verification-updated", payload);
      io.to(`user_${boy._id.toString()}`).emit(
        "delivery-verification-updated",
        payload,
      );
      if (boy.socketId) {
        io.to(boy.socketId).emit("delivery-verification-updated", payload);
      }
    }

    sendDeliveryVerificationEmail({
      email: boy.riderContact?.email || boy.email,
      fullName: boy.fullName,
      action,
      note: boy.deliveryVerificationNote,
    }).catch((err) =>
      console.error("Delivery verification email failed:", err.message),
    );

    const actionLabels = {
      verify: `${boy.fullName} verified and activated on Vingo Delivery Fleet!`,
      reject: `${boy.fullName} verification rejected and taken off duty.`,
      suspend: `${boy.fullName} suspended and taken off duty.`,
    };

    return res.status(200).json({
      success: true,
      message: actionLabels[action],
      deliveryBoy: safeBoy,
    });
  } catch (error) {
    console.error("Admin Verify Delivery Boy Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update verification status: " + error.message,
    });
  }
};

export const updateDeliveryBoy = async (req, res) => {
  try {
    const { boyId } = req.params;
    if (!isValidObjectId(boyId)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid delivery partner ID" });
    }
    const { fullName, mobile, vehicleNumber, isOnline, isDutyOnline } =
      req.body;

    const boy = await User.findOne({ _id: boyId, role: "deliveryBoy" });
    if (!boy) {
      return res
        .status(404)
        .json({ success: false, message: "Delivery partner not found" });
    }

    if (
      (isOnline === true || isDutyOnline === true) &&
      boy.deliveryOnboardingStatus !== "verified"
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Verify this delivery partner's KYC before marking them online.",
      });
    }

    if (fullName) boy.fullName = fullName;
    if (mobile) boy.mobile = mobile;
    if (vehicleNumber !== undefined) boy.vehicleNumber = vehicleNumber;
    if (isOnline !== undefined) {
      boy.isOnline = isOnline;
      if (isDutyOnline === undefined) boy.isDutyOnline = isOnline;
    }
    if (isDutyOnline !== undefined) {
      boy.isDutyOnline = isDutyOnline;
      boy.isOnline = isDutyOnline;
    }

    await boy.save();
    await boy.populate("deliveryVerifiedBy", "fullName email");

    return res.status(200).json({
      success: true,
      message: "Delivery partner updated successfully",
      deliveryBoy: sanitizeUser(boy, { includeKyc: true }),
    });
  } catch (error) {
    console.error("Admin Update Delivery Boy Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update delivery partner: " + error.message,
    });
  }
};

export const deleteDeliveryBoy = async (req, res) => {
  try {
    const { boyId } = req.params;
    if (!isValidObjectId(boyId)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid delivery partner ID" });
    }
    const deleted = await User.findByIdAndDelete(boyId);
    if (!deleted) {
      return res
        .status(404)
        .json({ success: false, message: "Delivery partner not found" });
    }

    return res.status(200).json({
      success: true,
      message: "Delivery partner removed successfully",
    });
  } catch (error) {
    console.error("Admin Delete Delivery Boy Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to delete delivery partner: " + error.message,
    });
  }
};

export const getAllUsers = async (req, res) => {
  try {
    const [users, orderCountRows] = await Promise.all([
      User.find().select("-password").sort({ createdAt: -1 }),
      Order.aggregate([{ $group: { _id: "$user", count: { $sum: 1 } } }]),
    ]);

    const orderCountMap = new Map(
      orderCountRows.map((row) => [String(row._id), row.count]),
    );

    const enrichedUsers = users.map((u) => ({
      ...sanitizeUser(u, { includeKyc: false }),
      orderCount: orderCountMap.get(u._id.toString()) || 0,
    }));

    return res.status(200).json({
      success: true,
      count: enrichedUsers.length,
      users: enrichedUsers,
    });
  } catch (error) {
    console.error("Admin Get Users Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch users: " + error.message,
    });
  }
};

export const updateUserRole = async (req, res) => {
  try {
    const { userId } = req.params;
    if (!isValidObjectId(userId)) {
      return res.status(400).json({ success: false, message: "Invalid user ID" });
    }
    const { role } = req.body;

    if (!["user", "owner", "deliveryBoy", "admin"].includes(role)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid role specified" });
    }

    if (
      req.user?._id &&
      String(userId) === req.user._id.toString() &&
      role !== "admin"
    ) {
      return res.status(400).json({
        success: false,
        message: "You cannot remove your own admin role.",
      });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }

    user.role = role;
    await user.save();

    return res.status(200).json({
      success: true,
      message: `User role updated to ${role} successfully`,
      user: {
        _id: user._id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Admin Update Role Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update role: " + error.message,
    });
  }
};

export const deleteUser = async (req, res) => {
  try {
    const { userId } = req.params;
    if (!isValidObjectId(userId)) {
      return res.status(400).json({ success: false, message: "Invalid user ID" });
    }
    if (req.user?._id && String(userId) === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: "You cannot delete your own active admin account.",
      });
    }
    const deleted = await User.findByIdAndDelete(userId);
    if (!deleted) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    return res.status(200).json({
      success: true,
      message: "User deleted successfully",
    });
  } catch (error) {
    console.error("Admin Delete User Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to delete user: " + error.message,
    });
  }
};

export const getAllOrders = async (req, res) => {
  try {
    const { status, search } = req.query;

    let filter = {};
    if (status && status !== "all") {
      filter.$or = [{ orderStatus: status }, { "shopOrders.status": status }];
    }

    const orders = await Order.find(filter)
      .populate("user", "fullName email mobile profilePic")
      .populate("shopOrders.shop", "name image city address location")
      .populate("shopOrders.owner", "fullName email mobile")
      .populate(
        "shopOrders.assignDeliveryBoy",
        "fullName mobile vehicleNumber profilePic location",
      )
      .sort({ createdAt: -1 });

    let filtered = orders;
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      filtered = orders.filter((o) => {
        const orderId = o._id.toString().toLowerCase();
        const customerName = o.user?.fullName?.toLowerCase() || "";
        const shopName = o.shopOrders?.[0]?.shop?.name?.toLowerCase() || "";
        return (
          orderId.includes(q) ||
          customerName.includes(q) ||
          shopName.includes(q)
        );
      });
    }

    return res.status(200).json({
      success: true,
      count: filtered.length,
      orders: filtered,
    });
  } catch (error) {
    console.error("Admin Get Orders Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch orders: " + error.message,
    });
  }
};

export const updateOrderStatusByAdmin = async (req, res) => {
  try {
    const { orderId } = req.params;
    if (!isValidObjectId(orderId)) {
      return res.status(400).json({ success: false, message: "Invalid order ID" });
    }
    const { status, shopId } = req.body;

    const order = await Order.findById(orderId)
      .populate("user", "socketId _id")
      .populate("deliveryAddress")
      .populate("shopOrders.shop", "name location commissionRate")
      .populate("shopOrders.owner", "socketId _id")
      .populate("shopOrders.assignDeliveryBoy", "socketId _id");

    if (!order) {
      return res
        .status(404)
        .json({ success: false, message: "Order not found" });
    }

    order.orderStatus = status;

    order.shopOrders.forEach((so) => {
      const curShopId = (so.shop?._id || so.shop)?.toString();
      if (!shopId || curShopId === shopId.toString()) {
        so.status = status;
        if (status === "delivered") {
          so.deliveredAt = so.deliveredAt || new Date();
        }
      }
    });

    if (status === "delivered") {
      if (order.paymentMethod?.toLowerCase() === "cod") {
        order.paymentStatus = "paid";
      }
      const { orderBreakdown, shopBreakdowns } =
        calculateOrderSettlement(order);
      if (orderBreakdown) {
        order.settlementBreakdown = {
          ...orderBreakdown,
          settledAt: new Date(),
        };
      }
      order.shopOrders.forEach((so, idx) => {
        if (shopBreakdowns[idx]) {
          so.settlementBreakdown = {
            ...shopBreakdowns[idx],
            settledAt: so.status === "delivered" ? new Date() : null,
          };
        }
      });
    }

    await order.save();

    const io = req.app.get("io");
    if (io) {
      const payload = {
        orderId: order._id.toString(),
        shopId: shopId || order.shopOrders?.[0]?.shop?._id?.toString(),
        status,
        orderStatus: status,
        userId: order.user?._id?.toString(),
      };

      if (order.user?._id)
        io.to(order.user._id.toString()).emit("update-status", payload);
      if (order.user?.socketId)
        io.to(order.user.socketId).emit("update-status", payload);
      io.to(`order_${order._id}`).emit("update-status", payload);

      order.shopOrders.forEach((so) => {
        if (so.owner?._id)
          io.to(so.owner._id.toString()).emit("update-status", payload);
        if (so.owner?.socketId)
          io.to(so.owner.socketId).emit("update-status", payload);
        if (so.assignDeliveryBoy?._id)
          io.to(so.assignDeliveryBoy._id.toString()).emit(
            "update-status",
            payload,
          );
        if (so.assignDeliveryBoy?.socketId)
          io.to(so.assignDeliveryBoy.socketId).emit("update-status", payload);
      });

      if (status === "cancelled") {
        io.to(`order_${order._id}`).emit("order-cancelled", payload);

        if (order.isGoldOrder && order.goldSavingsCredited) {
          const claimed = await Order.findOneAndUpdate(
            { _id: order._id, goldSavingsCredited: true },
            { $set: { goldSavingsCredited: false } },
            { returnDocument: "after" },
          );
          if (claimed) {
            const totalSavedNow =
              Math.max(0, Number(order.goldDeliverySaved || 0)) +
              Math.max(0, Number(order.goldDiscount || 0));
            const userDoc = await User.findById(
              order.user?._id || order.user,
            ).select("-password");
            if (userDoc) {
              userDoc.goldMembership = userDoc.goldMembership || {};
              userDoc.goldMembership.totalSaved = Math.max(
                0,
                Number(userDoc.goldMembership.totalSaved || 0) - totalSavedNow,
              );
              userDoc.goldMembership.goldOrdersCount = Math.max(
                0,
                Number(userDoc.goldMembership.goldOrdersCount || 0) - 1,
              );
              await userDoc.save();

              const uid = userDoc._id.toString();
              const membership = sanitizeUserGold(userDoc);
              const gmPayload = {
                userId: uid,
                orderId: order._id.toString(),
                goldMembership: userDoc.goldMembership,
                membership,
                action: "order_savings_reverted",
                reason: "order_cancelled",
              };
              io.to(uid).emit("gold-membership-updated", gmPayload);
              io.to(`user_${uid}`).emit("gold-membership-updated", gmPayload);
            }
          }
          io.to("admin").emit("gold-admin-updated", {
            orderId: order._id.toString(),
            action: "gold_order_cancelled",
            reason: "order_cancelled",
          });
        }
      } else if (status === "delivered" && order.isGoldOrder) {
        io.to("admin").emit("gold-admin-updated", {
          orderId: order._id.toString(),
          action: "gold_order_delivered",
          reason: "order_delivered",
        });
      }
    }

    return res.status(200).json({
      success: true,
      message: `Order status updated to ${status} by Vingo Owner`,
      order,
    });
  } catch (error) {
    console.error("Admin Update Order Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update order: " + error.message,
    });
  }
};

export const getAllItems = async (req, res) => {
  try {
    const items = await Item.find()
      .populate("shop", "name city address isOpen")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: items.length,
      items,
    });
  } catch (error) {
    console.error("Admin Get Items Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch menu items: " + error.message,
    });
  }
};

export const updateItemByAdmin = async (req, res) => {
  try {
    const { itemId } = req.params;
    if (!isValidObjectId(itemId)) {
      return res.status(400).json({ success: false, message: "Invalid item ID" });
    }
    const {
      name,
      price,
      originalPrice,
      category,
      type,
      isAvailable,
      description,
      gst,
      hasPackingFee,
      packingFee,
    } = req.body;

    const item = await Item.findById(itemId);
    if (!item) {
      return res
        .status(404)
        .json({ success: false, message: "Item not found" });
    }

    if (name) item.name = name;
    if (price !== undefined) item.price = price;
    if (originalPrice !== undefined) item.originalPrice = originalPrice;
    if (category) item.category = category;
    if (type) item.type = type;
    if (isAvailable !== undefined) item.isAvailable = isAvailable;
    if (description !== undefined) item.description = description;
    if (gst !== undefined) item.gst = Math.max(0, Number(gst) || 0);
    if (hasPackingFee !== undefined) {
      const enabled = hasPackingFee === true || hasPackingFee === "true";
      item.hasPackingFee = enabled;
      if (!enabled) {
        item.packingFee = 0;
      } else if (packingFee !== undefined && packingFee !== "") {
        item.packingFee = Math.max(0, Number(packingFee) || 0);
      }
    } else if (packingFee !== undefined && packingFee !== "") {
      const feeNum = Math.max(0, Number(packingFee) || 0);
      item.packingFee = feeNum;
      item.hasPackingFee = feeNum > 0;
    }

    await item.save();

    return res.status(200).json({
      success: true,
      message: "Menu item updated successfully",
      item,
    });
  } catch (error) {
    console.error("Admin Update Item Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update item: " + error.message,
    });
  }
};

export const deleteItemByAdmin = async (req, res) => {
  try {
    const { itemId } = req.params;
    if (!isValidObjectId(itemId)) {
      return res.status(400).json({ success: false, message: "Invalid item ID" });
    }
    const item = await Item.findById(itemId);
    if (!item) {
      return res
        .status(404)
        .json({ success: false, message: "Item not found" });
    }

    await Shop.findByIdAndUpdate(item.shop, {
      $pull: { items: itemId },
    });

    await Item.findByIdAndDelete(itemId);

    return res.status(200).json({
      success: true,
      message: "Item deleted from shop menu successfully",
    });
  } catch (error) {
    console.error("Admin Delete Item Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to delete item: " + error.message,
    });
  }
};

export const addItemByAdmin = async (req, res) => {
  try {
    const {
      shopId,
      name,
      price,
      originalPrice,
      category,
      type,
      description,
      image,
      gst,
      hasPackingFee,
      packingFee,
    } = req.body;

    if (!shopId || !name || !price || !category || !image) {
      return res.status(400).json({
        success: false,
        message: "shopId, name, price, category, and image are required",
      });
    }
    if (!isValidObjectId(shopId)) {
      return res.status(400).json({ success: false, message: "Invalid shop ID" });
    }

    const shop = await Shop.findById(shopId);
    if (!shop) {
      return res
        .status(404)
        .json({ success: false, message: "Shop not found" });
    }

    const enabledPacking = hasPackingFee === true || hasPackingFee === "true";
    const resolvedPackingFee = enabledPacking
      ? Math.max(0, Number(packingFee) || 10)
      : 0;

    const newItem = await Item.create({
      shop: shopId,
      name,
      price,
      originalPrice: originalPrice || 0,
      gst: gst !== undefined && gst !== "" ? Math.max(0, Number(gst) || 0) : 0,
      hasPackingFee: enabledPacking && resolvedPackingFee > 0,
      packingFee: enabledPacking ? resolvedPackingFee : 0,
      category,
      type: type || "Veg",
      description: description || "",
      image,
      isAvailable: true,
    });

    shop.items.push(newItem._id);
    await shop.save();

    return res.status(201).json({
      success: true,
      message: "Item added to shop menu successfully",
      item: newItem,
    });
  } catch (error) {
    console.error("Admin Add Item Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to add item: " + error.message,
    });
  }
};

export const claimAdminRole = async (req, res) => {
  try {
    const user = await User.findById(req.user?._id || req.userId);
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }

    const existingAdminCount = await User.countDocuments({ role: "admin" });
    if (
      !isAdminOnboardingAllowed({
        email: user.email,
        existingUser: user,
        existingAdminCount,
      })
    ) {
      return res.status(403).json({
        success: false,
        message: "This email is not authorized for Vingo Admin privileges.",
      });
    }

    user.role = "admin";
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Congratulations! You are now the Vingo Platform Owner (Admin)",
      user: {
        _id: user._id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Claim Admin Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to claim admin role: " + error.message,
    });
  }
};

const computeAdminFinancialSnapshot = async () => {
  const [orders, payouts, paidGoldSubs, activeGoldMembersCount] =
    await Promise.all([
      Order.find()
        .populate("user", "fullName email mobile profilePic")
        .populate("deliveryAddress")
        .populate(
          "shopOrders.shop",
          "name image city address location commissionRate",
        )
        .populate(
          "shopOrders.assignDeliveryBoy",
          "fullName mobile vehicleNumber",
        )
        .sort({ createdAt: -1 }),
      Payout.find({ status: "processed" }).sort({ createdAt: -1 }).limit(100),
      GoldSubscription.find({ paymentStatus: "paid" })
        .select("amountPaid")
        .lean(),
      User.countDocuments({
        role: "user",
        "goldMembership.isActive": true,
        "goldMembership.expiresAt": { $gt: new Date() },
      }),
    ]);
  const totalGoldSubscriptionRevenue = paidGoldSubs.reduce(
    (sum, s) => sum + Number(s.amountPaid || 0),
    0,
  );

  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  );
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  let totalGMV = 0;
  let totalItemSales = 0;
  let totalPackingFees = 0;
  let totalPlatformRevenue = 0;
  let totalPlatformGrossIntake = 0;
  let totalCommission = 0;
  let totalCommissionGst = 0;
  let totalFoodGst = 0;
  let totalTaxPool = 0;
  let totalPgFees = 0;
  let totalPlatformFees = 0;
  let totalCustomerDeliveryFees = 0;
  let totalDeliveryFees = 0;
  let totalDeliverySubsidy = 0;
  let totalTips = 0;
  let totalAdminCouponCost = 0;
  let totalOwnerCouponCost = 0;
  let totalGoldDiscounts = 0;
  let totalGoldDeliverySaved = 0;
  let totalGoldOrdersCount = 0;
  let totalMerchantPayouts = 0;
  let totalDeliveryPayouts = 0;
  let totalCodCashCollected = 0;

  let todayGMV = 0;
  let todayPlatformRevenue = 0;
  let todayOrdersCount = 0;

  let weekGMV = 0;
  let weekPlatformRevenue = 0;
  let weekOrdersCount = 0;

  let monthGMV = 0;
  let monthPlatformRevenue = 0;
  let monthOrdersCount = 0;

  let deliveredOrdersCount = 0;
  let pendingGMV = 0;
  let pendingOrdersCount = 0;

  let onlineGMV = 0;
  let codGMV = 0;
  let onlineRevenue = 0;
  let codRevenue = 0;

  const shopRevenueMap = {};
  const deliveryPartnerStatsMap = {};
  const ledger = [];

  const dailyMap = {};
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const dateKey = d.toISOString().split("T")[0];
    const dayName = d.toLocaleDateString("en-US", { weekday: "short" });
    dailyMap[dateKey] = {
      date: dateKey,
      day: dayName,
      gmv: 0,
      platformRevenue: 0,
      merchantPayouts: 0,
      deliveryPayouts: 0,
      orders: 0,
    };
  }

  orders.forEach((order) => {
    const orderDate = new Date(order.createdAt);
    const dateKey = orderDate.toISOString().split("T")[0];
    const isDelivered =
      order.orderStatus === "delivered" ||
      order.shopOrders?.some((so) => so.status === "delivered");
    const isPending = [
      "pending",
      "placed",
      "accepted",
      "confirmed",
      "preparing",
      "processing",
      "ready",
      "picked",
      "out for delivery",
    ].includes(order.orderStatus);

    const { orderBreakdown, shopBreakdowns } = resolveOrderSettlement(order);
    const ob = orderBreakdown || {};

    let primaryShop = null;
    let primaryRider = null;

    order.shopOrders?.forEach((so, idx) => {
      if (!primaryShop && so.shop) primaryShop = so.shop;
      if (!primaryRider && so.assignDeliveryBoy)
        primaryRider = so.assignDeliveryBoy;
      const split = shopBreakdowns[idx] || {};

      if (so.shop?._id && so.status === "delivered") {
        const sId = so.shop._id.toString();
        if (!shopRevenueMap[sId]) {
          shopRevenueMap[sId] = {
            shopId: sId,
            name: so.shop.name || "Restaurant",
            image: so.shop.image || "",
            city: so.shop.city || "Jamalpur",
            commissionRate: so.shop.commissionRate ?? 20,
            gmv: 0,
            packingFees: 0,
            commission: 0,
            commissionGst: 0,
            pgFees: 0,
            ordersCount: 0,
            merchantPayout: 0,
          };
        }
        shopRevenueMap[sId].gmv += Number(split.ownerGross ?? so.subtotal ?? 0);
        shopRevenueMap[sId].packingFees += Number(split.packingFee ?? 0);
        shopRevenueMap[sId].commission += Number(split.platformCommission ?? 0);
        shopRevenueMap[sId].commissionGst += Number(split.commissionGst ?? 0);
        shopRevenueMap[sId].pgFees += Number(split.pgFee ?? 0);
        shopRevenueMap[sId].merchantPayout += Number(split.ownerNetPayout ?? 0);
        shopRevenueMap[sId].ordersCount += 1;
      }

      if (so.assignDeliveryBoy?._id && so.status === "delivered") {
        const dId = so.assignDeliveryBoy._id.toString();
        if (!deliveryPartnerStatsMap[dId]) {
          deliveryPartnerStatsMap[dId] = {
            riderId: dId,
            name: so.assignDeliveryBoy.fullName || "Delivery Partner",
            mobile: so.assignDeliveryBoy.mobile || "",
            vehicleNumber: so.assignDeliveryBoy.vehicleNumber || "",
            ordersCompleted: 0,
            totalEarnings: 0,
            codCashCollected: 0,
          };
        }
        deliveryPartnerStatsMap[dId].ordersCompleted += 1;
        deliveryPartnerStatsMap[dId].totalEarnings += Number(
          split.riderTotalPayout ?? 0,
        );
        deliveryPartnerStatsMap[dId].codCashCollected += Number(
          split.codCashCollected ?? 0,
        );
      }
    });

    const orderTotal = Number(ob.customerPaid ?? order.totalAmount ?? 0);
    const orderItemTotal = Number(ob.itemTotal ?? order.itemTotal ?? 0);
    const orderPackingFee = Number(ob.packingFee ?? order.packingFee ?? 0);
    const orderFoodGst = Number(ob.foodGst ?? order.gst ?? 0);
    const orderCommission = Number(ob.platformCommission ?? 0);
    const orderCommissionGst = Number(ob.commissionGst ?? 0);
    const orderPgFee = Number(ob.pgFee ?? 0);
    const orderPlatformFee = Number(ob.platformFee ?? order.platformFee ?? 8);
    const orderCustDeliveryFee = Number(
      ob.customerDeliveryFee ?? order.deliveryFee ?? 0,
    );
    const orderRiderDeliveryCost = Number(ob.riderDeliveryCost ?? 0);
    const orderDeliverySubsidy = Number(ob.deliverySubsidy ?? 0);
    const orderTip = Number(ob.riderTip ?? order.tipAmount ?? 0);
    const orderAdminCoupon = Number(ob.adminCouponDiscount ?? 0);
    const orderOwnerCoupon = Number(ob.ownerCouponDiscount ?? 0);
    const orderPlatformGrossIntake = Number(ob.adminGrossIntake ?? 0);
    const orderPlatformNet = Number(ob.adminNetProfit ?? 0);
    const orderMerchantNet = Number(ob.ownerNetPayout ?? 0);
    const orderRiderPayout = Number(ob.riderTotalPayout ?? 0);
    const orderTaxPool = Number(
      ob.totalTaxPool ?? orderFoodGst + orderCommissionGst,
    );
    const orderCodCashCollected = Number(ob.codCashCollected ?? 0);

    if (isDelivered) {
      deliveredOrdersCount++;
      totalGMV += orderTotal;
      totalItemSales += orderItemTotal;
      totalPackingFees += orderPackingFee;
      totalPlatformRevenue += orderPlatformNet;
      totalPlatformGrossIntake += orderPlatformGrossIntake;
      totalCommission += orderCommission;
      totalCommissionGst += orderCommissionGst;
      totalFoodGst += orderFoodGst;
      totalTaxPool += orderTaxPool;
      totalPgFees += orderPgFee;
      totalPlatformFees += orderPlatformFee;
      totalCustomerDeliveryFees += orderCustDeliveryFee;
      totalDeliveryFees += orderRiderDeliveryCost;
      totalDeliverySubsidy += orderDeliverySubsidy;
      totalTips += orderTip;
      totalAdminCouponCost += orderAdminCoupon;
      totalOwnerCouponCost += orderOwnerCoupon;
      totalGoldDiscounts += Number(ob.goldDiscount ?? order.goldDiscount ?? 0);
      totalGoldDeliverySaved += Number(
        ob.goldDeliverySaved ?? order.goldDeliverySaved ?? 0,
      );
      if (order.isGoldOrder) totalGoldOrdersCount += 1;
      totalMerchantPayouts += orderMerchantNet;
      totalDeliveryPayouts += orderRiderPayout;
      totalCodCashCollected += orderCodCashCollected;

      const isOnline = order.paymentMethod?.toLowerCase() === "online";
      if (isOnline) {
        onlineGMV += orderTotal;
        onlineRevenue += orderPlatformNet;
      } else {
        codGMV += orderTotal;
        codRevenue += orderPlatformNet;
      }

      if (orderDate >= startOfToday) {
        todayGMV += orderTotal;
        todayPlatformRevenue += orderPlatformNet;
        todayOrdersCount++;
      }

      if (orderDate >= sevenDaysAgo) {
        weekGMV += orderTotal;
        weekPlatformRevenue += orderPlatformNet;
        weekOrdersCount++;
      }

      if (orderDate >= thirtyDaysAgo) {
        monthGMV += orderTotal;
        monthPlatformRevenue += orderPlatformNet;
        monthOrdersCount++;
      }

      if (dailyMap[dateKey]) {
        dailyMap[dateKey].gmv += orderTotal;
        dailyMap[dateKey].platformRevenue += orderPlatformNet;
        dailyMap[dateKey].merchantPayouts += orderMerchantNet;
        dailyMap[dateKey].deliveryPayouts += orderRiderPayout;
        dailyMap[dateKey].orders += 1;
      }

      ledger.push({
        orderId: order._id,
        date: order.createdAt,
        customer: {
          name: order.user?.fullName || "Guest Customer",
          email: order.user?.email || "",
          mobile: order.user?.mobile || "",
        },
        shop: {
          name: primaryShop?.name || "Vingo Restaurant",
          city: primaryShop?.city || "",
        },
        deliveryBoy: primaryRider
          ? {
              name: primaryRider.fullName,
              mobile: primaryRider.mobile,
            }
          : null,
        totalAmount: orderTotal,
        itemTotal: orderItemTotal,
        packingFee: orderPackingFee,
        foodGst: orderFoodGst,
        commissionRate: ob.commissionRate ?? 20,
        merchantCommission: orderCommission,
        commissionGst: orderCommissionGst,
        pgFee: orderPgFee,
        platformFee: orderPlatformFee,
        customerDeliveryFee: orderCustDeliveryFee,
        riderDeliveryCost: orderRiderDeliveryCost,
        deliverySubsidy: orderDeliverySubsidy,
        adminCouponDiscount: orderAdminCoupon,
        ownerCouponDiscount: orderOwnerCoupon,
        totalTaxPool: orderTaxPool,
        platformGrossIntake: orderPlatformGrossIntake,
        platformNetEarning: orderPlatformNet,
        merchantPayout: orderMerchantNet,
        deliveryFee: orderRiderDeliveryCost,
        tipAmount: orderTip,
        riderTotalPayout: orderRiderPayout,
        paymentMethod: order.paymentMethod || "cod",
        paymentStatus: order.paymentStatus || "paid",
        orderStatus: order.orderStatus,
      });
    } else if (isPending) {
      pendingGMV += orderTotal;
      pendingOrdersCount++;
    }
  });

  const merchantSettled = payouts
    .filter(
      (p) => p.type === "merchant_settlement" || p.type === "merchant_batch",
    )
    .reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const riderWithdrawn = payouts
    .filter((p) => p.type === "rider_cashout" || p.type === "delivery_fleet")
    .reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const codCashDeposited = payouts
    .filter((p) => p.type === "cod_deposit")
    .reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const platformWithdrawn = payouts
    .filter((p) => p.type === "platform_reserve")
    .reduce((s, p) => s + (Number(p.amount) || 0), 0);

  const averageOrderValue =
    deliveredOrdersCount > 0 ? Math.round(totalGMV / deliveredOrdersCount) : 0;
  const takeRate =
    totalGMV > 0
      ? Number(((totalPlatformRevenue / totalGMV) * 100).toFixed(1))
      : 0;

  return {
    summary: {
      totalGMV,
      totalItemSales,
      totalPackingFees,
      totalPlatformRevenue: totalPlatformRevenue + totalGoldSubscriptionRevenue,
      totalOrderPlatformRevenue: totalPlatformRevenue,
      totalGoldSubscriptionRevenue,
      activeGoldMembersCount,
      totalGoldOrdersCount,
      totalGoldDiscounts,
      totalGoldDeliverySaved,
      totalPlatformGrossIntake,
      totalCommission,
      totalCommissionGst,
      totalFoodGst,
      totalTaxPool,
      totalPgFees,
      totalPlatformFees,
      totalCustomerDeliveryFees,
      totalDeliveryFees,
      totalDeliverySubsidy,
      totalTips,
      totalAdminCouponCost,
      totalOwnerCouponCost,
      totalMerchantPayouts,
      totalDeliveryPayouts,
      totalCodCashCollected,
      totalCodCashDeposited: codCashDeposited,
      totalCodCashOutstanding: Math.max(
        0,
        totalCodCashCollected - codCashDeposited,
      ),
      merchantSettled,
      merchantPending: Math.max(0, totalMerchantPayouts - merchantSettled),
      riderWithdrawn,
      platformWithdrawn,
      availablePlatformProfit: Math.max(
        0,
        totalPlatformRevenue + totalGoldSubscriptionRevenue - platformWithdrawn,
      ),
      deliveredOrdersCount,
      pendingGMV,
      pendingOrdersCount,
      averageOrderValue,
      takeRate,
      today: {
        gmv: todayGMV,
        platformRevenue: todayPlatformRevenue,
        orders: todayOrdersCount,
      },
      week: {
        gmv: weekGMV,
        platformRevenue: weekPlatformRevenue,
        orders: weekOrdersCount,
      },
      month: {
        gmv: monthGMV,
        platformRevenue: monthPlatformRevenue,
        orders: monthOrdersCount,
      },
      paymentSplit: {
        onlineGMV,
        codGMV,
        onlineRevenue,
        codRevenue,
        onlinePercent:
          totalGMV > 0 ? Math.round((onlineGMV / totalGMV) * 100) : 50,
        codPercent: totalGMV > 0 ? Math.round((codGMV / totalGMV) * 100) : 50,
      },
    },
    last7Days: Object.values(dailyMap),
    topShops: Object.values(shopRevenueMap)
      .sort((a, b) => b.gmv - a.gmv)
      .slice(0, 10),
    topDeliveryPartners: Object.values(deliveryPartnerStatsMap)
      .sort((a, b) => b.ordersCompleted - a.ordersCompleted)
      .slice(0, 10),
    recentLedger: ledger.slice(0, 50),
    payoutHistory: payouts.slice(0, 25),
  };
};

export const getAdminEarnings = async (req, res) => {
  try {
    const snapshot = await computeAdminFinancialSnapshot();
    return res.status(200).json({
      success: true,
      ...snapshot,
    });
  } catch (error) {
    console.error("Admin Earnings Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load platform earnings: " + error.message,
    });
  }
};

export const processPlatformPayout = async (req, res) => {
  try {
    const { amount, type, note, accountDetails } = req.body;
    const reqAmount = Math.round(Number(amount));
    if (!Number.isFinite(reqAmount) || reqAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid disbursement amount.",
      });
    }
    if (!String(accountDetails || "").trim()) {
      return res.status(400).json({
        success: false,
        message: "Please provide target Bank Account or UPI VPA.",
      });
    }

    return await withResourceLock("admin-treasury-payout", async () => {
      const snapshot = await computeAdminFinancialSnapshot();
      const payoutType = [
        "platform_reserve",
        "merchant_batch",
        "delivery_fleet",
      ].includes(type)
        ? type
        : "platform_reserve";

      if (
        payoutType === "platform_reserve" &&
        reqAmount > snapshot.summary.availablePlatformProfit
      ) {
        return res.status(400).json({
          success: false,
          message: `Insufficient available platform profit. Available: ₹${snapshot.summary.availablePlatformProfit}`,
        });
      }

      const referenceId = "VINGO_PAY_" + Date.now();
      const payout = await Payout.create({
        recipientRole:
          payoutType === "merchant_batch"
            ? "owner"
            : payoutType === "delivery_fleet"
              ? "deliveryBoy"
              : "admin",
        recipientUser: req.user._id,
        type: payoutType,
        amount: reqAmount,
        accountDetails: String(accountDetails).trim(),
        note: String(
          note || `Admin Treasury Disbursement (${payoutType})`,
        ).trim(),
        status: "processed",
        referenceId,
        createdBy: req.user._id,
        processedAt: new Date(),
      });

      return res.status(201).json({
        success: true,
        message: `Payout settlement of ₹${reqAmount.toLocaleString("en-IN")} (${payoutType}) processed to ${accountDetails}!`,
        referenceId,
        processedAt: payout.processedAt,
        payout,
      });
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Payout failed: " + error.message,
    });
  }
};

export const getPlatformSettings = async (req, res) => {
  try {
    const platformSettings = await getGlobalPlatformSettings(PlatformSettings);
    return res.status(200).json({
      success: true,
      platformSettings,
    });
  } catch (error) {
    console.error("Get Platform Settings Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch platform settings: " + error.message,
    });
  }
};

export const updatePlatformSettings = async (req, res) => {
  try {
    const { isCodEnabled, goldConfig } = req.body;
    if (isCodEnabled !== undefined && typeof isCodEnabled !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "isCodEnabled must be a boolean.",
      });
    }

    const currentSettings = await getGlobalPlatformSettings(PlatformSettings);
    const nextIsCod =
      typeof isCodEnabled === "boolean"
        ? isCodEnabled
        : currentSettings.isCodEnabled;
    const nextGoldConfig = goldConfig
      ? normalizeGoldConfig({ ...currentSettings.goldConfig, ...goldConfig })
      : currentSettings.goldConfig;

    const updated = await PlatformSettings.findOneAndUpdate(
      { key: "global" },
      {
        $set: {
          isCodEnabled: nextIsCod,
          goldConfig: nextGoldConfig,
          updatedBy: req.user._id,
        },
      },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
    );

    const updatedSection =
      goldConfig && isCodEnabled !== undefined
        ? "all"
        : goldConfig
          ? "goldConfig"
          : "isCodEnabled";

    const platformSettings = {
      isCodEnabled: updated.isCodEnabled !== false,
      goldConfig: normalizeGoldConfig(updated.goldConfig),
      updatedAt: updated.updatedAt,
      updatedSection,
      goldConfigUpdated: Boolean(goldConfig),
      codUpdated: isCodEnabled !== undefined,
    };

    const io = req.app.get("io");
    if (io) {
      io.emit("platform-settings-updated", platformSettings);
      if (goldConfig) {
        io.to("admin").emit("gold-admin-updated", {
          action: "config_updated",
          goldConfig: platformSettings.goldConfig,
        });
      }
    }

    return res.status(200).json({
      success: true,
      message: goldConfig
        ? "Vingo Gold membership configuration updated!"
        : `Platform-wide Cash on Delivery (COD) turned ${platformSettings.isCodEnabled ? "ON" : "OFF"}!`,
      platformSettings,
    });
  } catch (error) {
    console.error("Update Platform Settings Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update platform settings: " + error.message,
    });
  }
};

const emitAdminAndCustomerGoldUpdate = (
  io,
  user,
  { action, reason, toastMessage } = {},
) => {
  if (!io || !user) return;
  const now = new Date();
  const uid = user._id.toString();
  const membership = sanitizeUserGold(user, now);
  const customerPayload = {
    userId: uid,
    goldMembership: user.goldMembership,
    membership,
    action,
    reason,
    ...(toastMessage ? { toastMessage } : {}),
  };
  io.to(uid).emit("gold-membership-updated", customerPayload);
  io.to(`user_${uid}`).emit("gold-membership-updated", customerPayload);
  io.to("admin").emit("gold-admin-updated", {
    userId: uid,
    action,
    reason,
    member: {
      _id: uid,
      fullName: user.fullName,
      email: user.email,
      mobile: user.mobile,
      profilePic: user.profilePic,
      goldMembership: user.goldMembership,
      membership,
    },
  });
};

export const getAdminGoldOverview = async (req, res) => {
  try {
    const now = new Date();
    const [platformSettings, subscriptions, goldUsers, goldOrders] =
      await Promise.all([
        getGlobalPlatformSettings(PlatformSettings),
        GoldSubscription.find()
          .populate("user", "fullName email mobile profilePic goldMembership")
          .sort({ createdAt: -1 })
          .limit(100)
          .lean(),
        User.find({
          role: "user",
          "goldMembership.status": { $in: ["active", "expired", "cancelled"] },
        })
          .select("fullName email mobile profilePic goldMembership createdAt")
          .sort({ "goldMembership.expiresAt": -1 })
          .limit(100)
          .lean(),
        Order.find({ isGoldOrder: true, orderStatus: { $ne: "cancelled" } })
          .select(
            "goldDeliverySaved goldDiscount totalAmount orderStatus createdAt",
          )
          .lean(),
      ]);

    const paidSubs = subscriptions.filter((s) => s.paymentStatus === "paid");
    const totalSubscriptionRevenue = paidSubs.reduce(
      (sum, s) => sum + Number(s.amountPaid || 0),
      0,
    );
    const activeMembers = goldUsers.filter(
      (u) =>
        u.goldMembership?.isActive &&
        u.goldMembership?.expiresAt &&
        new Date(u.goldMembership.expiresAt) > now,
    );
    const totalGoldDeliveryWaived = goldOrders.reduce(
      (sum, o) => sum + Number(o.goldDeliverySaved || 0),
      0,
    );
    const totalGoldExtraDiscounts = goldOrders.reduce(
      (sum, o) => sum + Number(o.goldDiscount || 0),
      0,
    );

    return res.status(200).json({
      success: true,
      goldConfig: normalizeGoldConfig(platformSettings?.goldConfig),
      stats: {
        activeMembersCount: activeMembers.length,
        totalSubscribersCount: goldUsers.length,
        paidSubscriptionsCount: paidSubs.length,
        totalSubscriptionRevenue,
        goldOrdersCount: goldOrders.length,
        totalGoldDeliveryWaived,
        totalGoldExtraDiscounts,
      },
      members: goldUsers.map((u) => ({
        ...u,
        membership: sanitizeUserGold(u, now),
      })),
      subscriptions,
    });
  } catch (error) {
    console.error("Get Admin Gold Overview Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load Gold membership analytics: " + error.message,
    });
  }
};

export const grantOrExtendGoldMember = async (req, res) => {
  try {
    const { userId, email, planId, durationDays, planName, autoRenew } =
      req.body || {};

    let user = null;
    if (userId) {
      if (!isValidObjectId(userId)) {
        return res.status(400).json({ success: false, message: "Invalid user ID" });
      }
      user = await User.findById(userId).select("-password");
    } else if (email && String(email).trim()) {
      user = await User.findOne({
        email: String(email).trim().toLowerCase(),
      }).select("-password");
    }

    if (!user) {
      return res.status(404).json({
        success: false,
        message:
          "Customer account not found. Check the email or user selection.",
      });
    }

    const platformSettings = await getGlobalPlatformSettings(PlatformSettings);
    const goldConfig = normalizeGoldConfig(platformSettings?.goldConfig);
    const selectedPlan = planId
      ? goldConfig.plans.find((p) => p.id === String(planId).trim())
      : null;

    const days = Math.max(
      1,
      Math.round(
        Number(durationDays ?? selectedPlan?.durationDays ?? 30) || 30,
      ),
    );
    const resolvedPlanId =
      selectedPlan?.id || String(planId || "admin_grant").trim();
    const resolvedPlanName = String(
      planName || selectedPlan?.name || `${days} Days Gold (Admin)`,
    ).trim();

    const now = new Date();
    const currentlyActive = isUserGoldActive(user, now);
    const baseStart = currentlyActive
      ? new Date(user.goldMembership.expiresAt)
      : now;
    const nextExpiresAt = new Date(
      baseStart.getTime() + days * 24 * 60 * 60 * 1000,
    );
    const startedAt =
      currentlyActive && user.goldMembership?.startedAt
        ? user.goldMembership.startedAt
        : now;

    user.goldMembership = {
      isActive: true,
      planId: resolvedPlanId,
      planName: resolvedPlanName,
      status: "active",
      startedAt,
      expiresAt: nextExpiresAt,
      autoRenew:
        typeof autoRenew === "boolean"
          ? autoRenew
          : Boolean(user.goldMembership?.autoRenew),
      totalSaved: Number(user.goldMembership?.totalSaved || 0),
      goldOrdersCount: Number(user.goldMembership?.goldOrdersCount || 0),
    };
    await user.save();

    const membership = sanitizeUserGold(user, now);
    const action = currentlyActive ? "admin_extended" : "admin_granted";
    const toastMessage = currentlyActive
      ? `👑 Your Vingo Gold membership was extended by ${days} days by Admin!`
      : `👑 Vingo Gold (${resolvedPlanName}) has been activated on your account!`;

    emitAdminAndCustomerGoldUpdate(req.app.get("io"), user, {
      action,
      reason: "admin_update",
      toastMessage,
    });

    return res.status(200).json({
      success: true,
      message: currentlyActive
        ? `Extended Gold membership for ${user.fullName} by ${days} days!`
        : `Granted ${resolvedPlanName} to ${user.fullName}!`,
      member: {
        ...sanitizeUser(user, { includeKyc: false }),
        membership,
      },
      membership,
    });
  } catch (error) {
    console.error("Grant/Extend Gold Member Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update Gold member: " + error.message,
    });
  }
};

export const updateGoldMemberStatus = async (req, res) => {
  try {
    const { userId } = req.params;
    if (!isValidObjectId(userId)) {
      return res.status(400).json({ success: false, message: "Invalid user ID" });
    }
    const { action, durationDays, autoRenew } = req.body || {};

    const user = await User.findById(userId).select("-password");
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "Member not found" });
    }

    const now = new Date();
    const gm = user.goldMembership || {};
    let eventAction = "admin_updated";
    let toastMessage = null;
    let responseMessage = "Gold membership updated";

    if (action === "cancel" || action === "revoke") {
      user.goldMembership = {
        ...gm,
        isActive: false,
        status: "cancelled",
        autoRenew: false,
      };
      eventAction = "admin_cancelled";
      toastMessage =
        "⚠️ Your Vingo Gold membership was paused/cancelled by Admin.";
      responseMessage = `Cancelled Gold membership for ${user.fullName}.`;
    } else if (action === "extend") {
      const days = Math.max(1, Math.round(Number(durationDays) || 30));
      const currentlyActive = isUserGoldActive(user, now);
      const baseStart = currentlyActive ? new Date(gm.expiresAt) : now;
      const nextExpiresAt = new Date(
        baseStart.getTime() + days * 24 * 60 * 60 * 1000,
      );
      user.goldMembership = {
        ...gm,
        isActive: true,
        planId: gm.planId || "admin_extend",
        planName: gm.planName || `${days} Days Gold`,
        status: "active",
        startedAt: currentlyActive && gm.startedAt ? gm.startedAt : now,
        expiresAt: nextExpiresAt,
      };
      eventAction = "admin_extended";
      toastMessage = `👑 Your Vingo Gold membership was extended by ${days} days!`;
      responseMessage = `Extended ${user.fullName}'s Gold membership by ${days} days.`;
    } else if (action === "reactivate") {
      const days = Math.max(1, Math.round(Number(durationDays) || 30));
      const hasValidFutureExpiry = gm.expiresAt && new Date(gm.expiresAt) > now;
      const nextExpiresAt = hasValidFutureExpiry
        ? new Date(gm.expiresAt)
        : new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
      user.goldMembership = {
        ...gm,
        isActive: true,
        planId: gm.planId || "admin_reactivate",
        planName: gm.planName || `${days} Days Gold`,
        status: "active",
        startedAt: gm.startedAt || now,
        expiresAt: nextExpiresAt,
      };
      eventAction = "admin_reactivated";
      toastMessage = "👑 Your Vingo Gold membership has been reactivated!";
      responseMessage = `Reactivated Gold membership for ${user.fullName}.`;
    } else if (action === "toggle_auto_renew") {
      const nextAuto =
        typeof autoRenew === "boolean" ? autoRenew : !gm.autoRenew;
      user.goldMembership = {
        ...gm,
        autoRenew: nextAuto,
      };
      eventAction = "admin_auto_renew_updated";
      responseMessage = `Auto-renew set to ${nextAuto ? "ON" : "OFF"} for ${user.fullName}.`;
    } else {
      return res.status(400).json({
        success: false,
        message:
          "Invalid action. Use extend, cancel, reactivate, or toggle_auto_renew.",
      });
    }

    await user.save();

    const membership = sanitizeUserGold(user, now);
    emitAdminAndCustomerGoldUpdate(req.app.get("io"), user, {
      action: eventAction,
      reason: "admin_update",
      toastMessage,
    });

    return res.status(200).json({
      success: true,
      message: responseMessage,
      member: {
        ...sanitizeUser(user, { includeKyc: false }),
        membership,
      },
      membership,
    });
  } catch (error) {
    console.error("Update Gold Member Status Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update Gold member status: " + error.message,
    });
  }
};
