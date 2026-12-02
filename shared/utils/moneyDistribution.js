export const DEFAULT_PLATFORM_FEE = 8;
const DEFAULT_COMMISSION_RATE = 20;
const COMMISSION_GST_RATE = 18;
const ONLINE_PG_FEE_RATE = 2;
const RIDER_BASE_PAY = 40;
const RIDER_FREE_KM = 2;
const RIDER_EXTRA_KM_RATE = 10;

export const roundCurrency = (val) => Math.round(Number(val) || 0);

export const calculateGeoDistanceKm = (lat1, lon1, lat2, lon2) => {
  const nLat1 = Number(lat1);
  const nLon1 = Number(lon1);
  const nLat2 = Number(lat2);
  const nLon2 = Number(lon2);

  if (
    !Number.isFinite(nLat1) ||
    !Number.isFinite(nLon1) ||
    !Number.isFinite(nLat2) ||
    !Number.isFinite(nLon2)
  ) {
    return 0;
  }

  if (
    (Math.abs(nLat1) < 0.0001 && Math.abs(nLon1) < 0.0001) ||
    (Math.abs(nLat2) < 0.0001 && Math.abs(nLon2) < 0.0001)
  ) {
    return 0;
  }

  const R = 6371;
  const dLat = (nLat2 - nLat1) * (Math.PI / 180);
  const dLon = (nLon2 - nLon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(nLat1 * (Math.PI / 180)) *
      Math.cos(nLat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return parseFloat((R * c).toFixed(1));
};

export const resolveItemPackingFeePerUnit = (item = {}) => {
  if (!item) return 0;
  if (item.hasPackingFee === false || item.hasPackingFee === "false") {
    return 0;
  }
  const numericFee = Number(item.packingFee ?? item.packingFeePerUnit);
  if (Number.isFinite(numericFee) && numericFee > 0) {
    return numericFee;
  }
  if (item.hasPackingFee === true || item.hasPackingFee === "true") {
    return 10;
  }
  return 0;
};

export const calculateDistanceFromOrderDocs = (shop, deliveryAddress) => {
  const shopLat =
    shop?.location?.coordinates?.[1] ??
    shop?.location?.latitude ??
    shop?.latitude;
  const shopLon =
    shop?.location?.coordinates?.[0] ??
    shop?.location?.longitude ??
    shop?.longitude;
  const custLat =
    deliveryAddress?.latitude ?? deliveryAddress?.location?.coordinates?.[1];
  const custLon =
    deliveryAddress?.longitude ?? deliveryAddress?.location?.coordinates?.[0];
  return calculateGeoDistanceKm(shopLat, shopLon, custLat, custLon);
};

export const calculateShopOrderSplit = ({
  subtotal = 0,
  packingFee = 0,
  foodGst = 0,
  customerDeliveryFee = 0,
  platformFeeShare = 0,
  tipShare = 0,
  ownerCouponDiscount = 0,
  adminCouponDiscount = 0,
  ownerGoldDiscount = 0,
  adminGoldDiscount = 0,
  goldDeliverySaved = 0,
  distanceKm = 0,
  commissionRate = DEFAULT_COMMISSION_RATE,
  paymentMethod = "cod",
}) => {
  const safeSubtotal = Math.max(0, Number(subtotal) || 0);
  const safePacking = Math.max(0, Number(packingFee) || 0);
  const safeFoodGst = Math.max(0, roundCurrency(foodGst));
  const safeCustDeliveryFee = Math.max(0, Number(customerDeliveryFee) || 0);
  const safePlatformFee = Math.max(0, Number(platformFeeShare) || 0);
  const safeTip = Math.max(0, Number(tipShare) || 0);
  const safeGoldDeliverySaved = Math.max(0, Number(goldDeliverySaved) || 0);
  const safeCommRate = Number.isFinite(Number(commissionRate))
    ? Math.max(0, Math.min(50, Number(commissionRate)))
    : DEFAULT_COMMISSION_RATE;

  const grossBeforeDiscount =
    safeSubtotal +
    safePacking +
    safeFoodGst +
    safeCustDeliveryFee +
    safePlatformFee +
    safeTip;

  const reqOwnerCoupon = Math.max(0, Number(ownerCouponDiscount) || 0);
  const reqAdminCoupon = Math.max(0, Number(adminCouponDiscount) || 0);
  const reqOwnerGold = Math.max(0, Number(ownerGoldDiscount) || 0);
  const reqAdminGold = Math.max(0, Number(adminGoldDiscount) || 0);

  const totalRequestedDiscount =
    reqOwnerCoupon + reqAdminCoupon + reqOwnerGold + reqAdminGold;
  const effectiveDiscount = Math.min(
    totalRequestedDiscount,
    grossBeforeDiscount,
  );

  let effectiveOwnerDiscount = 0;
  let effectiveAdminDiscount = 0;
  let effectiveOwnerGoldDiscount = 0;
  let effectiveAdminGoldDiscount = 0;
  if (totalRequestedDiscount > 0) {
    const ratio = effectiveDiscount / totalRequestedDiscount;
    effectiveOwnerDiscount = roundCurrency(reqOwnerCoupon * ratio);
    effectiveAdminDiscount = roundCurrency(reqAdminCoupon * ratio);
    effectiveOwnerGoldDiscount = roundCurrency(reqOwnerGold * ratio);
    const allocated =
      effectiveOwnerDiscount +
      effectiveAdminDiscount +
      effectiveOwnerGoldDiscount;
    if (reqAdminGold > 0) {
      effectiveAdminGoldDiscount = Math.max(0, effectiveDiscount - allocated);
    } else if (reqOwnerGold > 0) {
      effectiveOwnerGoldDiscount = Math.max(
        0,
        effectiveDiscount - effectiveOwnerDiscount - effectiveAdminDiscount,
      );
    } else if (reqAdminCoupon > 0) {
      effectiveAdminDiscount = Math.max(
        0,
        effectiveDiscount - effectiveOwnerDiscount,
      );
    } else {
      effectiveOwnerDiscount = effectiveDiscount;
    }
  }

  const customerPaid = Math.max(
    0,
    roundCurrency(grossBeforeDiscount - effectiveDiscount),
  );

  const ownerCommissionBase = Math.max(
    0,
    safeSubtotal +
      safePacking -
      effectiveOwnerDiscount -
      effectiveOwnerGoldDiscount,
  );
  const platformCommission = roundCurrency(
    ownerCommissionBase * (safeCommRate / 100),
  );
  const commissionGst = roundCurrency(
    platformCommission * (COMMISSION_GST_RATE / 100),
  );

  const isOnline = String(paymentMethod || "cod").toLowerCase() === "online";
  const pgFee = isOnline
    ? roundCurrency(customerPaid * (ONLINE_PG_FEE_RATE / 100))
    : 0;

  const ownerNetPayout = roundCurrency(
    ownerCommissionBase - platformCommission - commissionGst - pgFee,
  );

  const safeDistanceKm = Math.max(0, Number(distanceKm) || 0);
  const riderBasePay = roundCurrency(
    Math.max(safeCustDeliveryFee + safeGoldDeliverySaved, RIDER_BASE_PAY),
  );
  const riderDistancePay =
    safeDistanceKm > RIDER_FREE_KM
      ? roundCurrency((safeDistanceKm - RIDER_FREE_KM) * RIDER_EXTRA_KM_RATE)
      : 0;
  const riderDeliveryCost = roundCurrency(riderBasePay + riderDistancePay);
  const riderTotalPayout = roundCurrency(riderDeliveryCost + safeTip);

  const deliverySubsidy = roundCurrency(
    Math.max(0, riderDeliveryCost - safeCustDeliveryFee),
  );
  const totalTaxPool = roundCurrency(safeFoodGst + commissionGst);

  const adminGrossIntake = roundCurrency(
    platformCommission + safePlatformFee + safeCustDeliveryFee,
  );
  const adminNetProfit = roundCurrency(
    adminGrossIntake -
      riderDeliveryCost -
      effectiveAdminDiscount -
      effectiveAdminGoldDiscount,
  );

  const codCashCollected = isOnline ? 0 : customerPaid;
  const codCashToDeposit = isOnline
    ? 0
    : Math.max(0, roundCurrency(codCashCollected - riderTotalPayout));

  return {
    modelVersion: "zomato_v1",
    commissionRate: safeCommRate,
    commissionGstRate: COMMISSION_GST_RATE,
    pgFeeRate: isOnline ? ONLINE_PG_FEE_RATE : 0,
    customerPaid,
    itemTotal: safeSubtotal,
    packingFee: safePacking,
    foodGst: safeFoodGst,
    customerDeliveryFee: safeCustDeliveryFee,
    platformFee: safePlatformFee,
    tipAmount: safeTip,
    couponDiscount: effectiveOwnerDiscount + effectiveAdminDiscount,
    ownerCouponDiscount: effectiveOwnerDiscount,
    adminCouponDiscount: effectiveAdminDiscount,
    goldDiscount: effectiveOwnerGoldDiscount + effectiveAdminGoldDiscount,
    ownerGoldDiscount: effectiveOwnerGoldDiscount,
    adminGoldDiscount: effectiveAdminGoldDiscount,
    goldDeliverySaved: safeGoldDeliverySaved,
    ownerGross: ownerCommissionBase,
    platformCommission,
    commissionGst,
    pgFee,
    ownerNetPayout,
    distanceKm: safeDistanceKm,
    riderBasePay,
    riderDistancePay,
    riderTip: safeTip,
    riderDeliveryCost,
    riderTotalPayout,
    deliverySubsidy,
    totalTaxPool,
    adminGrossIntake,
    adminNetProfit,
    codCashCollected,
    codCashToDeposit,
  };
};

export const calculateOrderSettlement = (order, options = {}) => {
  if (!order) return null;

  const shopOrders = Array.isArray(order.shopOrders) ? order.shopOrders : [];
  const shopCount = Math.max(1, shopOrders.length);
  const paymentMethod = order.paymentMethod || "cod";
  const orderPlatformFee =
    order.platformFee !== undefined && order.platformFee !== null
      ? Number(order.platformFee)
      : DEFAULT_PLATFORM_FEE;
  const orderTip = Math.max(0, Number(order.tipAmount) || 0);
  const orderDiscount = Math.max(0, Number(order.couponDiscount) || 0);
  const fundedBy =
    order.couponFundedBy && order.couponFundedBy !== "none"
      ? order.couponFundedBy
      : orderDiscount > 0
        ? "admin"
        : "none";

  const orderPackingTotal = Math.max(0, Number(order.packingFee) || 0);
  const orderGstTotal = Math.max(0, Number(order.gst) || 0);
  const orderGoldDiscount = Math.max(0, Number(order.goldDiscount) || 0);
  const orderGoldDeliverySaved = Math.max(
    0,
    Number(order.goldDeliverySaved) || 0,
  );
  const totalItemsSubtotal = shopOrders.reduce(
    (s, so) => s + Math.max(0, Number(so?.subtotal) || 0),
    0,
  );

  let remPlatformFee = orderPlatformFee;
  let remTip = orderTip;
  let remDiscount = orderDiscount;
  let remGoldDiscount = orderGoldDiscount;
  let remGoldDeliverySaved = orderGoldDeliverySaved;
  let remPacking = orderPackingTotal;
  let remGst = orderGstTotal;

  const shopBreakdowns = shopOrders.map((so, idx) => {
    const isLast = idx === shopOrders.length - 1;
    const subtotal = Math.max(0, Number(so?.subtotal) || 0);
    const weight =
      totalItemsSubtotal > 0 ? subtotal / totalItemsSubtotal : 1 / shopCount;

    const shopPacking =
      so?.packingFee !== undefined &&
      so?.packingFee !== null &&
      Number(so.packingFee) > 0
        ? Number(so.packingFee)
        : isLast
          ? remPacking
          : roundCurrency(orderPackingTotal * weight);
    remPacking = Math.max(0, remPacking - shopPacking);

    const shopGst =
      so?.gst !== undefined && so?.gst !== null && Number(so.gst) > 0
        ? Number(so.gst)
        : isLast
          ? remGst
          : roundCurrency(orderGstTotal * weight);
    remGst = Math.max(0, remGst - shopGst);

    const platformFeeShare = isLast
      ? remPlatformFee
      : roundCurrency(orderPlatformFee / shopCount);
    remPlatformFee = Math.max(0, remPlatformFee - platformFeeShare);

    const tipShare = isLast ? remTip : roundCurrency(orderTip / shopCount);
    remTip = Math.max(0, remTip - tipShare);

    const discountShare = isLast
      ? remDiscount
      : roundCurrency(orderDiscount * weight);
    remDiscount = Math.max(0, remDiscount - discountShare);

    const shopGoldDiscount =
      so?.goldDiscount !== undefined && so?.goldDiscount !== null
        ? Math.max(0, Number(so.goldDiscount) || 0)
        : isLast
          ? remGoldDiscount
          : roundCurrency(orderGoldDiscount * weight);
    remGoldDiscount = Math.max(0, remGoldDiscount - shopGoldDiscount);

    const shopGoldDeliverySaved =
      so?.goldDeliverySaved !== undefined && so?.goldDeliverySaved !== null
        ? Math.max(0, Number(so.goldDeliverySaved) || 0)
        : isLast
          ? remGoldDeliverySaved
          : roundCurrency(orderGoldDeliverySaved / shopCount);
    remGoldDeliverySaved = Math.max(
      0,
      remGoldDeliverySaved - shopGoldDeliverySaved,
    );

    const distanceKm =
      Number(so?.distanceKm) > 0
        ? Number(so.distanceKm)
        : calculateDistanceFromOrderDocs(
            so?.shop,
            options.deliveryAddress || order.deliveryAddress,
          );

    const shopRate =
      so?.shop?.commissionRate !== undefined &&
      so?.shop?.commissionRate !== null
        ? Number(so.shop.commissionRate)
        : Number(options.commissionRate ?? DEFAULT_COMMISSION_RATE);

    return calculateShopOrderSplit({
      subtotal,
      packingFee: shopPacking,
      foodGst: shopGst,
      customerDeliveryFee: Number(so?.deliveryFee || 0),
      platformFeeShare,
      tipShare,
      ownerCouponDiscount: fundedBy === "owner" ? discountShare : 0,
      adminCouponDiscount: fundedBy === "admin" ? discountShare : 0,
      ownerGoldDiscount: shopGoldDiscount,
      adminGoldDiscount: 0,
      goldDeliverySaved: shopGoldDeliverySaved,
      distanceKm,
      commissionRate: shopRate,
      paymentMethod,
    });
  });

  if (shopBreakdowns.length === 0) {
    const fallbackDist = Number(order.distanceKm || 0);
    const fallbackSplit = calculateShopOrderSplit({
      subtotal: Number(order.itemTotal || order.totalAmount || 0),
      packingFee: orderPackingTotal,
      foodGst: orderGstTotal,
      customerDeliveryFee: Number(order.deliveryFee || 0),
      platformFeeShare: orderPlatformFee,
      tipShare: orderTip,
      ownerCouponDiscount: fundedBy === "owner" ? orderDiscount : 0,
      adminCouponDiscount: fundedBy === "admin" ? orderDiscount : 0,
      ownerGoldDiscount: orderGoldDiscount,
      adminGoldDiscount: 0,
      goldDeliverySaved: orderGoldDeliverySaved,
      distanceKm: fallbackDist,
      commissionRate: Number(options.commissionRate ?? DEFAULT_COMMISSION_RATE),
      paymentMethod,
    });
    return { orderBreakdown: fallbackSplit, shopBreakdowns: [] };
  }

  const orderBreakdown = shopBreakdowns.reduce(
    (acc, cur) => ({
      modelVersion: "zomato_v1",
      commissionRate: cur.commissionRate,
      commissionGstRate: COMMISSION_GST_RATE,
      pgFeeRate: cur.pgFeeRate,
      customerPaid: acc.customerPaid + cur.customerPaid,
      itemTotal: acc.itemTotal + cur.itemTotal,
      packingFee: acc.packingFee + cur.packingFee,
      foodGst: acc.foodGst + cur.foodGst,
      customerDeliveryFee: acc.customerDeliveryFee + cur.customerDeliveryFee,
      platformFee: acc.platformFee + cur.platformFee,
      tipAmount: acc.tipAmount + cur.tipAmount,
      couponDiscount: acc.couponDiscount + cur.couponDiscount,
      ownerCouponDiscount: acc.ownerCouponDiscount + cur.ownerCouponDiscount,
      adminCouponDiscount: acc.adminCouponDiscount + cur.adminCouponDiscount,
      goldDiscount: acc.goldDiscount + cur.goldDiscount,
      ownerGoldDiscount: acc.ownerGoldDiscount + cur.ownerGoldDiscount,
      adminGoldDiscount: acc.adminGoldDiscount + cur.adminGoldDiscount,
      goldDeliverySaved: acc.goldDeliverySaved + cur.goldDeliverySaved,
      ownerGross: acc.ownerGross + cur.ownerGross,
      platformCommission: acc.platformCommission + cur.platformCommission,
      commissionGst: acc.commissionGst + cur.commissionGst,
      pgFee: acc.pgFee + cur.pgFee,
      ownerNetPayout: acc.ownerNetPayout + cur.ownerNetPayout,
      distanceKm: parseFloat((acc.distanceKm + cur.distanceKm).toFixed(1)),
      riderBasePay: acc.riderBasePay + cur.riderBasePay,
      riderDistancePay: acc.riderDistancePay + cur.riderDistancePay,
      riderTip: acc.riderTip + cur.riderTip,
      riderDeliveryCost: acc.riderDeliveryCost + cur.riderDeliveryCost,
      riderTotalPayout: acc.riderTotalPayout + cur.riderTotalPayout,
      deliverySubsidy: acc.deliverySubsidy + cur.deliverySubsidy,
      totalTaxPool: acc.totalTaxPool + cur.totalTaxPool,
      adminGrossIntake: acc.adminGrossIntake + cur.adminGrossIntake,
      adminNetProfit: acc.adminNetProfit + cur.adminNetProfit,
      codCashCollected: acc.codCashCollected + cur.codCashCollected,
      codCashToDeposit: acc.codCashToDeposit + cur.codCashToDeposit,
    }),
    {
      modelVersion: "zomato_v1",
      commissionRate: DEFAULT_COMMISSION_RATE,
      commissionGstRate: COMMISSION_GST_RATE,
      pgFeeRate: 0,
      customerPaid: 0,
      itemTotal: 0,
      packingFee: 0,
      foodGst: 0,
      customerDeliveryFee: 0,
      platformFee: 0,
      tipAmount: 0,
      couponDiscount: 0,
      ownerCouponDiscount: 0,
      adminCouponDiscount: 0,
      goldDiscount: 0,
      ownerGoldDiscount: 0,
      adminGoldDiscount: 0,
      goldDeliverySaved: 0,
      ownerGross: 0,
      platformCommission: 0,
      commissionGst: 0,
      pgFee: 0,
      ownerNetPayout: 0,
      distanceKm: 0,
      riderBasePay: 0,
      riderDistancePay: 0,
      riderTip: 0,
      riderDeliveryCost: 0,
      riderTotalPayout: 0,
      deliverySubsidy: 0,
      totalTaxPool: 0,
      adminGrossIntake: 0,
      adminNetProfit: 0,
      codCashCollected: 0,
      codCashToDeposit: 0,
    },
  );

  return { orderBreakdown, shopBreakdowns };
};

export const resolveOrderSettlement = (order, options = {}) => {
  const hasStoredOrder =
    order?.settlementBreakdown?.modelVersion === "zomato_v1";
  const shopOrders = Array.isArray(order?.shopOrders) ? order.shopOrders : [];
  const hasAllStoredShops =
    shopOrders.length > 0 &&
    shopOrders.every(
      (so) => so?.settlementBreakdown?.modelVersion === "zomato_v1",
    );

  if (hasStoredOrder && (shopOrders.length === 0 || hasAllStoredShops)) {
    return {
      orderBreakdown: order.settlementBreakdown,
      shopBreakdowns: shopOrders.map((so) => so.settlementBreakdown),
    };
  }
  return calculateOrderSettlement(order, options);
};
