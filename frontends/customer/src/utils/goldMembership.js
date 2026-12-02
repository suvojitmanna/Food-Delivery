const DEFAULT_GOLD_PLANS = [
  {
    id: "gold_1m",
    name: "1 Month Gold",
    durationDays: 30,
    price: 49,
    originalPrice: 149,
    badge: "Starter",
    tagline: "Unlimited free delivery for 30 days",
    isActive: true,
  },
  {
    id: "gold_3m",
    name: "3 Months Gold",
    durationDays: 90,
    price: 99,
    originalPrice: 299,
    badge: "Most Popular",
    tagline: "Best value for regular foodies",
    isActive: true,
  },
  {
    id: "gold_12m",
    name: "12 Months Gold Annual",
    durationDays: 365,
    price: 499,
    originalPrice: 999,
    badge: "Best Value",
    tagline: "Full year of VIP delivery & dining perks",
    isActive: true,
  },
];

export const DEFAULT_GOLD_CONFIG = {
  enabled: true,
  minOrderValue: 199,
  maxFreeDeliveryKm: 7,
  rushVipPriority: true,
  dineOutDefaultDiscount: 25,
  plans: DEFAULT_GOLD_PLANS,
};

const normalizeGoldPlan = (plan = {}, fallback = {}) => {
  const id = String(plan.id || fallback.id || "").trim();
  if (!id) return null;
  const price = Math.max(
    1,
    Math.round(Number(plan.price ?? fallback.price ?? 99) || 99),
  );
  const rawOriginal = Number(
    plan.originalPrice ?? fallback.originalPrice ?? price * 2,
  );
  const originalPrice =
    Number.isFinite(rawOriginal) && rawOriginal >= price
      ? Math.round(rawOriginal)
      : price;
  const durationDays = Math.max(
    1,
    Math.round(Number(plan.durationDays ?? fallback.durationDays ?? 90) || 90),
  );
  return {
    id,
    name: String(plan.name || fallback.name || id).trim(),
    durationDays,
    price,
    originalPrice,
    badge: String(plan.badge ?? fallback.badge ?? "").trim(),
    tagline: String(plan.tagline ?? fallback.tagline ?? "").trim(),
    isActive: plan.isActive !== false,
  };
};

export const normalizeGoldConfig = (rawConfig = {}) => {
  const raw = rawConfig && typeof rawConfig === "object" ? rawConfig : {};
  const fallbackMap = new Map(DEFAULT_GOLD_PLANS.map((p) => [p.id, p]));
  const incomingPlans =
    Array.isArray(raw.plans) && raw.plans.length > 0
      ? raw.plans
      : DEFAULT_GOLD_PLANS;
  const normalizedPlans = incomingPlans
    .map((p) => normalizeGoldPlan(p, fallbackMap.get(p?.id) || {}))
    .filter(Boolean);

  return {
    enabled: raw.enabled !== false,
    minOrderValue: Math.max(
      0,
      Math.round(Number(raw.minOrderValue ?? 199) || 0),
    ),
    maxFreeDeliveryKm: Math.max(1, Number(raw.maxFreeDeliveryKm ?? 7) || 7),
    rushVipPriority: raw.rushVipPriority !== false,
    dineOutDefaultDiscount: Math.max(
      0,
      Math.min(60, Math.round(Number(raw.dineOutDefaultDiscount ?? 25) || 0)),
    ),
    plans:
      normalizedPlans.length > 0
        ? normalizedPlans
        : DEFAULT_GOLD_PLANS.map((p) => ({ ...p })),
  };
};

export const isUserGoldActive = (user, now = new Date()) => {
  const gm = user?.goldMembership;
  if (!gm || gm.isActive !== true || gm.status === "cancelled") return false;
  if (!gm.expiresAt) return false;
  const exp = new Date(gm.expiresAt);
  return !Number.isNaN(exp.getTime()) && exp.getTime() > now.getTime();
};

export const sanitizeUserGold = (user, now = new Date()) => {
  const gm = user?.goldMembership || {};
  const active = isUserGoldActive(user, now);
  const expDate = gm.expiresAt ? new Date(gm.expiresAt) : null;
  const validExp = expDate && !Number.isNaN(expDate.getTime()) ? expDate : null;
  const daysRemaining =
    active && validExp
      ? Math.max(
          1,
          Math.ceil(
            (validExp.getTime() - now.getTime()) / (24 * 60 * 60 * 1000),
          ),
        )
      : 0;

  let status = "none";
  if (active) {
    status = "active";
  } else if (gm.status === "cancelled") {
    status = "cancelled";
  } else if (validExp && validExp.getTime() <= now.getTime()) {
    status = "expired";
  }

  return {
    isActive: active,
    planId: gm.planId || "",
    planName: gm.planName || "",
    status,
    startedAt: gm.startedAt || null,
    expiresAt: validExp,
    daysRemaining,
    autoRenew: Boolean(gm.autoRenew),
    totalSaved: Math.max(0, Math.round(Number(gm.totalSaved || 0))),
    goldOrdersCount: Math.max(0, Math.round(Number(gm.goldOrdersCount || 0))),
  };
};

const resolveBaseDeliveryFee = (shopDeliveryFee, distanceKm = 0) => {
  const explicit = Number(shopDeliveryFee);
  if (Number.isFinite(explicit) && explicit > 0) {
    return Math.round(explicit);
  }
  const dist = Number(distanceKm);
  if (!Number.isFinite(dist) || dist <= 0) return 25;
  if (dist <= 3) return 25;
  return Math.round(25 + (dist - 3) * 10);
};

export const evaluateShopGoldBenefits = ({
  user,
  shop,
  subtotal = 0,
  distanceKm = 0,
  goldConfig = DEFAULT_GOLD_CONFIG,
  now = new Date(),
} = {}) => {
  const config = normalizeGoldConfig(goldConfig);
  const safeSubtotal = Math.max(0, Number(subtotal) || 0);
  const safeDistance = Number(distanceKm);
  const hasDistance = Number.isFinite(safeDistance) && safeDistance > 0;

  const baseDeliveryFee = resolveBaseDeliveryFee(
    shop?.deliveryFee,
    safeDistance,
  );
  const goldEnabled = config.enabled !== false;
  const userGoldActive = isUserGoldActive(user, now);
  const isGoldPartner = shop?.isGoldPartner !== false;

  const minOrderValue = config.minOrderValue;
  const maxFreeDeliveryKm = config.maxFreeDeliveryKm;
  const withinDistance = !hasDistance || safeDistance <= maxFreeDeliveryKm;
  const meetsMinOrder = safeSubtotal >= minOrderValue;

  const freeDeliveryUnlocked =
    goldEnabled &&
    userGoldActive &&
    isGoldPartner &&
    meetsMinOrder &&
    withinDistance;

  const effectiveDeliveryFee = freeDeliveryUnlocked ? 0 : baseDeliveryFee;
  const goldDeliverySaved = freeDeliveryUnlocked ? baseDeliveryFee : 0;

  const shopGoldDiscountPercent = isGoldPartner
    ? Math.max(
        0,
        Math.min(30, Number(shop?.goldExtraDiscountPercent ?? 10) || 0),
      )
    : 0;
  const shopGoldDiscountCap = Math.max(
    0,
    Number(shop?.goldExtraDiscountMaxCap ?? 100) || 0,
  );
  const shopGoldMov = Math.max(
    minOrderValue,
    Number(shop?.goldMinOrderValue ?? minOrderValue) || 0,
  );

  const computeExtraDiscount = (amount) => {
    if (!isGoldPartner || shopGoldDiscountPercent <= 0 || amount < shopGoldMov)
      return 0;
    let raw = Math.round((amount * shopGoldDiscountPercent) / 100);
    if (shopGoldDiscountCap > 0) {
      raw = Math.min(raw, shopGoldDiscountCap);
    }
    return Math.min(raw, Math.round(amount));
  };

  const potentialExtraDiscount = goldEnabled
    ? computeExtraDiscount(safeSubtotal)
    : 0;
  const potentialDeliverySaving =
    goldEnabled && isGoldPartner && meetsMinOrder && withinDistance
      ? baseDeliveryFee
      : 0;

  const goldDiscount = userGoldActive ? potentialExtraDiscount : 0;
  const isVipPriority =
    goldEnabled && userGoldActive && config.rushVipPriority !== false;

  const shortfallForGold =
    goldEnabled && isGoldPartner && withinDistance && !meetsMinOrder
      ? Math.max(0, Math.ceil(minOrderValue - safeSubtotal))
      : 0;

  return {
    goldEnabled,
    userGoldActive,
    isGoldPartner,
    baseDeliveryFee,
    effectiveDeliveryFee,
    goldDeliverySaved,
    freeDeliveryUnlocked,
    goldDiscount,
    shopGoldDiscountPercent,
    shopGoldDiscountCap,
    shopGoldMov,
    minOrderValue,
    maxFreeDeliveryKm,
    withinDistance,
    meetsMinOrder,
    shortfallForGold,
    isVipPriority,
    potentialDeliverySaving,
    potentialExtraDiscount,
    potentialTotalSaving: potentialDeliverySaving + potentialExtraDiscount,
  };
};
