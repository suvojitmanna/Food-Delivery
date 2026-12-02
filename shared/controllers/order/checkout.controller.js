import crypto from "crypto";
import Order from "../../models/order.model.js";
import Shop from "../../models/shop.model.js";
import Item from "../../models/item.model.js";
import User from "../../models/user.model.js";
import DeliverAssignment from "../../models/deliveryAssignment.model.js";
import DeliveryAddress from "../../models/address.model.js";
import PlatformSettings from "../../models/platformSettings.model.js";
import {
  getGlobalPlatformSettings,
  validateCodAvailability,
} from "../../utils/platformSettings.js";
import {
  evaluateShopGoldBenefits,
  isUserGoldActive,
} from "../../utils/goldMembership.js";
import {
  emitItemStockUpdates,
  reserveOrderItemsStock,
  restoreOrderItemsStock,
} from "../../utils/itemStock.js";
import {
  DEFAULT_PLATFORM_FEE,
  calculateDistanceFromOrderDocs,
  calculateOrderSettlement,
  resolveItemPackingFeePerUnit,
  roundCurrency,
} from "../../utils/moneyDistribution.js";
import {
  isValidObjectId,
  timingSafeEqualStr,
} from "../../utils/cryptoUtils.js";
import {
  ORDER_CUSTOMER_FIELDS,
  sanitizeOrderForViewer,
} from "../../utils/sanitize.js";
import { isProduction } from "../../config/env.js";
import {
  creditUserGoldSavingsIfEligible,
  emitToCustomer,
  emitToShopOwner,
  getRazorpayInstance,
  isShopCurrentlyOpen,
  parseTimeToMinutes,
  recordCouponUsageOnce,
  validateOrderCoupon,
} from "./helpers.js";

const getISTNow = () => {
  const now = new Date();
  try {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Kolkata",
      hour12: false,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "numeric",
      minute: "numeric",
    });
    const parts = formatter.formatToParts(now);
    const map = {};
    parts.forEach((p) => {
      map[p.type] = p.value;
    });
    const h = parseInt(map.hour, 10) || 0;
    const m = parseInt(map.minute, 10) || 0;
    return { dateStr: `${map.year}-${map.month}-${map.day}`, currentMin: h * 60 + m };
  } catch {
    return {
      dateStr: now.toISOString().split("T")[0],
      currentMin: now.getHours() * 60 + now.getMinutes(),
    };
  }
};

const formatMinTo12h = (totalMins) => {
  const normalized = ((totalMins % 1440) + 1440) % 1440;
  const h24 = Math.floor(normalized / 60);
  const mins = normalized % 60;
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 || 12;
  return `${h12.toString().padStart(2, "0")}:${mins.toString().padStart(2, "0")} ${period}`;
};

export const getPaymentSettings = async (_req, res) => {
  try {
    const platformSettings = await getGlobalPlatformSettings(PlatformSettings);
    return res.status(200).json({
      success: true,
      platformSettings,
    });
  } catch (error) {
    console.error("Get Payment Settings Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch payment settings",
    });
  }
};

export const placeOrder = async (req, res) => {
  try {
    const {
      cartItems,
      paymentMethod,
      deliveryAddress,
      tipAmount,
      cookingInstruction,
      couponCode,
      isScheduled,
      scheduledDate,
      scheduledTimeSlot,
      scheduledDeliveryTime,
      scheduleNotes,
    } = req.body || {};

    if (!Array.isArray(cartItems) || cartItems.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Cart is empty",
      });
    }

    const normalizedMethod = String(paymentMethod || "").toLowerCase();
    if (normalizedMethod !== "cod" && normalizedMethod !== "online") {
      return res.status(400).json({
        success: false,
        message: "Invalid payment method",
      });
    }

    if (!deliveryAddress || !isValidObjectId(deliveryAddress)) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid delivery address",
      });
    }

    const groupedItems = {};
    for (const item of cartItems) {
      const shopId = (item?.shop?._id || item?.shop)?.toString();
      const itemId = (item?.item || item?._id)?.toString();
      if (!isValidObjectId(shopId) || !isValidObjectId(itemId)) {
        return res.status(400).json({
          success: false,
          message: "Cart contains an invalid shop or menu item reference.",
        });
      }
      if (!groupedItems[shopId]) {
        groupedItems[shopId] = [];
      }
      groupedItems[shopId].push(item);
    }

    if (isScheduled) {
      if (!scheduledDate || !scheduledTimeSlot) {
        return res.status(400).json({
          success: false,
          message:
            "Please specify both a delivery date and a time slot for scheduled orders.",
        });
      }

      const { dateStr: todayDateStr, currentMin } = getISTNow();
      const targetDateStr = req.body.scheduledDateStr;

      if (targetDateStr && targetDateStr < todayDateStr) {
        return res.status(400).json({
          success: false,
          message:
            "The selected delivery date has already passed. Please select an available delivery slot.",
        });
      }

      const isToday =
        String(scheduledDate).toLowerCase() === "today" ||
        !targetDateStr ||
        targetDateStr === todayDateStr;

      for (const shopId of Object.keys(groupedItems)) {
        const targetShop = await Shop.findById(shopId);
        if (!targetShop) continue;

        const openStr = targetShop.openTime || "09:00";
        const closeStr = targetShop.closeTime || "22:00";
        const openMin = parseTimeToMinutes(openStr);
        const rawCloseMin = parseTimeToMinutes(closeStr);
        const isOvernight = rawCloseMin <= openMin;
        const effectiveCloseMin = isOvernight ? rawCloseMin + 1440 : rawCloseMin;
        const earliestAllowedMin = openMin + 30;
        const latestAllowedMin = effectiveCloseMin - 30;
        const dynamicLeadMinutes = Math.max(
          60,
          (Number(targetShop.deliveryTime) || 30) + 30,
        );

        const times = String(scheduledTimeSlot).split(/\s*-\s*/);
        if (times.length === 2) {
          let slotStartMin = parseTimeToMinutes(times[0]);
          let slotEndMin = parseTimeToMinutes(times[1]);
          if (isOvernight && slotStartMin < openMin) {
            slotStartMin += 1440;
          }
          if (slotEndMin <= slotStartMin) {
            slotEndMin += 1440;
          }

          if (isToday) {
            if (currentMin >= slotStartMin) {
              return res.status(400).json({
                success: false,
                message: `This schedule slot (${scheduledTimeSlot}) has already passed and is no longer available. Please select a later delivery slot.`,
              });
            }

            if (slotStartMin < currentMin + dynamicLeadMinutes) {
              return res.status(400).json({
                success: false,
                message: `This schedule slot (${scheduledTimeSlot}) is no longer available as scheduled orders require at least ${dynamicLeadMinutes} minutes advance notice. Please select a later delivery slot.`,
              });
            }
          }

          if (slotStartMin < earliestAllowedMin) {
            return res.status(400).json({
              success: false,
              message: `Scheduled delivery for ${targetShop.name} must start at least 30 minutes after opening (${openStr}). Earliest allowed slot starts at ${formatMinTo12h(earliestAllowedMin)}.`,
            });
          }

          if (slotEndMin > latestAllowedMin) {
            return res.status(400).json({
              success: false,
              message: `Scheduled delivery for ${targetShop.name} must end at least 30 minutes before closing (${closeStr}). Latest allowed slot ends by ${formatMinTo12h(latestAllowedMin)}.`,
            });
          }

          const MAX_ORDERS_PER_SLOT = 10;
          const slotBookedCount = await Order.countDocuments({
            isScheduled: true,
            scheduledDate,
            scheduledTimeSlot,
            "shopOrders.shop": targetShop._id,
            "shopOrders.status": { $ne: "cancelled" },
          });

          if (slotBookedCount >= MAX_ORDERS_PER_SLOT) {
            return res.status(400).json({
              success: false,
              message: `The delivery slot (${scheduledTimeSlot}) for ${targetShop.name} is full. Please choose another slot.`,
            });
          }
        }
      }
    }

    const allCartItemIds = [
      ...new Set(cartItems.map((it) => (it.item || it._id).toString())),
    ];
    const groupedShopIds = Object.keys(groupedItems);

    const [dbItems, deliveryAddressDoc, customerDoc, platformSettings, shopDocs] =
      await Promise.all([
        Item.find({ _id: { $in: allCartItemIds } }),
        DeliveryAddress.findOne({ _id: deliveryAddress, user: req.userId }),
        User.findById(req.userId),
        getGlobalPlatformSettings(PlatformSettings),
        Shop.find({ _id: { $in: groupedShopIds } }).populate(
          "owner",
          "fullName socketId",
        ),
      ]);

    if (!deliveryAddressDoc) {
      return res.status(404).json({
        success: false,
        message: "Delivery address not found for your account",
      });
    }

    const dbItemMap = new Map(dbItems.map((it) => [it._id.toString(), it]));
    const shopDocMap = new Map(shopDocs.map((s) => [s._id.toString(), s]));
    const goldConfig = platformSettings?.goldConfig;
    const customerGoldActive = Boolean(
      goldConfig?.enabled !== false && isUserGoldActive(customerDoc),
    );

    if (normalizedMethod === "cod") {
      const codCheck = await validateCodAvailability(
        PlatformSettings,
        groupedShopIds.map((id) => shopDocMap.get(id)).filter(Boolean),
      );
      if (!codCheck.allowed) {
        return res.status(400).json({
          success: false,
          code: codCheck.code,
          message: codCheck.message,
        });
      }
    }

    let razorpayInstance = null;
    if (normalizedMethod === "online") {
      razorpayInstance = getRazorpayInstance();
      if (!razorpayInstance) {
        return res.status(503).json({
          success: false,
          message: "Online payment gateway is currently unavailable.",
        });
      }
    }

    const shopOrders = [];
    for (const shopId of groupedShopIds) {
      const shop = shopDocMap.get(shopId);
      if (!shop) {
        return res.status(404).json({
          success: false,
          message: "Shop not found",
        });
      }
      if (["draft", "under_review", "rejected"].includes(shop.onboardingStatus)) {
        return res.status(400).json({
          success: false,
          message: `"${shop.name}" is pending admin verification and is not live yet.`,
        });
      }
      if (!isScheduled && !isShopCurrentlyOpen(shop)) {
        return res.status(400).json({
          success: false,
          message: `"${shop.name}" is currently closed and not accepting instant orders. (Operating hours: ${shop.openTime || "09:00"} – ${shop.closeTime || "22:00"}).`,
        });
      }

      const items = groupedItems[shopId];
      let subtotal = 0;
      let shopPackingFee = 0;
      let shopGstRaw = 0;
      const mappedItems = [];

      for (const item of items) {
        const itemIdStr = (item.item || item._id).toString();
        const dbItem = dbItemMap.get(itemIdStr);
        if (!dbItem) {
          return res.status(400).json({
            success: false,
            message: `Menu item "${item.name || itemIdStr}" is no longer available.`,
          });
        }
        if (dbItem.shop.toString() !== shopId.toString()) {
          return res.status(400).json({
            success: false,
            message: `"${dbItem.name}" does not belong to "${shop.name}".`,
          });
        }

        const parsedQty = Math.floor(Number(item.quantity));
        if (!Number.isFinite(parsedQty) || parsedQty < 1 || parsedQty > 100) {
          return res.status(400).json({
            success: false,
            message: `Invalid quantity requested for "${dbItem.name}".`,
          });
        }

        const unitPrice = Math.max(0, Number(dbItem.price) || 0);
        const gstRate = Math.max(0, Number(dbItem.gst) || 0);
        const packingFeePerUnit = resolveItemPackingFeePerUnit(dbItem);
        const packingFeeTotal = roundCurrency(packingFeePerUnit * parsedQty);

        subtotal += unitPrice * parsedQty;
        shopPackingFee += packingFeeTotal;
        shopGstRaw += (unitPrice * parsedQty * gstRate) / 100;

        mappedItems.push({
          item: dbItem._id,
          name: dbItem.name,
          image: dbItem.image,
          price: unitPrice,
          quantity: parsedQty,
          gstRate,
          packingFeePerUnit,
          packingFeeTotal,
        });
      }

      const distanceKm = calculateDistanceFromOrderDocs(
        shop,
        deliveryAddressDoc,
      );
      const goldPerks = evaluateShopGoldBenefits({
        user: customerDoc,
        shop,
        subtotal,
        distanceKm,
        goldConfig,
      });

      shopOrders.push({
        shop: shop._id,
        owner: shop.owner?._id || shop.owner,
        subtotal,
        packingFee: shopPackingFee,
        gst: roundCurrency(shopGstRaw),
        deliveryFee: goldPerks.effectiveDeliveryFee,
        goldDeliverySaved: goldPerks.goldDeliverySaved,
        goldDiscount: goldPerks.goldDiscount,
        distanceKm,
        isScheduled: Boolean(isScheduled),
        scheduledDate: scheduledDate || null,
        scheduledTimeSlot: scheduledTimeSlot || null,
        scheduledDeliveryTime: scheduledDeliveryTime
          ? new Date(scheduledDeliveryTime)
          : null,
        cookingInstruction: String(cookingInstruction || "").trim(),
        items: mappedItems,
        _shopCommissionRate:
          shop.commissionRate !== undefined && shop.commissionRate !== null
            ? Number(shop.commissionRate)
            : undefined,
      });
    }

    const itemTotal = shopOrders.reduce(
      (sum, so) => sum + Number(so.subtotal),
      0,
    );
    const packingFee = shopOrders.reduce(
      (sum, so) => sum + Number(so.packingFee || 0),
      0,
    );
    const gst = shopOrders.reduce((sum, so) => sum + Number(so.gst || 0), 0);
    const deliveryFee = shopOrders.reduce(
      (sum, so) => sum + Number(so.deliveryFee || 0),
      0,
    );
    const goldDeliverySaved = shopOrders.reduce(
      (sum, so) => sum + Number(so.goldDeliverySaved || 0),
      0,
    );
    const goldDiscount = shopOrders.reduce(
      (sum, so) => sum + Number(so.goldDiscount || 0),
      0,
    );
    const isGoldOrder = Boolean(
      customerGoldActive &&
        (goldDeliverySaved > 0 ||
          goldDiscount > 0 ||
          goldConfig?.rushVipPriority !== false),
    );
    const isVipPriority = Boolean(
      customerGoldActive && goldConfig?.rushVipPriority !== false,
    );
    const goldPlanName = isGoldOrder
      ? customerDoc?.goldMembership?.planName || "Vingo Gold"
      : "";
    const platformFee = DEFAULT_PLATFORM_FEE * Math.max(1, shopOrders.length);

    const parsedTip = Number(tipAmount ?? 0);
    if (!Number.isFinite(parsedTip) || parsedTip < 0 || parsedTip > 5000) {
      return res.status(400).json({
        success: false,
        message: "Tip amount must be between ₹0 and ₹5,000.",
      });
    }
    const tip = Math.round(parsedTip);

    const couponCheck = await validateOrderCoupon({
      couponCode,
      userId: req.userId,
      shopOrders,
      itemTotal,
    });
    if (!couponCheck.ok) {
      return res.status(couponCheck.status || 400).json({
        success: false,
        message: couponCheck.message,
      });
    }
    const {
      discount,
      couponCode: validatedCouponCode,
      couponFundedBy,
    } = couponCheck;

    const calculatedTotal = Math.max(
      0,
      roundCurrency(
        itemTotal +
          packingFee +
          gst +
          deliveryFee +
          platformFee +
          tip -
          discount -
          goldDiscount,
      ),
    );

    const settlementInput = {
      paymentMethod: normalizedMethod,
      itemTotal,
      packingFee,
      gst,
      deliveryFee,
      goldDeliverySaved,
      goldDiscount,
      platformFee,
      tipAmount: tip,
      couponDiscount: discount,
      couponFundedBy,
      totalAmount: calculatedTotal,
      deliveryAddress: deliveryAddressDoc,
      shopOrders: shopOrders.map((so) => ({
        ...so,
        shop: { commissionRate: so._shopCommissionRate },
      })),
    };
    const { orderBreakdown, shopBreakdowns } =
      calculateOrderSettlement(settlementInput);
    const finalizedShopOrders = shopOrders.map((so, idx) => {
      const clean = { ...so };
      delete clean._shopCommissionRate;
      clean.settlementBreakdown = shopBreakdowns[idx] || null;
      return clean;
    });

    const orderData = {
      user: req.userId,
      deliveryAddress,
      itemTotal,
      deliveryFee,
      platformFee,
      gst,
      packingFee,
      tipAmount: tip,
      couponDiscount: discount,
      couponCode: validatedCouponCode,
      couponFundedBy,
      isGoldOrder,
      isVipPriority,
      goldPlanName,
      goldDeliverySaved,
      goldDiscount,
      cookingInstruction: String(cookingInstruction || "").trim(),
      isScheduled: Boolean(isScheduled),
      scheduledDate: scheduledDate || null,
      scheduledTimeSlot: scheduledTimeSlot || null,
      scheduledDeliveryTime: scheduledDeliveryTime
        ? new Date(scheduledDeliveryTime)
        : null,
      scheduleNotes: String(scheduleNotes || "").trim(),
      totalAmount: calculatedTotal,
      settlementBreakdown: orderBreakdown,
      shopOrders: finalizedShopOrders,
    };

    if (normalizedMethod === "cod") {
      const stockResult = await reserveOrderItemsStock(Item, shopOrders, {
        deduct: true,
        strictStock: true,
      });
      if (!stockResult.ok) {
        return res.status(stockResult.status || 400).json({
          success: false,
          message: stockResult.message,
        });
      }

      let createdOrder;
      try {
        createdOrder = await Order.create({
          ...orderData,
          paymentMethod: "cod",
          paymentStatus: "pending",
          orderStatus: "pending",
          payment: false,
          stockDeducted: true,
        });
      } catch (createErr) {
        await restoreOrderItemsStock(Item, shopOrders);
        throw createErr;
      }

      if (validatedCouponCode) {
        await recordCouponUsageOnce({
          couponCode: validatedCouponCode,
          userId: req.userId,
          orderId: createdOrder._id,
        });
      }

      const order = await Order.findById(createdOrder._id)
        .populate("deliveryAddress")
        .populate("shopOrders.shop")
        .populate("shopOrders.owner", "fullName socketId")
        .populate("user", ORDER_CUSTOMER_FIELDS);

      const safeOrder = sanitizeOrderForViewer(order, {
        viewerRole: "user",
        isOrderOwner: true,
      });

      const io = req.app.get("io");
      await creditUserGoldSavingsIfEligible(createdOrder, io);
      emitItemStockUpdates(io, stockResult.updatedItems);

      if (io && safeOrder) {
        safeOrder.shopOrders.forEach((shopOrder) => {
          const ownerPayload = {
            ...safeOrder,
            shopOrders: [shopOrder],
          };
          emitToShopOwner(io, shopOrder, "newOrder", ownerPayload);
        });
      }

      return res.status(201).json({
        success: true,
        paymentRequired: false,
        order: safeOrder,
        updatedStockItems: stockResult.updatedItems,
      });
    }

    const stockCheck = await reserveOrderItemsStock(Item, shopOrders, {
      deduct: false,
      strictStock: true,
    });
    if (!stockCheck.ok) {
      return res.status(stockCheck.status || 400).json({
        success: false,
        message: stockCheck.message,
      });
    }

    const razorpayOrder = await razorpayInstance.orders.create({
      amount: Math.max(100, Math.round(calculatedTotal * 100)),
      currency: "INR",
      receipt: `receipt_${Date.now()}`,
      notes: {
        userId: req.userId.toString(),
      },
    });
    const createdOrder = await Order.create({
      ...orderData,
      paymentMethod: "online",
      paymentStatus: "pending",
      orderStatus: "payment_pending",
      razorpayOrderId: razorpayOrder.id,
      payment: false,
      stockDeducted: false,
    });
    const order = await Order.findById(createdOrder._id)
      .populate("deliveryAddress")
      .populate("shopOrders.shop")
      .populate("shopOrders.owner", "fullName email mobile socketId");

    return res.status(201).json({
      success: true,
      paymentRequired: true,
      order: sanitizeOrderForViewer(order, {
        viewerRole: "user",
        isOrderOwner: true,
      }),
      razorpay: {
        key: process.env.RAZORPAY_KEY_ID,
        orderId: razorpayOrder.id,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
      },
    });
  } catch (error) {
    console.error("Place order error:", error.message);
    return res.status(500).json({
      success: false,
      message: isProduction() ? "Failed to place order." : error.message,
    });
  }
};

export const createRazorpayOrderForExisting = async (req, res) => {
  try {
    const { orderId } = req.params;
    if (!isValidObjectId(orderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID",
      });
    }

    const razorpayInstance = getRazorpayInstance();
    if (!razorpayInstance) {
      return res.status(503).json({
        success: false,
        message: "Payment gateway is not configured.",
      });
    }

    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }
    if (order.user.toString() !== req.userId.toString()) {
      return res.status(403).json({
        success: false,
        message: "Unauthorized access to order",
      });
    }
    if (order.paymentStatus === "paid" || order.payment === true) {
      return res.status(400).json({
        success: false,
        message: "This order has already been paid online",
      });
    }
    if (order.orderStatus === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "Cannot pay online for a cancelled order",
      });
    }
    if (order.orderStatus === "delivered") {
      return res.status(400).json({
        success: false,
        message: "This order has already been delivered",
      });
    }

    const amountInPaise = Math.max(
      100,
      Math.round(Number(order.totalAmount) * 100),
    );
    const razorpayOrder = await razorpayInstance.orders.create({
      amount: amountInPaise,
      currency: "INR",
      receipt: `rcpt_${order._id.toString().slice(-8)}_${Date.now()}`,
      notes: {
        orderId: order._id.toString(),
        userId: req.userId.toString(),
      },
    });

    order.razorpayOrderId = razorpayOrder.id;
    await order.save();

    return res.status(200).json({
      success: true,
      razorpay: {
        key: process.env.RAZORPAY_KEY_ID,
        orderId: razorpayOrder.id,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
      },
      order: sanitizeOrderForViewer(order, {
        viewerRole: "user",
        isOrderOwner: true,
      }),
    });
  } catch (error) {
    console.error("Create Razorpay order for existing error:", error.message);
    return res.status(500).json({
      success: false,
      message: isProduction() ? "Failed to initiate payment" : error.message,
    });
  }
};

export const verifyRazorpayPayment = async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      orderId,
    } = req.body || {};

    if (
      !isValidObjectId(orderId) ||
      !razorpay_order_id ||
      !razorpay_payment_id ||
      !razorpay_signature
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment verification request.",
      });
    }

    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }
    if (order.user.toString() !== req.userId.toString()) {
      return res.status(403).json({
        success: false,
        message: "Unauthorized order",
      });
    }

    if (order.paymentStatus === "paid" || order.payment === true) {
      const existingPopulated = await Order.findById(order._id)
        .populate("deliveryAddress")
        .populate("shopOrders.shop")
        .populate("shopOrders.owner", "fullName email mobile socketId")
        .populate("user", ORDER_CUSTOMER_FIELDS);

      return res.status(200).json({
        success: true,
        message: "Payment already verified",
        order: sanitizeOrderForViewer(existingPopulated, {
          viewerRole: "user",
          isOrderOwner: true,
        }),
        updatedStockItems: [],
      });
    }

    if (order.razorpayOrderId !== razorpay_order_id) {
      return res.status(400).json({
        success: false,
        message: "Razorpay order mismatch",
      });
    }

    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || "";
    if (!keySecret) {
      return res.status(503).json({
        success: false,
        message: "Payment gateway is not configured.",
      });
    }

    const generatedSignature = crypto
      .createHmac("sha256", keySecret)
      .update(`${order.razorpayOrderId}|${razorpay_payment_id}`)
      .digest("hex");

    if (!timingSafeEqualStr(generatedSignature, String(razorpay_signature))) {
      return res.status(400).json({
        success: false,
        message: "Payment verification failed",
      });
    }

    const wasPaymentPending = order.orderStatus === "payment_pending";

    const claimedOrder = await Order.findOneAndUpdate(
      { _id: order._id, paymentStatus: { $ne: "paid" } },
      {
        $set: {
          paymentMethod: "online",
          paymentStatus: "paid",
          payment: true,
          ...(wasPaymentPending ? { orderStatus: "pending" } : {}),
          razorpayPaymentId: razorpay_payment_id,
          razorpaySignature: razorpay_signature,
        },
      },
      { returnDocument: "after" },
    );

    if (!claimedOrder) {
      const alreadyPaidPopulated = await Order.findById(order._id)
        .populate("deliveryAddress")
        .populate("shopOrders.shop")
        .populate("shopOrders.owner", "fullName email mobile socketId")
        .populate("user", ORDER_CUSTOMER_FIELDS);

      return res.status(200).json({
        success: true,
        message: "Payment already verified",
        order: sanitizeOrderForViewer(alreadyPaidPopulated, {
          viewerRole: "user",
          isOrderOwner: true,
        }),
        updatedStockItems: [],
      });
    }

    let deductedStockItems = [];
    if (!claimedOrder.stockDeducted) {
      const stockClaim = await Order.findOneAndUpdate(
        { _id: claimedOrder._id, stockDeducted: { $ne: true } },
        { $set: { stockDeducted: true } },
        { returnDocument: "after" },
      );
      if (stockClaim) {
        const stockResult = await reserveOrderItemsStock(
          Item,
          claimedOrder.shopOrders,
          { deduct: true, strictStock: false },
        );
        deductedStockItems = stockResult.updatedItems || [];
      }
    }

    if (claimedOrder.couponCode) {
      await recordCouponUsageOnce({
        couponCode: claimedOrder.couponCode,
        userId: req.userId,
        orderId: claimedOrder._id,
      });
    }

    const populatedOrder = await Order.findById(claimedOrder._id)
      .populate("deliveryAddress")
      .populate("shopOrders.shop")
      .populate("shopOrders.owner", "fullName email mobile socketId")
      .populate("user", `${ORDER_CUSTOMER_FIELDS} socketId`);

    const safePopulatedOrder = sanitizeOrderForViewer(populatedOrder, {
      viewerRole: "user",
      isOrderOwner: true,
    });

    const io = req.app.get("io");
    await creditUserGoldSavingsIfEligible(claimedOrder, io);
    emitItemStockUpdates(io, deductedStockItems);

    if (io && safePopulatedOrder) {
      const paymentUpdatePayload = {
        orderId: populatedOrder._id.toString(),
        _id: populatedOrder._id.toString(),
        paymentMethod: "online",
        paymentStatus: "paid",
        payment: true,
      };
      emitToCustomer(
        io,
        populatedOrder.user,
        "orderPaymentUpdated",
        paymentUpdatePayload,
      );
      io.to(`order_${populatedOrder._id}`).emit(
        "orderPaymentUpdated",
        paymentUpdatePayload,
      );

      safePopulatedOrder.shopOrders.forEach((shopOrder) => {
        const ownerPayload = {
          ...safePopulatedOrder,
          shopOrders: [shopOrder],
        };
        if (wasPaymentPending) {
          emitToShopOwner(io, shopOrder, "newOrder", ownerPayload);
        } else {
          emitToShopOwner(io, shopOrder, "orderPaymentUpdated", ownerPayload);
        }
      });

      try {
        const assignment = await DeliverAssignment.findOne({
          order: claimedOrder._id,
          status: { $in: ["assigned", "accepted", "picked", "picked_up"] },
        });
        if (assignment?.assignedTo) {
          const deliveryBoyUser = await User.findById(
            assignment.assignedTo,
          ).select("socketId");
          if (deliveryBoyUser?.socketId) {
            io.to(deliveryBoyUser.socketId).emit(
              "orderPaymentUpdated",
              paymentUpdatePayload,
            );
          }
          io.to(assignment.assignedTo.toString()).emit(
            "orderPaymentUpdated",
            paymentUpdatePayload,
          );
        }
      } catch (assignErr) {
        console.error("Assignment notify error:", assignErr.message);
      }
    }

    return res.status(200).json({
      success: true,
      message: "Payment verified successfully",
      order: safePopulatedOrder,
      updatedStockItems: deductedStockItems,
    });
  } catch (error) {
    console.error("Razorpay verification error:", error.message);
    return res.status(500).json({
      success: false,
      message: isProduction() ? "Payment verification failed" : error.message,
    });
  }
};

export const paymentFailed = async (req, res) => {
  try {
    const { orderId } = req.body || {};
    if (!isValidObjectId(orderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID",
      });
    }

    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }
    if (order.user.toString() !== req.userId.toString()) {
      return res.status(403).json({
        success: false,
        message: "Unauthorized order",
      });
    }
    if (order.paymentStatus === "paid") {
      return res.status(400).json({
        success: false,
        message: "Payment already completed",
      });
    }
    if (order.orderStatus === "payment_pending") {
      await Order.findByIdAndDelete(orderId);
      return res.status(200).json({
        success: true,
        message: "Payment failed. Order was not placed.",
      });
    }
    return res.status(200).json({
      success: true,
      message:
        "Online payment attempt cancelled. Order remains active as Cash on Delivery.",
    });
  } catch (error) {
    console.error("Payment failed error:", error.message);
    return res.status(500).json({
      success: false,
      message: isProduction() ? "Internal Server Error" : error.message,
    });
  }
};

export const getScheduleSlots = async (req, res) => {
  try {
    const { shopId } = req.params;
    if (!isValidObjectId(shopId)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid shop ID" });
    }

    const { date: targetDateStr, dateLabel } = req.query;

    const shop = await Shop.findById(shopId).select(
      "name openTime closeTime deliveryTime isOpen",
    );
    if (!shop) {
      return res
        .status(404)
        .json({ success: false, message: "Shop not found" });
    }

    const { dateStr: todayDateStr, currentMin } = getISTNow();
    const openStr = shop.openTime || "09:00";
    const closeStr = shop.closeTime || "22:00";
    const openMin = parseTimeToMinutes(openStr);
    const rawCloseMin = parseTimeToMinutes(closeStr);
    const isOvernight = rawCloseMin <= openMin;
    const effectiveCloseMin = isOvernight ? rawCloseMin + 1440 : rawCloseMin;

    const earliestAllowedStart = openMin + 30;
    const latestAllowedEnd = effectiveCloseMin - 30;
    const slotInterval = 30;
    const minLeadMinutes = Math.max(60, (Number(shop.deliveryTime) || 30) + 30);
    const isToday = !targetDateStr || targetDateStr === todayDateStr;

    const getCategory = (startMins) => {
      const n = ((startMins % 1440) + 1440) % 1440;
      if (n >= 360 && n < 720) return "Morning";
      if (n >= 720 && n < 960) return "Afternoon";
      if (n >= 960 && n < 1140) return "Evening";
      return "Night";
    };

    const MAX_ORDERS_PER_SLOT = 10;
    const matchQuery = {
      isScheduled: true,
      "shopOrders.shop": shop._id,
      "shopOrders.status": { $ne: "cancelled" },
    };
    if (dateLabel) {
      matchQuery.scheduledDate = dateLabel;
    }

    const bookedOrders = await Order.aggregate([
      { $match: matchQuery },
      { $group: { _id: "$scheduledTimeSlot", count: { $sum: 1 } } },
    ]);
    const slotCounts = {};
    bookedOrders.forEach((b) => {
      if (b._id) slotCounts[b._id] = b.count;
    });

    const slots = [];
    let fastestMarked = false;
    let curStart = earliestAllowedStart;

    while (curStart + slotInterval <= latestAllowedEnd) {
      const curEnd = curStart + slotInterval;
      const label = `${formatMinTo12h(curStart)} - ${formatMinTo12h(curEnd)}`;
      const isPast = isToday && curStart < currentMin + minLeadMinutes;
      const bookedCount = slotCounts[label] || 0;
      const isFull = bookedCount >= MAX_ORDERS_PER_SLOT;
      const disabled = isPast || isFull;
      const isFastest = !disabled && !fastestMarked;
      if (isFastest) fastestMarked = true;

      slots.push({
        startMinutes: curStart,
        endMinutes: curEnd,
        label,
        startTime: formatMinTo12h(curStart),
        endTime: formatMinTo12h(curEnd),
        category: getCategory(curStart),
        isFastest,
        isFull,
        bookedCount,
        maxCapacity: MAX_ORDERS_PER_SLOT,
        disabled,
        reason: isPast
          ? `Requires at least ${minLeadMinutes} mins advance scheduling`
          : isFull
            ? "Slot full"
            : null,
      });

      curStart += slotInterval;
    }

    const firstAvailable = slots.find((s) => !s.disabled);

    return res.status(200).json({
      success: true,
      shopId: shop._id,
      openTimeFormatted: formatMinTo12h(openMin),
      closeTimeFormatted: formatMinTo12h(rawCloseMin),
      earliestOneHourTime: firstAvailable
        ? firstAvailable.startTime
        : formatMinTo12h(earliestAllowedStart),
      minLeadMinutes,
      slots,
      hasAvailableSlots: slots.some((s) => !s.disabled),
    });
  } catch (error) {
    console.error("getScheduleSlots error:", error.message);
    return res.status(500).json({
      success: false,
      message: isProduction() ? "Failed to load schedule slots" : error.message,
    });
  }
};
