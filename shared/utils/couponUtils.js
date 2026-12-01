import mongoose from "mongoose";

export const parseCouponExpiryDate = (rawExpiry) => {
  if (!rawExpiry) return null;
  const str = String(rawExpiry).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const [y, m, d] = str.split("-").map(Number);
    return new Date(y, m - 1, d, 23, 59, 59, 999);
  }
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

export const parseShopIdsParam = (shopId, shopIds) => {
  const list = [];
  if (shopId) list.push(String(shopId).trim());
  if (Array.isArray(shopIds)) {
    shopIds.forEach((id) => list.push(String(id).trim()));
  } else if (typeof shopIds === "string" && shopIds.trim()) {
    shopIds
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((id) => list.push(id));
  }
  return [...new Set(list.filter((id) => mongoose.Types.ObjectId.isValid(id)))];
};

export const parseShopSubtotalsParam = (rawSubtotals) => {
  if (!rawSubtotals) return {};
  if (typeof rawSubtotals === "object" && !Array.isArray(rawSubtotals)) {
    return rawSubtotals;
  }
  if (typeof rawSubtotals === "string" && rawSubtotals.trim()) {
    try {
      const parsed = JSON.parse(rawSubtotals);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }
  return {};
};

export const computeCouponDiscountAmount = (coupon, orderAmount) => {
  const total = Number(orderAmount) || 0;
  if (!coupon || total <= 0 || total < (Number(coupon.minOrderValue) || 0)) {
    return 0;
  }
  let discount = 0;
  if (coupon.discountType === "percentage") {
    discount = (total * Number(coupon.discountValue || 0)) / 100;
    if (Number(coupon.maxDiscount) > 0) {
      discount = Math.min(discount, Number(coupon.maxDiscount));
    }
  } else {
    discount = Math.min(Number(coupon.discountValue || 0), total);
  }
  return Math.round(Math.max(0, discount));
};

export const deleteExpiredCoupons = async (CouponModel, now = new Date()) => {
  if (!CouponModel || typeof CouponModel.deleteMany !== "function") {
    return { deletedCount: 0 };
  }
  return CouponModel.deleteMany({ expiryDate: { $lte: now } });
};

export const buildActiveCouponQuery = ({
  now = new Date(),
  shopId,
  shopIds,
  includeShopOffers,
} = {}) => {
  const validShopIds = parseShopIdsParam(shopId, shopIds);
  const andConditions = [
    {
      $or: [
        { startDate: { $lte: now } },
        { startDate: null },
        { startDate: { $exists: false } },
      ],
    },
  ];

  if (validShopIds.length > 0) {
    andConditions.push({
      $or: [
        { scope: "global" },
        { scope: "shop", shop: { $in: validShopIds } },
      ],
    });
  } else if (includeShopOffers !== "true" && includeShopOffers !== true) {
    andConditions.push({ scope: "global" });
  }

  return {
    isActive: true,
    expiryDate: { $gt: now },
    $and: andConditions,
  };
};

export const formatCouponOfferLabel = (coupon) => {
  if (!coupon) return "";
  if (coupon.discountType === "percentage") {
    return `${coupon.discountValue}% OFF${Number(coupon.maxDiscount) > 0 ? ` up to ₹${coupon.maxDiscount}` : ""}`;
  }
  return `₹${coupon.discountValue} OFF`;
};

export const attachActiveCouponsToShops = async (CouponModel, shops = []) => {
  if (!CouponModel || !Array.isArray(shops) || shops.length === 0) {
    return shops;
  }
  const now = new Date();
  await deleteExpiredCoupons(CouponModel, now);
  const shopIds = shops.map((s) => s?._id).filter(Boolean);
  const query = buildActiveCouponQuery({ now, shopIds });
  const activeCoupons = await CouponModel.find(query)
    .select(
      "code title description terms discountType discountValue maxDiscount minOrderValue scope shop expiryDate usageLimit usedCount",
    )
    .sort({ createdAt: -1 })
    .lean();

  const usableCoupons = activeCoupons.filter(
    (c) =>
      !(
        Number(c.usageLimit) > 0 && Number(c.usedCount) >= Number(c.usageLimit)
      ),
  );

  const globalCoupons = usableCoupons.filter((c) => c.scope === "global");
  const shopCouponMap = new Map();
  usableCoupons.forEach((c) => {
    if (c.scope === "shop" && c.shop) {
      const key = c.shop.toString();
      if (!shopCouponMap.has(key)) shopCouponMap.set(key, []);
      shopCouponMap.get(key).push(c);
    }
  });

  return shops.map((shopDoc) => {
    const plain =
      typeof shopDoc?.toObject === "function"
        ? shopDoc.toObject()
        : { ...shopDoc };
    const sid = plain?._id?.toString();
    const ownOffers = (sid && shopCouponMap.get(sid)) || [];
    const combinedOffers = [...ownOffers, ...globalCoupons];
    const topOffer = combinedOffers[0] || null;
    plain.activeCoupons = combinedOffers.slice(0, 5).map((c) => ({
      _id: c._id,
      code: c.code,
      title: c.title,
      discountType: c.discountType,
      discountValue: c.discountValue,
      maxDiscount: c.maxDiscount,
      minOrderValue: c.minOrderValue,
      scope: c.scope,
      label: formatCouponOfferLabel(c),
    }));
    plain.bestOffer = topOffer
      ? {
          code: topOffer.code,
          title: topOffer.title,
          scope: topOffer.scope,
          minOrderValue: topOffer.minOrderValue,
          label: formatCouponOfferLabel(topOffer),
        }
      : null;
    return plain;
  });
};
