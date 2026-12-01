const resolveEffectiveOrderTotal = (coupon, cartTotal, shopSubtotals = null) => {
  const fallbackTotal = Number(cartTotal) || 0;
  if (!coupon || coupon.scope !== "shop" || !shopSubtotals) {
    return fallbackTotal;
  }
  const couponShopId = (coupon.shop?._id || coupon.shop)?.toString();
  if (couponShopId && shopSubtotals[couponShopId] != null) {
    return Number(shopSubtotals[couponShopId]) || 0;
  }
  return fallbackTotal;
};

export const calculateCouponDiscount = (coupon, cartTotal, shopSubtotals = null) => {
  if (!coupon) return 0;
  const numTotal = resolveEffectiveOrderTotal(coupon, cartTotal, shopSubtotals);
  if (!numTotal || numTotal <= 0) return 0;
  if (numTotal < (coupon.minOrderValue || 0)) return 0;

  if (coupon.discountType === "flat") {
    return Math.min(Number(coupon.discountValue || 0), numTotal);
  }

  if (coupon.discountType === "percentage") {
    const rawDiscount = Math.round((numTotal * Number(coupon.discountValue || 0)) / 100);
    const maxDiscount = Number(coupon.maxDiscount || rawDiscount);
    return Math.min(rawDiscount, maxDiscount, numTotal);
  }

  return 0;
};

export const findCouponByCode = (code, coupons = []) => {
  if (!code || typeof code !== "string" || !Array.isArray(coupons)) return null;
  const cleanCode = code.trim().toUpperCase();
  return coupons.find((c) => c?.code?.toUpperCase() === cleanCode) || null;
};

export const normalizeCoupons = (serverCoupons = []) => {
  return (Array.isArray(serverCoupons) ? serverCoupons : [])
    .filter((c) => c && c.code)
    .map((c) => ({
      id: c._id || c.code,
      _id: c._id,
      code: c.code,
      title: c.title,
      subtitle:
        c.scope === "shop" && c.shop?.name
          ? `Valid at ${c.shop.name}`
          : Number(c.minOrderValue) > 0
          ? `On orders above ₹${c.minOrderValue}`
          : "No minimum order",
      description:
        c.description ||
        (c.discountType === "percentage"
          ? `${c.discountValue}% OFF${Number(c.maxDiscount) > 0 ? ` up to ₹${c.maxDiscount}` : ""}`
          : `Flat ₹${c.discountValue} OFF`),
      discountType: c.discountType,
      discountValue: Number(c.discountValue) || 0,
      maxDiscount: Number(c.maxDiscount) || 0,
      minOrderValue: Number(c.minOrderValue) || 0,
      scope: c.scope,
      shop: c.shop || null,
      tag: c.scope === "global" ? "GLOBAL DEAL" : "RESTAURANT OFFER",
      expiry: c.expiryDate
        ? `Valid till ${new Date(c.expiryDate).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
          })}`
        : "Limited time",
      icon: c.scope === "global" ? "🌐" : "🍽️",
      terms:
        (typeof c.terms === "string" ? c.terms.trim() : "") ||
        (Number(c.maxDiscount) > 0 && c.discountType === "percentage"
          ? `Valid on orders above ₹${c.minOrderValue || 0}. Maximum discount: ₹${c.maxDiscount}.`
          : Number(c.minOrderValue) > 0
          ? `Valid on orders above ₹${c.minOrderValue}.`
          : "Applicable on all orders within validity period."),
      isEligible: c.isEligible ?? true,
      reason: c.reason || "",
      potentialDiscount: Number(c.potentialDiscount) || 0,
      isServer: true,
    }));
};

export const getMostValuableCoupon = (coupons = [], cartTotal = 0, shopSubtotals = null) => {
  const total = Number(cartTotal) || 0;
  if (!Array.isArray(coupons) || coupons.length === 0 || total <= 0) return null;

  const applicable = coupons
    .filter((c) => {
      const effectiveTotal = resolveEffectiveOrderTotal(c, total, shopSubtotals);
      return effectiveTotal >= (Number(c.minOrderValue) || 0);
    })
    .map((c) => {
      const discount = calculateCouponDiscount(c, total, shopSubtotals);
      return { coupon: c, discount };
    })
    .filter((item) => item.discount > 0);

  if (applicable.length === 0) return null;

  applicable.sort((a, b) => {
    if (b.discount !== a.discount) return b.discount - a.discount;
    return (Number(a.coupon.minOrderValue) || 0) - (Number(b.coupon.minOrderValue) || 0);
  });

  return applicable[0];
};

export const getNearUnlockCoupon = (coupons = [], cartTotal = 0, maxGap = 200, shopSubtotals = null) => {
  const total = Number(cartTotal) || 0;
  if (!Array.isArray(coupons) || coupons.length === 0) return null;

  const near = coupons
    .filter((c) => {
      const min = Number(c.minOrderValue) || 0;
      const effectiveTotal = resolveEffectiveOrderTotal(c, total, shopSubtotals);
      const shortfall = min - effectiveTotal;
      return shortfall > 0 && shortfall <= maxGap;
    })
    .map((c) => {
      const min = Number(c.minOrderValue) || 0;
      const effectiveTotal = resolveEffectiveOrderTotal(c, total, shopSubtotals);
      const shortfall = min - effectiveTotal;
      const potentialDiscount = calculateCouponDiscount(c, min);
      return {
        coupon: c,
        shortfall,
        potentialDiscount,
      };
    })
    .filter((item) => item.potentialDiscount > 0)
    .sort((a, b) => {
      if (a.shortfall !== b.shortfall) return a.shortfall - b.shortfall;
      return b.potentialDiscount - a.potentialDiscount;
    });

  return near[0] || null;
};
