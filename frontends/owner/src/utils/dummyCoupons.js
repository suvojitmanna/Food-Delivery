export const DUMMY_COUPONS = [
  {
    id: "vingo50",
    code: "VINGO50",
    title: "50% OFF up to ₹100",
    subtitle: "On orders above ₹199",
    description: "Use code VINGO50 to unlock 50% savings on your delicious cravings today.",
    discountType: "percentage",
    discountValue: 50,
    maxDiscount: 100,
    minOrderValue: 199,
    tag: "MOST POPULAR",
    expiry: "Valid till end of month",
    badgeColor: "bg-red-500",
    icon: "🔥",
    terms: "Valid once per user. Maximum discount is capped at ₹100. Minimum item value must be ₹199.",
  },
  {
    id: "welcome150",
    code: "WELCOME150",
    title: "Flat ₹150 OFF",
    subtitle: "Welcome treat on orders above ₹499",
    description: "Special foodie welcome! Enjoy flat ₹150 instant discount on your order.",
    discountType: "flat",
    discountValue: 150,
    maxDiscount: 150,
    minOrderValue: 499,
    tag: "FIRST ORDER",
    expiry: "Valid for next 7 days",
    badgeColor: "bg-emerald-600",
    icon: "🎉",
    terms: "Applicable on min cart value of ₹499. Cannot be clubbed with another bank offer.",
  },
  {
    id: "tasty60",
    code: "TASTY60",
    title: "60% OFF up to ₹120",
    subtitle: "On orders above ₹249",
    description: "Craving top-rated delights? Get 60% off up to ₹120 on fresh restaurant orders.",
    discountType: "percentage",
    discountValue: 60,
    maxDiscount: 120,
    minOrderValue: 249,
    tag: "CHEF'S SPECIAL",
    expiry: "Valid today",
    badgeColor: "bg-purple-600",
    icon: "🍕",
    terms: "Valid on min order value of ₹249. Maximum discount capped at ₹120.",
  },
  {
    id: "flat100",
    code: "FLAT100",
    title: "Flat ₹100 OFF",
    subtitle: "On family & group orders above ₹399",
    description: "Enjoy a flat ₹100 instant cash discount on dinner and group feasts.",
    discountType: "flat",
    discountValue: 100,
    maxDiscount: 100,
    minOrderValue: 399,
    tag: "FAMILY FEAST",
    expiry: "Valid everyday",
    badgeColor: "bg-blue-600",
    icon: "🍔",
    terms: "Applicable on orders with item subtotal of ₹399 and above.",
  },
  {
    id: "freedel",
    code: "FREEDEL",
    title: "Free Delivery (₹40 OFF)",
    subtitle: "Zero delivery fee on orders above ₹149",
    description: "No delivery charges! Save ₹40 right away with zero delivery fee.",
    discountType: "flat",
    discountValue: 40,
    maxDiscount: 40,
    minOrderValue: 149,
    tag: "FREE DELIVERY",
    expiry: "Limited time",
    badgeColor: "bg-amber-500",
    icon: "🛵",
    terms: "Valid on all orders above ₹149 across all delivery zones in your city.",
  },
  {
    id: "superdeal",
    code: "SUPERDEAL",
    title: "30% OFF up to ₹150",
    subtitle: "On orders above ₹349",
    description: "Mega weekend savings! Get 30% discount on mouthwatering treats.",
    discountType: "percentage",
    discountValue: 30,
    maxDiscount: 150,
    minOrderValue: 349,
    tag: "MEGA SAVINGS",
    expiry: "Valid this week",
    badgeColor: "bg-pink-600",
    icon: "💎",
    terms: "Valid on minimum cart value of ₹349. Maximum discount is ₹150.",
  },
  {
    id: "midnight",
    code: "MIDNIGHT",
    title: "20% OFF up to ₹80",
    subtitle: "Late night cravings above ₹199",
    description: "Satisfy your late night hunger with 20% off from trusted night kitchens.",
    discountType: "percentage",
    discountValue: 20,
    maxDiscount: 80,
    minOrderValue: 199,
    tag: "NIGHT CRAVINGS",
    expiry: "Valid 10 PM - 5 AM",
    badgeColor: "bg-indigo-600",
    icon: "🌙",
    terms: "Valid on orders above ₹199 between 10:00 PM and 5:00 AM.",
  },
  {
    id: "feast200",
    code: "FEAST200",
    title: "Flat ₹200 OFF",
    subtitle: "Mega party order above ₹799",
    description: "Hosting friends or family? Save big with flat ₹200 off on large orders.",
    discountType: "flat",
    discountValue: 200,
    maxDiscount: 200,
    minOrderValue: 799,
    tag: "PARTY SAVER",
    expiry: "Valid on weekends",
    badgeColor: "bg-rose-600",
    icon: "🍱",
    terms: "Valid on cart subtotal of ₹799 or more.",
  },
];

export const calculateCouponDiscount = (coupon, cartTotal) => {
  if (!coupon || !cartTotal || cartTotal <= 0) return 0;
  const numTotal = Number(cartTotal);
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

export const findCouponByCode = (code, extraCoupons = []) => {
  if (!code || typeof code !== "string") return null;
  const cleanCode = code.trim().toUpperCase();
  const fromExtra = Array.isArray(extraCoupons)
    ? extraCoupons.find((c) => c?.code?.toUpperCase() === cleanCode)
    : null;
  if (fromExtra) return fromExtra;
  return DUMMY_COUPONS.find((c) => c.code.toUpperCase() === cleanCode) || null;
};

export const normalizeCoupons = (serverCoupons = [], fallbackCoupons = DUMMY_COUPONS) => {
  const serverMapped = (Array.isArray(serverCoupons) ? serverCoupons : []).map((c) => ({
    id: c._id || c.code,
    _id: c._id,
    code: c.code,
    title: c.title,
    description:
      c.description ||
      (c.discountType === "percentage"
        ? `${c.discountValue}% OFF up to ₹${c.maxDiscount || "no cap"}`
        : `Flat ₹${c.discountValue} OFF`),
    discountType: c.discountType,
    discountValue: Number(c.discountValue) || 0,
    maxDiscount: Number(c.maxDiscount) || 0,
    minOrderValue: Number(c.minOrderValue) || 0,
    tag: c.scope === "global" ? "GLOBAL DEAL" : "RESTAURANT OFFER",
    expiry: c.expiryDate
      ? `Valid till ${new Date(c.expiryDate).toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
        })}`
      : "Limited time",
    icon: c.scope === "global" ? "🌐" : "🍽️",
    terms: `Valid on orders above ₹${c.minOrderValue || 0}. Maximum discount: ₹${
      c.maxDiscount || c.discountValue
    }.`,
    isServer: true,
  }));

  const existingCodes = new Set(serverMapped.map((c) => c.code.toUpperCase()));
  const fallbackFiltered = fallbackCoupons.filter(
    (d) => !existingCodes.has(d.code.toUpperCase())
  );

  return [...serverMapped, ...fallbackFiltered];
};

export const getMostValuableCoupon = (coupons = [], cartTotal = 0) => {
  const total = Number(cartTotal) || 0;
  if (!Array.isArray(coupons) || coupons.length === 0 || total <= 0) return null;

  const applicable = coupons
    .filter((c) => total >= (Number(c.minOrderValue) || 0))
    .map((c) => {
      const discount = calculateCouponDiscount(c, total);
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

export const getNearUnlockCoupon = (coupons = [], cartTotal = 0, maxGap = 200) => {
  const total = Number(cartTotal) || 0;
  if (!Array.isArray(coupons) || coupons.length === 0) return null;

  const near = coupons
    .filter((c) => {
      const min = Number(c.minOrderValue) || 0;
      const shortfall = min - total;
      return shortfall > 0 && shortfall <= maxGap;
    })
    .map((c) => {
      const min = Number(c.minOrderValue) || 0;
      const shortfall = min - total;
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


