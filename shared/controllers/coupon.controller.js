import Coupon from "../models/coupon.model.js";
import Shop from "../models/shop.model.js";
import {
  buildActiveCouponQuery,
  computeCouponDiscountAmount,
  deleteExpiredCoupons,
  parseCouponExpiryDate,
  parseShopIdsParam,
  parseShopSubtotalsParam,
} from "../utils/couponUtils.js";
import { isValidObjectId } from "../utils/cryptoUtils.js";
import { isProduction } from "../config/env.js";

export const createCoupon = async (req, res) => {
  try {
    const {
      code,
      title,
      description,
      terms,
      discountType,
      discountValue,
      maxDiscount,
      minOrderValue,
      scope,
      shopId,
      startDate,
      expiryDate,
      usageLimit,
      perUserLimit,
    } = req.body || {};

    const user = req.user;
    if (!user || (user.role !== "admin" && user.role !== "owner")) {
      return res.status(403).json({
        success: false,
        message: "Access denied. Only Admins and Restaurant Owners can create coupons.",
      });
    }

    if (!code || !title || !discountValue || !expiryDate) {
      return res.status(400).json({
        success: false,
        message:"Coupon code, title, discount value, and expiry date are required.",
      });
    }

    const cleanCode = String(code).trim().toUpperCase();
    if (!/^[A-Z0-9_-]{3,20}$/.test(cleanCode)) {
      return res.status(400).json({
        success: false,
        message: "Coupon code must be 3-20 characters long and contain only letters, numbers, hyphens, and underscores.",
      });
    }

    await deleteExpiredCoupons(Coupon);

    const existingCoupon = await Coupon.findOne({ code: cleanCode }).select(
      "_id",
    );
    if (existingCoupon) {
      return res.status(400).json({
        success: false,
        message: `Coupon code '${cleanCode}' already exists. Please choose a different code.`,
      });
    }

    const numDiscount = Number(discountValue);
    if (!Number.isFinite(numDiscount) || numDiscount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Discount value must be greater than 0.",
      });
    }

    const normalizedType = discountType === "flat" ? "flat" : "percentage";
    if (normalizedType === "percentage" && numDiscount > 100) {
      return res.status(400).json({
        success: false,
        message: "Percentage discount cannot exceed 100%.",
      });
    }

    let couponScope = scope === "shop" ? "shop" : "global";
    let targetShop = null;

    if (user.role === "owner") {
      couponScope = "shop";
      if (!shopId || !isValidObjectId(shopId)) {
        return res.status(400).json({
          success: false,
          message: "Valid Restaurant ID is required for shop-specific coupons.",
        });
      }
      const ownedShop = await Shop.findOne({
        _id: shopId,
        owner: user._id,
      }).select("_id");
      if (!ownedShop) {
        return res.status(403).json({
          success: false,
          message: "You are not authorized to create coupons for this restaurant.",
        });
      }
      targetShop = ownedShop._id;
    } else if (user.role === "admin" && couponScope === "shop") {
      if (!shopId || !isValidObjectId(shopId)) {
        return res.status(400).json({
          success: false,
          message: "Valid Restaurant ID is required for shop-specific coupons.",
        });
      }
      const shopExists = await Shop.findById(shopId).select("_id");
      if (!shopExists) {
        return res.status(404).json({
          success: false,
          message: "Specified restaurant does not exist.",
        });
      }
      targetShop = shopExists._id;
    }

    const expDate = parseCouponExpiryDate(expiryDate);
    if (!expDate || expDate <= new Date()) {
      return res.status(400).json({
        success: false,
        message: "Expiry date must be a valid future date.",
      });
    }

    const stDate = startDate ? new Date(startDate) : new Date();
    if (Number.isNaN(stDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Invalid coupon start date.",
      });
    }

    const newCoupon = await Coupon.create({
      code: cleanCode,
      title: String(title).trim(),
      description: String(description || "").trim(),
      terms: String(terms || "").trim(),
      discountType: normalizedType,
      discountValue: numDiscount,
      maxDiscount: Math.max(0, Number(maxDiscount) || 0),
      minOrderValue: Math.max(0, Number(minOrderValue) || 0),
      scope: couponScope,
      shop: targetShop,
      createdBy: user._id,
      creatorRole: user.role === "admin" ? "admin" : "owner",
      startDate: stDate,
      expiryDate: expDate,
      usageLimit: Math.max(0, Number(usageLimit) || 0),
      perUserLimit: Math.max(0, Number(perUserLimit ?? 1) || 0),
      isActive: true,
    });

    const populatedCoupon = await Coupon.findById(newCoupon._id)
      .populate("shop", "name city address image")
      .populate("createdBy", "fullName role");

    req.app.get("io")?.emit("coupons-updated", {
      action: "created",
      scope: couponScope,
      shopId: targetShop ? targetShop.toString() : null,
    });

    return res.status(201).json({
      success: true,
      message: `Coupon '${cleanCode}' created successfully!`,
      coupon: populatedCoupon,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: isProduction()
        ? "Failed to create coupon"
        : error.message || "Failed to create coupon",
    });
  }
};

export const getAvailableCoupons = async (req, res) => {
  try {
    const { shopId, shopIds, cartTotal, shopSubtotals, includeShopOffers } =
      req.query;
    const now = new Date();
    await deleteExpiredCoupons(Coupon, now);
    const query = buildActiveCouponQuery({
      now,
      shopId,
      shopIds,
      includeShopOffers,
    });

    const coupons = await Coupon.find(query)
      .populate("shop", "name city address image")
      .sort({ createdAt: -1 });

    const total = Number(cartTotal) || 0;
    const parsedSubtotals = parseShopSubtotalsParam(shopSubtotals);
    const userId = req.userId || req.user?._id;

    const formattedCoupons = coupons.map((c) => {
      let isEligible = true;
      let reason = "";

      if (c.usageLimit > 0 && c.usedCount >= c.usageLimit) {
        isEligible = false;
        reason = "Usage limit reached for this coupon";
      }

      let userUsages = 0;
      if (userId && c.usedBy && c.usedBy.length > 0) {
        userUsages = c.usedBy.filter(
          (u) => u.user && u.user.toString() === userId.toString(),
        ).length;
        if (c.perUserLimit > 0 && userUsages >= c.perUserLimit) {
          isEligible = false;
          reason = "You have already used this coupon";
        }
      }

      const couponShopId = (c.shop?._id || c.shop)?.toString();
      const effectiveTotal =
        c.scope === "shop" &&
        couponShopId &&
        parsedSubtotals[couponShopId] != null
          ? Number(parsedSubtotals[couponShopId]) || 0
          : total;

      if (
        effectiveTotal > 0 &&
        c.minOrderValue > 0 &&
        effectiveTotal < c.minOrderValue
      ) {
        isEligible = false;
        const diff = c.minOrderValue - effectiveTotal;
        reason = `Add ₹${diff} more to unlock`;
      }

      const potentialDiscount = computeCouponDiscountAmount(c, effectiveTotal);

      return {
        _id: c._id,
        code: c.code,
        title: c.title,
        description: c.description,
        terms: c.terms || "",
        discountType: c.discountType,
        discountValue: c.discountValue,
        maxDiscount: c.maxDiscount,
        minOrderValue: c.minOrderValue,
        scope: c.scope,
        shop: c.shop,
        expiryDate: c.expiryDate,
        isEligible,
        reason,
        potentialDiscount,
        userUsages,
      };
    });

    return res.status(200).json({
      success: true,
      coupons: formattedCoupons,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: isProduction()
        ? "Failed to fetch available coupons"
        : error.message || "Failed to fetch available coupons",
    });
  }
};

export const applyCoupon = async (req, res) => {
  try {
    const { code, cartTotal, shopId, shopIds, shopSubtotals } = req.body || {};
    if (!code) {
      return res.status(400).json({
        success: false,
        message: "Please enter a coupon code",
      });
    }

    const cleanCode = String(code).trim().toUpperCase();
    const coupon = await Coupon.findOne({ code: cleanCode }).populate(
      "shop",
      "name",
    );

    if (!coupon) {
      return res.status(404).json({
        success: false,
        message: `Coupon code '${cleanCode}' is invalid`,
      });
    }

    if (!coupon.isActive) {
      return res.status(400).json({
        success: false,
        message: "This coupon is currently inactive",
      });
    }

    const now = new Date();
    if (coupon.expiryDate <= now) {
      await Coupon.deleteOne({ _id: coupon._id });
      return res.status(400).json({
        success: false,
        message: "This coupon has expired",
      });
    }

    if (coupon.startDate && coupon.startDate > now) {
      return res.status(400).json({
        success: false,
        message: "This coupon is not yet active",
      });
    }

    const validShopIds = parseShopIdsParam(shopId, shopIds);
    const parsedSubtotals = parseShopSubtotalsParam(shopSubtotals);
    const couponShopId =
      coupon.shop?._id?.toString() || coupon.shop?.toString();

    if (coupon.scope === "shop") {
      if (!couponShopId || !validShopIds.includes(couponShopId)) {
        const shopName = coupon.shop?.name || "this specific restaurant";
        return res.status(400).json({
          success: false,
          message: `This coupon is only valid for orders from ${shopName}`,
        });
      }
    }

    if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) {
      return res.status(400).json({
        success: false,
        message: "This coupon has reached its maximum total usage limit",
      });
    }

    const userId = req.userId || req.user?._id;
    if (userId && coupon.usedBy && coupon.usedBy.length > 0) {
      const timesUsed = coupon.usedBy.filter(
        (u) => u.user && u.user.toString() === userId.toString(),
      ).length;
      if (coupon.perUserLimit > 0 && timesUsed >= coupon.perUserLimit) {
        return res.status(400).json({
          success: false,
          message: "You have already reached the maximum usage limit for this coupon",
        });
      }
    }

    const orderAmount =
      coupon.scope === "shop" &&
      couponShopId &&
      parsedSubtotals[couponShopId] != null
        ? Number(parsedSubtotals[couponShopId]) || 0
        : Number(cartTotal) || 0;
    if (orderAmount < coupon.minOrderValue) {
      return res.status(400).json({
        success: false,
        message: `Minimum order amount of ₹${coupon.minOrderValue} is required to apply ${coupon.code}`,
      });
    }

    const discount = computeCouponDiscountAmount(coupon, orderAmount);

    return res.status(200).json({
      success: true,
      message: `🎉 Coupon '${coupon.code}' applied! You save ₹${discount}`,
      coupon: {
        _id: coupon._id,
        code: coupon.code,
        title: coupon.title,
        description: coupon.description,
        terms: coupon.terms || "",
        discount,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        maxDiscount: coupon.maxDiscount,
        minOrderValue: coupon.minOrderValue,
        scope: coupon.scope,
        shop: coupon.shop || null,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: isProduction()
        ? "Failed to apply coupon"
        : error.message || "Failed to apply coupon",
    });
  }
};

export const getAllAdminCoupons = async (req, res) => {
  try {
    const user = req.user;
    if (!user || user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Access denied. Admin rights required.",
      });
    }

    await deleteExpiredCoupons(Coupon);

    const coupons = await Coupon.find()
      .populate("shop", "name city address image")
      .populate("createdBy", "fullName role email")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      coupons,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: isProduction()
        ? "Failed to fetch admin coupons"
        : error.message || "Failed to fetch admin coupons",
    });
  }
};

export const getOwnerCoupons = async (req, res) => {
  try {
    const user = req.user;
    if (!user || (user.role !== "owner" && user.role !== "admin")) {
      return res.status(403).json({
        success: false,
        message: "Access denied. Restaurant Owner rights required.",
      });
    }

    await deleteExpiredCoupons(Coupon);

    const ownedShops = await Shop.find({ owner: user._id }).select(
      "_id name city address",
    );
    const shopIds = ownedShops.map((s) => s._id);

    const query =
      user.role === "admin"
        ? {}
        : {
            $or: [{ shop: { $in: shopIds } }, { createdBy: user._id }],
          };

    const coupons = await Coupon.find(query)
      .populate("shop", "name city address image")
      .populate("createdBy", "fullName role")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      coupons,
      ownedShops,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: isProduction()
        ? "Failed to fetch owner coupons"
        : error.message || "Failed to fetch owner coupons",
    });
  }
};

export const toggleCouponStatus = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid coupon ID",
      });
    }

    const user = req.user;
    const coupon = await Coupon.findById(id).populate("shop");
    if (!coupon) {
      return res.status(404).json({
        success: false,
        message: "Coupon not found",
      });
    }

    if (user.role !== "admin") {
      if (user.role !== "owner") {
        return res.status(403).json({
          success: false,
          message: "Unauthorized",
        });
      }
      const isShopOwner =
        coupon.shop && coupon.shop.owner?.toString() === user._id.toString();
      const isCreator = coupon.createdBy?.toString() === user._id.toString();
      if (!isShopOwner && !isCreator) {
        return res.status(403).json({
          success: false,
          message: "You can only manage coupons for your own restaurants.",
        });
      }
    }

    coupon.isActive = !coupon.isActive;
    await coupon.save();

    req.app.get("io")?.emit("coupons-updated", {
      action: "toggled",
      couponId: coupon._id.toString(),
      scope: coupon.scope,
      shopId: (coupon.shop?._id || coupon.shop)?.toString() || null,
    });

    return res.status(200).json({
      success: true,
      message: `Coupon '${coupon.code}' is now ${coupon.isActive ? "Active" : "Paused"}`,
      coupon,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: isProduction()
        ? "Failed to toggle coupon status"
        : error.message || "Failed to toggle coupon status",
    });
  }
};

export const deleteCoupon = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid coupon ID",
      });
    }

    const user = req.user;
    const coupon = await Coupon.findById(id).populate("shop");
    if (!coupon) {
      return res.status(404).json({
        success: false,
        message: "Coupon not found",
      });
    }

    if (user.role !== "admin") {
      if (user.role !== "owner") {
        return res.status(403).json({
          success: false,
          message: "Unauthorized",
        });
      }
      const isShopOwner =
        coupon.shop && coupon.shop.owner?.toString() === user._id.toString();
      const isCreator = coupon.createdBy?.toString() === user._id.toString();
      if (!isShopOwner && !isCreator) {
        return res.status(403).json({
          success: false,
          message: "You can only delete coupons for your own restaurants.",
        });
      }
    }

    await Coupon.findByIdAndDelete(id);

    req.app.get("io")?.emit("coupons-updated", {
      action: "deleted",
      couponId: id.toString(),
      scope: coupon.scope,
      shopId: (coupon.shop?._id || coupon.shop)?.toString() || null,
    });

    return res.status(200).json({
      success: true,
      message: `Coupon '${coupon.code}' was permanently deleted`,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: isProduction()
        ? "Failed to delete coupon"
        : error.message || "Failed to delete coupon",
    });
  }
};
