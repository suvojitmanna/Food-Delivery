import Order from "../models/order.model.js";
import Shop from "../models/shop.model.js";
import Item from "../models/item.model.js";
import User from "../models/user.model.js";
import DeliverAssignment from "../models/deliveryAssignment.model.js";
import Coupon from "../models/coupon.model.js";
import DeliveryAddress from "../models/address.model.js";
import PlatformSettings from "../models/platformSettings.model.js";
import mongoose from "mongoose";
import { sendDeliveryOtpMail } from "../utils/mail.js";
import { getGlobalPlatformSettings, validateCodAvailability } from "../../../shared/utils/platformSettings.js";
import {
  evaluateShopGoldBenefits,
  isUserGoldActive,
  sanitizeUserGold,
} from "../../../shared/utils/goldMembership.js";
import {
  emitItemStockUpdates,
  reserveOrderItemsStock,
  restoreOrderItemsStock,
} from "../../../shared/utils/itemStock.js";
import {
  DEFAULT_PLATFORM_FEE,
  calculateDistanceFromOrderDocs,
  calculateOrderSettlement,
  resolveItemPackingFeePerUnit,
  roundCurrency,
} from "../../../shared/utils/moneyDistribution.js";
import dotenv from "dotenv";
import Razorpay from "razorpay";
import crypto from "crypto";

dotenv.config();

const instance = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

const parseTimeToMinutes = (timeStr = "09:00") => {
  if (!timeStr) return 540;
  const isPM = /pm/i.test(timeStr);
  const isAM = /am/i.test(timeStr);
  const clean = timeStr.replace(/(am|pm)/i, "").trim();
  const parts = clean.split(":").map(Number);
  let h = parts[0] || 0;
  const m = parts[1] || 0;
  if (isPM && h < 12) h += 12;
  if (isAM && h === 12) h = 0;
  return h * 60 + m;
};

const isShopCurrentlyOpen = (shop) => {
  if (!shop || shop.isOpen === false) return false;
  const openMins = parseTimeToMinutes(shop.openTime || "09:00");
  const closeMins = parseTimeToMinutes(shop.closeTime || "22:00");
  const now = new Date();
  const currentMins = now.getHours() * 60 + now.getMinutes();
  if (openMins < closeMins) {
    return currentMins >= openMins && currentMins < closeMins;
  } else {
    return currentMins >= openMins || currentMins < closeMins;
  }
};

const creditUserGoldSavingsIfEligible = async (order, io) => {
  if (!order || !order.isGoldOrder) return null;
  const totalSavedNow =
    Math.max(0, Number(order.goldDeliverySaved || 0)) +
    Math.max(0, Number(order.goldDiscount || 0));

  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, goldSavingsCredited: { $ne: true } },
    { $set: { goldSavingsCredited: true } },
    { returnDocument: "after" }
  );
  if (!claimed) return null;

  const updatedUser = await User.findByIdAndUpdate(
    order.user?._id || order.user,
    {
      $inc: {
        "goldMembership.totalSaved": totalSavedNow,
        "goldMembership.goldOrdersCount": 1,
      },
    },
    { returnDocument: "after" }
  ).select("-password");

  if (io && updatedUser) {
    const uid = updatedUser._id.toString();
    const payload = {
      userId: uid,
      goldMembership: updatedUser.goldMembership,
      membership: sanitizeUserGold(updatedUser),
    };
    io.to(uid).emit("gold-membership-updated", payload);
    io.to(`user_${uid}`).emit("gold-membership-updated", payload);
  }
  return updatedUser;
};

export const getPaymentSettings = async (req, res) => {
  try {
    const platformSettings = await getGlobalPlatformSettings(PlatformSettings);
    return res.status(200).json({
      success: true,
      platformSettings,
    });
  } catch (error) {
    console.error("Get Payment Settings Error:", error);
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
      couponDiscount,
      couponCode,
      isScheduled,
      scheduledDate,
      scheduledTimeSlot,
      scheduledDeliveryTime,
      scheduleNotes,
    } = req.body;
    if (!cartItems || cartItems.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Cart is empty",
      });
    }
    if (!deliveryAddress) {
      return res.status(400).json({
        success: false,
        message: "Please select a delivery address",
      });
    }
    const groupedItems = {};
    cartItems.forEach((item) => {
      const shopId = item.shop;

      if (!groupedItems[shopId]) {
        groupedItems[shopId] = [];
      }
      groupedItems[shopId].push(item);
    });

    if (isScheduled) {
      if (!scheduledDate || !scheduledTimeSlot) {
        return res.status(400).json({
          success: false,
          message: "Please specify both a delivery date and a time slot for scheduled orders.",
        });
      }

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
          parts.forEach((p) => { map[p.type] = p.value; });
          const h = parseInt(map.hour, 10) || 0;
          const m = parseInt(map.minute, 10) || 0;
          const dateStr = `${map.year}-${map.month}-${map.day}`;
          return { dateStr, currentMin: h * 60 + m };
        } catch {
          const h = now.getHours();
          const m = now.getMinutes();
          const dateStr = now.toISOString().split("T")[0];
          return { dateStr, currentMin: h * 60 + m };
        }
      };

      const { dateStr: todayDateStr, currentMin } = getISTNow();
      const targetDateStr = req.body.scheduledDateStr;

      if (targetDateStr && targetDateStr < todayDateStr) {
        return res.status(400).json({
          success: false,
          message: "The selected delivery date has already passed. Please select an available delivery slot.",
        });
      }

      const isToday =
        scheduledDate?.toLowerCase() === "today" ||
        !targetDateStr ||
        targetDateStr === todayDateStr;

      for (const shopId of Object.keys(groupedItems)) {
        const targetShop = await Shop.findById(shopId);
        if (targetShop) {
          const openStr = targetShop.openTime || "09:00";
          const closeStr = targetShop.closeTime || "22:00";

          const openMin = parseTimeToMinutes(openStr);
          const rawCloseMin = parseTimeToMinutes(closeStr);
          const isOvernight = rawCloseMin <= openMin;
          const effectiveCloseMin = isOvernight ? rawCloseMin + 1440 : rawCloseMin;

          const earliestAllowedMin = openMin + 30;
          const latestAllowedMin = effectiveCloseMin - 30;
          const dynamicLeadMinutes = Math.max(60, (Number(targetShop.deliveryTime) || 30) + 30);

          const times = scheduledTimeSlot.split("-").map((s) => s.trim());
          if (times.length >= 2) {
            const formatMinTo12h = (totalMins) => {
              const normalized = ((totalMins % 1440) + 1440) % 1440;
              const h24 = Math.floor(normalized / 60);
              const mins = normalized % 60;
              const period = h24 >= 12 ? "PM" : "AM";
              const h12 = h24 % 12 || 12;
              return `${h12.toString().padStart(2, "0")}:${mins.toString().padStart(2, "0")} ${period}`;
            };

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
    }

    const allCartItemIds = [
      ...new Set(
        cartItems
          .map((it) => (it.item || it._id)?.toString())
          .filter((id) => Boolean(id) && mongoose.Types.ObjectId.isValid(id))
      ),
    ];
    const [dbItems, deliveryAddressDoc, customerDoc, platformSettings] = await Promise.all([
      allCartItemIds.length > 0 ? Item.find({ _id: { $in: allCartItemIds } }) : [],
      mongoose.Types.ObjectId.isValid(deliveryAddress)
        ? DeliveryAddress.findById(deliveryAddress)
        : null,
      User.findById(req.userId).select("-password"),
      getGlobalPlatformSettings(PlatformSettings),
    ]);
    const dbItemMap = new Map(dbItems.map((it) => [it._id.toString(), it]));
    const goldConfig = platformSettings?.goldConfig;
    const customerGoldActive = Boolean(
      goldConfig?.enabled !== false && isUserGoldActive(customerDoc)
    );

    const groupedShopIds = Object.keys(groupedItems);
    const shopDocs = await Shop.find({ _id: { $in: groupedShopIds } }).populate("owner");
    const shopDocMap = new Map(shopDocs.map((s) => [s._id.toString(), s]));

    if (paymentMethod === "cod") {
      const codCheck = await validateCodAvailability(
        PlatformSettings,
        groupedShopIds.map((id) => shopDocMap.get(id)).filter(Boolean)
      );
      if (!codCheck.allowed) {
        return res.status(400).json({
          success: false,
          code: codCheck.code,
          message: codCheck.message,
        });
      }
    }

    const shopOrders = await Promise.all(
      groupedShopIds.map(async (shopId) => {
        const shop = shopDocMap.get(shopId) || (await Shop.findById(shopId).populate("owner"));
        if (!shop) {
          throw new Error("Shop not found");
        }
        if (["draft", "under_review", "rejected"].includes(shop.onboardingStatus)) {
          throw new Error(`"${shop.name}" is pending admin verification and is not live yet.`);
        }
        if (!isScheduled && !isShopCurrentlyOpen(shop)) {
          throw new Error(`"${shop.name}" is currently closed and not accepting instant orders. (Operating hours: ${shop.openTime || "09:00"} – ${shop.closeTime || "22:00"}).`);
        }
        const items = groupedItems[shopId];
        let subtotal = 0;
        let shopPackingFee = 0;
        let shopGstRaw = 0;

        const mappedItems = items.map((item) => {
          const itemIdStr = (item.item || item._id)?.toString();
          const dbItem = itemIdStr ? dbItemMap.get(itemIdStr) : null;
          const unitPrice = dbItem ? Number(dbItem.price) : Number(item.price);
          const qty = Math.max(1, Number(item.quantity) || 1);
          const gstRate = dbItem
            ? Math.max(0, Number(dbItem.gst) || 0)
            : Math.max(0, Number(item.gst) || 0);
          const packingFeePerUnit = resolveItemPackingFeePerUnit(dbItem || item);
          const packingFeeTotal = roundCurrency(packingFeePerUnit * qty);

          subtotal += unitPrice * qty;
          shopPackingFee += packingFeeTotal;
          shopGstRaw += (unitPrice * qty * gstRate) / 100;

          return {
            item: item.item || item._id,
            name: dbItem?.name || item.name,
            image: dbItem?.image || item.image,
            price: unitPrice,
            quantity: qty,
            gstRate,
            packingFeePerUnit,
            packingFeeTotal,
          };
        });

        const distanceKm = calculateDistanceFromOrderDocs(shop, deliveryAddressDoc);
        const goldPerks = evaluateShopGoldBenefits({
          user: customerDoc,
          shop,
          subtotal,
          distanceKm,
          goldConfig,
        });

        return {
          shop: shop._id,
          owner: shop.owner._id,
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
          scheduledDeliveryTime: scheduledDeliveryTime ? new Date(scheduledDeliveryTime) : null,
          cookingInstruction: (cookingInstruction || "").trim(),
          items: mappedItems,
          _shopCommissionRate:
            shop.commissionRate !== undefined && shop.commissionRate !== null
              ? Number(shop.commissionRate)
              : undefined,
        };
      }),
    );
    const itemTotal = shopOrders.reduce(
      (sum, shopOrder) => sum + Number(shopOrder.subtotal),
      0,
    );
    const packingFee = shopOrders.reduce(
      (sum, shopOrder) => sum + Number(shopOrder.packingFee || 0),
      0,
    );
    const gst = shopOrders.reduce(
      (sum, shopOrder) => sum + Number(shopOrder.gst || 0),
      0,
    );
    const deliveryFee = shopOrders.reduce(
      (sum, shopOrder) => sum + Number(shopOrder.deliveryFee || 0),
      0,
    );
    const goldDeliverySaved = shopOrders.reduce(
      (sum, shopOrder) => sum + Number(shopOrder.goldDeliverySaved || 0),
      0,
    );
    const goldDiscount = shopOrders.reduce(
      (sum, shopOrder) => sum + Number(shopOrder.goldDiscount || 0),
      0,
    );
    const isGoldOrder = Boolean(
      customerGoldActive && (goldDeliverySaved > 0 || goldDiscount > 0 || goldConfig?.rushVipPriority !== false)
    );
    const isVipPriority = Boolean(
      customerGoldActive && goldConfig?.rushVipPriority !== false
    );
    const goldPlanName = isGoldOrder
      ? customerDoc?.goldMembership?.planName || "Vingo Gold"
      : "";
    const platformFee = DEFAULT_PLATFORM_FEE * Math.max(1, shopOrders.length);
    const tip = Math.max(0, Number(tipAmount || 0));
    const discount = Math.max(0, Number(couponDiscount || 0));

    let couponFundedBy = "none";
    if (discount > 0) {
      if (couponCode) {
        const couponDoc = await Coupon.findOne({
          code: couponCode.trim().toUpperCase(),
        }).select("creatorRole scope");
        if (
          couponDoc &&
          (couponDoc.creatorRole === "owner" || couponDoc.scope === "shop")
        ) {
          couponFundedBy = "owner";
        } else {
          couponFundedBy = "admin";
        }
      } else {
        couponFundedBy = "admin";
      }
    }

    const calculatedTotal = Math.max(
      0,
      roundCurrency(itemTotal + packingFee + gst + deliveryFee + platformFee + tip - discount - goldDiscount),
    );

    const settlementInput = {
      paymentMethod: paymentMethod || "cod",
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
    const { orderBreakdown, shopBreakdowns } = calculateOrderSettlement(settlementInput);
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
      couponCode: couponCode || "",
      couponFundedBy,
      isGoldOrder,
      isVipPriority,
      goldPlanName,
      goldDeliverySaved,
      goldDiscount,
      cookingInstruction: cookingInstruction || "",
      isScheduled: Boolean(isScheduled),
      scheduledDate: scheduledDate || null,
      scheduledTimeSlot: scheduledTimeSlot || null,
      scheduledDeliveryTime: scheduledDeliveryTime ? new Date(scheduledDeliveryTime) : null,
      scheduleNotes: scheduleNotes || "",
      totalAmount: calculatedTotal,
      settlementBreakdown: orderBreakdown,
      shopOrders: finalizedShopOrders,
    };
    if (paymentMethod === "cod") {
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

      if (couponCode) {
        await Coupon.findOneAndUpdate(
          { code: couponCode.trim().toUpperCase() },
          {
            $inc: { usedCount: 1 },
            $push: {
              usedBy: {
                user: req.userId,
                order: createdOrder._id,
                usedAt: new Date(),
              },
            },
          }
        );
      }

      const order = await Order.findById(createdOrder._id)
        .populate("deliveryAddress")
        .populate("shopOrders.shop")
        .populate("shopOrders.owner", "fullName socketId")
        .populate("user", "fullName email mobile profilePic");

      const io = req.app.get("io");
      await creditUserGoldSavingsIfEligible(createdOrder, io);
      emitItemStockUpdates(io, stockResult.updatedItems);
      if (io) {
        order.shopOrders.forEach((shopOrder) => {
          const ownerSocketId = shopOrder.owner?.socketId;
          const ownerId = (shopOrder.owner?._id || shopOrder.owner)?.toString();
          const orderPayload = {
            _id: order._id,
            paymentMethod: order.paymentMethod,
            paymentStatus: order.paymentStatus,
            orderStatus: order.orderStatus,
            itemTotal: order.itemTotal,
            deliveryFee: order.deliveryFee,
            platformFee: order.platformFee,
            gst: order.gst,
            packingFee: order.packingFee,
            tipAmount: order.tipAmount,
            couponDiscount: order.couponDiscount,
            couponCode: order.couponCode,
            isGoldOrder: order.isGoldOrder,
            isVipPriority: order.isVipPriority,
            goldPlanName: order.goldPlanName,
            goldDeliverySaved: order.goldDeliverySaved,
            goldDiscount: order.goldDiscount,
            totalAmount: order.totalAmount,
            user: order.user,
            deliveryAddress: order.deliveryAddress,
            isScheduled: order.isScheduled,
            scheduledDate: order.scheduledDate,
            scheduledTimeSlot: order.scheduledTimeSlot,
            scheduledDeliveryTime: order.scheduledDeliveryTime,
            scheduleNotes: order.scheduleNotes,
            cookingInstruction: order.cookingInstruction,
            createdAt: order.createdAt,
            shopOrders: [shopOrder],
          };

          const shopIdStr = (shopOrder.shop?._id || shopOrder.shop)?.toString();
          if (ownerSocketId) {
            io.to(ownerSocketId).emit("newOrder", orderPayload);
          }
          if (ownerId) {
            io.to(ownerId).emit("newOrder", orderPayload);
            io.to(`user_${ownerId}`).emit("newOrder", orderPayload);
          }
          if (shopIdStr) {
            io.to(`shop_${shopIdStr}`).emit("newOrder", orderPayload);
          }
        });
      }

      return res.status(201).json({
        success: true,
        paymentRequired: false,
        order,
        updatedStockItems: stockResult.updatedItems,
      });
    }

    if (paymentMethod === "online") {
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

      const razorpayOrder = await instance.orders.create({
        amount: Math.round(calculatedTotal * 100),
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
        .populate("shopOrders.owner");
      return res.status(201).json({
        success: true,
        paymentRequired: true,
        order,
        razorpay: {
          key: process.env.RAZORPAY_KEY_ID,
          orderId: razorpayOrder.id,
          amount: razorpayOrder.amount,
          currency: razorpayOrder.currency,
        },
      });
    }
    return res.status(400).json({
      success: false,
      message: "Invalid payment method",
    });
  } catch (error) {
    console.error("Place order error:", error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

export const createRazorpayOrderForExisting = async (req, res) => {
  try {
    const { orderId } = req.params;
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

    const amountInPaise = Math.round(Number(order.totalAmount) * 100);
    const razorpayOrder = await instance.orders.create({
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
      order,
    });
  } catch (error) {
    console.error("Create Razorpay order for existing error:", error);
    return res.status(500).json({
      success: false,
      message: error.message,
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
    } = req.body;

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
    if (order.razorpayOrderId !== razorpay_order_id) {
      return res.status(400).json({
        success: false,
        message: "Razorpay order mismatch",
      });
    }
    const generatedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(order.razorpayOrderId + "|" + razorpay_payment_id)
      .digest("hex");

    if (generatedSignature !== razorpay_signature) {
      return res.status(400).json({
        success: false,
        message: "Payment verification failed",
      });
    }

    const wasPaymentPending = order.orderStatus === "payment_pending";

    let deductedStockItems = [];
    if (!order.stockDeducted) {
      const claimed = await Order.findOneAndUpdate(
        { _id: order._id, stockDeducted: { $ne: true } },
        { $set: { stockDeducted: true } },
        { returnDocument: "after" }
      );
      if (claimed) {
        const stockResult = await reserveOrderItemsStock(
          Item,
          order.shopOrders,
          { deduct: true, strictStock: false }
        );
        deductedStockItems = stockResult.updatedItems || [];
        order.stockDeducted = true;
      }
    }

    order.paymentMethod = "online";
    order.paymentStatus = "paid";
    order.payment = true;
    if (wasPaymentPending) {
      order.orderStatus = "pending";
    }
    order.razorpayPaymentId = razorpay_payment_id;
    order.razorpaySignature = razorpay_signature;

    await order.save();

    if (order.couponCode) {
      await Coupon.findOneAndUpdate(
        { code: order.couponCode.trim().toUpperCase() },
        {
          $inc: { usedCount: 1 },
          $push: {
            usedBy: {
              user: req.userId,
              order: order._id,
              usedAt: new Date(),
            },
          },
        }
      );
    }
    const populatedOrder = await Order.findById(order._id)
      .populate("deliveryAddress")
      .populate("shopOrders.shop")
      .populate("shopOrders.owner")
      .populate("user", "fullName email mobile profilePic");

    const io = req.app.get("io");
    await creditUserGoldSavingsIfEligible(order, io);
    emitItemStockUpdates(io, deductedStockItems);
    if (io) {
      io.emit("orderPaymentUpdated", {
        orderId: populatedOrder._id.toString(),
        _id: populatedOrder._id.toString(),
        paymentMethod: "online",
        paymentStatus: "paid",
        payment: true,
      });

      populatedOrder.shopOrders.forEach((shopOrder) => {
        const ownerSocketId = shopOrder.owner?.socketId;
        const ownerId = (shopOrder.owner?._id || shopOrder.owner)?.toString();
        const orderPayload = {
          _id: populatedOrder._id,
          paymentMethod: populatedOrder.paymentMethod,
          paymentStatus: populatedOrder.paymentStatus,
          payment: populatedOrder.payment,
          orderStatus: populatedOrder.orderStatus,
          itemTotal: populatedOrder.itemTotal,
          deliveryFee: populatedOrder.deliveryFee,
          platformFee: populatedOrder.platformFee,
          gst: populatedOrder.gst,
          packingFee: populatedOrder.packingFee,
          tipAmount: populatedOrder.tipAmount,
          couponDiscount: populatedOrder.couponDiscount,
          couponCode: populatedOrder.couponCode,
          isGoldOrder: populatedOrder.isGoldOrder,
          isVipPriority: populatedOrder.isVipPriority,
          goldPlanName: populatedOrder.goldPlanName,
          goldDeliverySaved: populatedOrder.goldDeliverySaved,
          goldDiscount: populatedOrder.goldDiscount,
          totalAmount: populatedOrder.totalAmount,
          user: populatedOrder.user,
          deliveryAddress: populatedOrder.deliveryAddress,
          cookingInstruction: populatedOrder.cookingInstruction || shopOrder.cookingInstruction || "",
          isScheduled: populatedOrder.isScheduled,
          scheduledDate: populatedOrder.scheduledDate,
          scheduledTimeSlot: populatedOrder.scheduledTimeSlot,
          scheduledDeliveryTime: populatedOrder.scheduledDeliveryTime,
          scheduleNotes: populatedOrder.scheduleNotes,
          createdAt: populatedOrder.createdAt,
          shopOrders: [shopOrder],
        };

        if (wasPaymentPending) {
          const shopIdStr = (shopOrder.shop?._id || shopOrder.shop)?.toString();
          if (ownerSocketId) {
            io.to(ownerSocketId).emit("newOrder", orderPayload);
          }
          if (ownerId) {
            io.to(ownerId).emit("newOrder", orderPayload);
            io.to(`user_${ownerId}`).emit("newOrder", orderPayload);
          }
          if (shopIdStr) {
            io.to(`shop_${shopIdStr}`).emit("newOrder", orderPayload);
          }
        } else {
          const shopIdStr = (shopOrder.shop?._id || shopOrder.shop)?.toString();
          if (ownerSocketId) {
            io.to(ownerSocketId).emit("orderPaymentUpdated", orderPayload);
          }
          if (ownerId) {
            io.to(ownerId).emit("orderPaymentUpdated", orderPayload);
            io.to(`user_${ownerId}`).emit("orderPaymentUpdated", orderPayload);
          }
          if (shopIdStr) {
            io.to(`shop_${shopIdStr}`).emit("orderPaymentUpdated", orderPayload);
          }
        }
      });

      try {
        const assignment = await DeliverAssignment.findOne({
          order: order._id,
          status: { $in: ["assigned", "accepted", "picked_up"] },
        });
        if (assignment && assignment.assignedTo) {
          const deliveryBoyUser = await User.findById(assignment.assignedTo).select("socketId");
          if (deliveryBoyUser?.socketId) {
            io.to(deliveryBoyUser.socketId).emit("orderPaymentUpdated", {
              orderId: order._id.toString(),
              paymentMethod: "online",
              paymentStatus: "paid",
              payment: true,
            });
          }
        }
      } catch (assignErr) {
        console.error("Assignment notify error:", assignErr);
      }
    }
    return res.status(200).json({
      success: true,
      message: "Payment verified successfully",
      order: populatedOrder,
      updatedStockItems: deductedStockItems,
    });
  } catch (error) {
    console.error("Razorpay verification error:", error);

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

export const paymentFailed = async (req, res) => {
  try {
    const { orderId } = req.body;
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
      message: "Online payment attempt cancelled. Order remains active as Cash on Delivery.",
    });
  } catch (error) {
    console.error("Payment failed error:", error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

const restoreCancelledOrderStock = async (order, io) => {
  if (!order?.stockDeducted || order?.stockRestored) return;
  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, stockDeducted: true, stockRestored: { $ne: true } },
    { $set: { stockRestored: true } },
    { returnDocument: "after" }
  );
  if (!claimed) return;

  const unRestoredShopOrders = (order.shopOrders || []).filter(
    (so) => !so.stockRestored
  );
  const restoredItems = await restoreOrderItemsStock(Item, unRestoredShopOrders);
  (order.shopOrders || []).forEach((so) => {
    so.stockRestored = true;
  });
  order.stockRestored = true;
  await order.save();
  emitItemStockUpdates(io, restoredItems);
};

export const cancelOrder = async (req, res) => {
  try {
    const { orderId } = req.params;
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
        message: "Unauthorized",
      });
    }
    if (order.orderStatus === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "Order already cancelled",
      });
    }
    const io = req.app.get("io");
    if (order.paymentMethod === "cod") {
      order.orderStatus = "cancelled";
      order.shopOrders.forEach((shopOrder) => {
        shopOrder.status = "cancelled";
      });

      await order.save();
      await restoreCancelledOrderStock(order, io);
      const populatedOrder = await Order.findById(order._id)
        .populate("deliveryAddress")
        .populate("shopOrders.shop")
        .populate("shopOrders.owner", "fullName socketId")
        .populate("shopOrders.assignDeliveryBoy", "fullName socketId")
        .populate("user", "fullName email mobile profilePic");

      const assignments = await DeliverAssignment.find({
        order: order._id,
        status: {
          $in: ["broadcasted", "assigned", "picked"],
        },
      });

      for (const assignment of assignments) {
        assignment.status = "cancelled";
        await assignment.save();
        if (io && assignment.assignedTo) {
          const deliveryBoy = await User.findById(assignment.assignedTo).select(
            "socketId",
          );
          if (deliveryBoy?.socketId) {
            io.to(deliveryBoy.socketId).emit("order-cancelled", {
              orderId: order._id.toString(),
              assignmentId: assignment._id.toString(),
              shopOrderId: assignment.shopOrderId?.toString(),
              status: "cancelled",
            });
          }
        }
        if (io && assignment.broadcastedTo?.length) {
          const deliveryBoys = await User.find({
            _id: {
              $in: assignment.broadcastedTo,
            },
          }).select("socketId");
          deliveryBoys.forEach((boy) => {
            if (boy.socketId) {
              io.to(boy.socketId).emit("order-cancelled", {
                orderId: order._id.toString(),
                assignmentId: assignment._id.toString(),
                shopOrderId: assignment.shopOrderId?.toString(),
                status: "cancelled",
              });
            }
          });
        }
      }
      if (io) {
        io.to(`order_${order._id}`).emit("order-cancelled", {
          orderId: order._id.toString(),
          status: "cancelled",
        });
        populatedOrder.shopOrders.forEach((shopOrder) => {
          const ownerSocketId = shopOrder.owner?.socketId;
          const ownerId = (shopOrder.owner?._id || shopOrder.owner)?.toString();
          const shopIdStr = (shopOrder.shop?._id || shopOrder.shop)?.toString();
          const cancelPayload = {
            orderId: populatedOrder._id.toString(),
            shopId: shopIdStr,
            status: "cancelled",
            order: populatedOrder,
          };
          if (ownerSocketId) {
            io.to(ownerSocketId).emit("order-cancelled", cancelPayload);
          }
          if (ownerId) {
            io.to(ownerId).emit("order-cancelled", cancelPayload);
            io.to(`user_${ownerId}`).emit("order-cancelled", cancelPayload);
          }
          if (shopIdStr) {
            io.to(`shop_${shopIdStr}`).emit("order-cancelled", cancelPayload);
          }
        });
      }
      return res.status(200).json({
        success: true,
        message: "Order cancelled successfully",
        order: populatedOrder,
      });
    }
    if (order.paymentMethod === "online") {
      if (order.paymentStatus !== "paid") {
        return res.status(400).json({
          success: false,
          message: "Payment is not completed",
        });
      }
      if (!order.razorpayPaymentId) {
        return res.status(400).json({
          success: false,
          message: "Razorpay payment ID not found",
        });
      }
      if (order.refundStatus === "processed") {
        return res.status(200).json({
          success: true,
          message: "Order already cancelled and refunded.",
          order,
        });
      }
      const refunds = await instance.payments.fetchMultipleRefund(
        order.razorpayPaymentId,
      );
      const existingRefund = refunds.items?.find(
        (refund) =>
          refund.status === "processed" || refund.status === "pending",
      );
      if (existingRefund) {
        order.orderStatus = "cancelled";
        order.paymentStatus = "refunded";
        order.payment = false;
        order.refundStatus =
          existingRefund.status === "processed" ? "processed" : "pending";
        order.refundId = existingRefund.id;
        order.refundedAmount = existingRefund.amount / 100;
        order.shopOrders.forEach((shopOrder) => {
          shopOrder.status = "cancelled";
        });
        await order.save();
        await restoreCancelledOrderStock(order, io);
        const assignments = await DeliverAssignment.find({
          order: order._id,
          status: {
            $in: ["broadcasted", "assigned", "picked"],
          },
        });

        for (const assignment of assignments) {
          assignment.status = "cancelled";
          await assignment.save();

          if (io && assignment.broadcastedTo?.length) {
            const deliveryBoys = await User.find({
              _id: {
                $in: assignment.broadcastedTo,
              },
            }).select("socketId");

            deliveryBoys.forEach((boy) => {
              if (boy.socketId) {
                io.to(boy.socketId).emit("order-cancelled", {
                  orderId: order._id.toString(),
                  assignmentId: assignment._id.toString(),
                  shopOrderId: assignment.shopOrderId?.toString(),
                  status: "cancelled",
                });
              }
            });
          }
        }
        const populatedOrder = await Order.findById(order._id)
          .populate("deliveryAddress")
          .populate("shopOrders.shop")
          .populate("shopOrders.owner", "fullName socketId")
          .populate("user", "fullName email mobile profilePic");
        if (io) {
          io.to(`order_${order._id}`).emit("order-cancelled", {
            orderId: order._id.toString(),
            status: "cancelled",
          });
          populatedOrder.shopOrders.forEach((shopOrder) => {
            const ownerSocketId = shopOrder.owner?.socketId;
            const ownerId = (shopOrder.owner?._id || shopOrder.owner)?.toString();
            const shopIdStr = (shopOrder.shop?._id || shopOrder.shop)?.toString();
            const cancelPayload = {
              orderId: populatedOrder._id.toString(),
              shopId: shopIdStr,
              status: "cancelled",
              order: populatedOrder,
            };
            if (ownerSocketId) {
              io.to(ownerSocketId).emit("order-cancelled", cancelPayload);
            }
            if (ownerId) {
              io.to(ownerId).emit("order-cancelled", cancelPayload);
              io.to(`user_${ownerId}`).emit("order-cancelled", cancelPayload);
            }
            if (shopIdStr) {
              io.to(`shop_${shopIdStr}`).emit("order-cancelled", cancelPayload);
            }
          });
        }

        return res.status(200).json({
          success: true,
          message: "Order cancelled. Refund already processed.",
          order: populatedOrder,
        });
      }
      const refund = await instance.payments.refund(order.razorpayPaymentId, {
        amount: Math.round(order.totalAmount * 100),
        notes: {
          orderId: order._id.toString(),
          reason: "Customer cancelled order",
        },
      });
      order.orderStatus = "cancelled";
      order.paymentStatus = "refunded";
      order.payment = false;
      order.refundStatus =
        refund.status === "processed" ? "processed" : "pending";
      order.refundId = refund.id;
      order.refundedAmount = refund.amount / 100;
      order.shopOrders.forEach((shopOrder) => {
        shopOrder.status = "cancelled";
      });

      await order.save();
      await restoreCancelledOrderStock(order, io);
      const assignments = await DeliverAssignment.find({
        order: order._id,
        status: {
          $in: ["broadcasted", "assigned", "picked"],
        },
      });

      for (const assignment of assignments) {
        assignment.status = "cancelled";
        await assignment.save();
        if (io && assignment.broadcastedTo?.length) {
          const deliveryBoys = await User.find({
            _id: {
              $in: assignment.broadcastedTo,
            },
          }).select("socketId");

          deliveryBoys.forEach((boy) => {
            if (boy.socketId) {
              io.to(boy.socketId).emit("order-cancelled", {
                orderId: order._id.toString(),
                assignmentId: assignment._id.toString(),
                shopOrderId: assignment.shopOrderId?.toString(),
                status: "cancelled",
              });
            }
          });
        }

        if (io && assignment.assignedTo) {
          const deliveryBoy = await User.findById(assignment.assignedTo).select(
            "socketId",
          );

          if (deliveryBoy?.socketId) {
            io.to(deliveryBoy.socketId).emit("order-cancelled", {
              orderId: order._id.toString(),
              assignmentId: assignment._id.toString(),
              shopOrderId: assignment.shopOrderId?.toString(),
              status: "cancelled",
            });
          }
        }
      }
      const populatedOrder = await Order.findById(order._id)
        .populate("deliveryAddress")
        .populate("shopOrders.shop")
        .populate("shopOrders.owner", "fullName socketId")
        .populate("user", "fullName email mobile profilePic");
      if (io) {
        io.to(`order_${order._id}`).emit("order-cancelled", {
          orderId: order._id.toString(),
          status: "cancelled",
        });
        populatedOrder.shopOrders.forEach((shopOrder) => {
          const ownerSocketId = shopOrder.owner?.socketId;
          const ownerId = (shopOrder.owner?._id || shopOrder.owner)?.toString();
          const shopIdStr = (shopOrder.shop?._id || shopOrder.shop)?.toString();
          const cancelPayload = {
            orderId: populatedOrder._id.toString(),
            shopId: shopIdStr,
            status: "cancelled",
            order: populatedOrder,
          };
          if (ownerSocketId) {
            io.to(ownerSocketId).emit("order-cancelled", cancelPayload);
          }
          if (ownerId) {
            io.to(ownerId).emit("order-cancelled", cancelPayload);
            io.to(`user_${ownerId}`).emit("order-cancelled", cancelPayload);
          }
          if (shopIdStr) {
            io.to(`shop_${shopIdStr}`).emit("order-cancelled", cancelPayload);
          }
        });
      }
      return res.status(200).json({
        success: true,
        message: "Order cancelled and refund initiated successfully.",
        order: populatedOrder,
      });
    }

    return res.status(400).json({
      success: false,
      message: "Invalid payment method",
    });
  } catch (error) {
    console.error("Cancel order / refund error:", error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

export const getPlaceOrder = async (req, res) => {
  try {
    const user = await User.findById(req.userId).select("role");
    let orders = [];
    let filteredOrders = [];
    if (user.role === "user") {
      orders = await Order.find({ user: req.userId })
        .populate("deliveryAddress")
        .populate("shopOrders.shop", "name image address location")
        .populate("shopOrders.owner", "fullName name email mobile profilePic")
        .populate("shopOrders.assignDeliveryBoy", "fullName email mobile profilePic location vehicleNumber")
        .populate({
          path: "shopOrders.assignment",
          populate: [
            { path: "broadcastedTo", select: "fullName email mobile location profilePic vehicleNumber" },
            { path: "assignedTo", select: "fullName email mobile location profilePic vehicleNumber" },
          ],
        })
        .sort({ createdAt: -1 });
      filteredOrders = orders;
    } else {
      orders = await Order.find({
        "shopOrders.owner": req.userId,
      })
        .populate("deliveryAddress")
        .populate("shopOrders.shop", "name image address location")
        .populate("shopOrders.owner", "fullName email mobile profilePic")
        .populate("shopOrders.assignDeliveryBoy", "fullName email mobile profilePic location vehicleNumber")
        .populate({
          path: "shopOrders.assignment",
          populate: [
            { path: "broadcastedTo", select: "fullName email mobile location profilePic vehicleNumber" },
            { path: "assignedTo", select: "fullName email mobile location profilePic vehicleNumber" },
          ],
        })
        .populate("user", "fullName email mobile profilePic")
        .sort({ createdAt: -1 });

      filteredOrders = orders.map((order) => ({
        _id: order._id,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        user: order.user,
        deliveryAddress: order.deliveryAddress,
        itemTotal: order.itemTotal,
        deliveryFee: order.deliveryFee,
        platformFee: order.platformFee,
        gst: order.gst,
        packingFee: order.packingFee,
        tipAmount: order.tipAmount,
        couponDiscount: order.couponDiscount,
        totalAmount: order.totalAmount,
        payment: order.payment,
        orderStatus: order.orderStatus,
        refundStatus: order.refundStatus,
        refundId: order.refundId,
        refundedAmount: order.refundedAmount,
        cookingInstruction: order.cookingInstruction,
        isScheduled: order.isScheduled,
        scheduledDate: order.scheduledDate,
        scheduledTimeSlot: order.scheduledTimeSlot,
        scheduledDeliveryTime: order.scheduledDeliveryTime,
        scheduleNotes: order.scheduleNotes,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
        shopOrders: order.shopOrders.filter((o) => {
          const ownerId = (o.owner?._id || o.owner)?.toString();
          return ownerId === req.userId.toString();
        }),
      }));
    }

    return res.status(200).json({
      success: true,
      totalOrders: filteredOrders.length,
      orders: filteredOrders,
    });
  } catch (error) {
    console.error("Get Orders Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch orders.",
      error: error.message,
    });
  }
};

export const deleteOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }
    if (order.user.toString() !== req.userId.toString()) {
      return res.status(403).json({
        success: false,
        message: "Unauthorized to delete this order",
      });
    }
    await Order.findByIdAndDelete(id);
    return res.status(200).json({
      success: true,
      message: "Order deleted successfully",
      orderId: id,
    });
  } catch (error) {
    console.error("Delete Order Error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

export const updateOrderStatus = async (req, res) => {
  try {
    const { orderId, shopId } = req.params;
    const { status } = req.body;
    const io = req.app.get("io");
    const order = await Order.findById(orderId)
      .populate("deliveryAddress")
      .populate("shopOrders.shop")
      .populate("user", "socketId");

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }
    const shopOrder = order.shopOrders.find(
      (o) => (o.shop?._id || o.shop)?.toString() === shopId?.toString(),
    );
    if (!shopOrder) {
      return res.status(404).json({
        success: false,
        message: "Shop order not found",
      });
    }
    const prevShopOrderStatus = shopOrder.status;
    shopOrder.status = status;
    if (req.body.prepTimeMinutes) {
      shopOrder.prepTimeMinutes = Number(req.body.prepTimeMinutes);
      shopOrder.estimatedReadyAt = new Date(Date.now() + Number(req.body.prepTimeMinutes) * 60 * 1000);
    }
    if (status === "cancelled") {
      order.orderStatus = "cancelled";
      if (
        prevShopOrderStatus !== "cancelled" &&
        order.stockDeducted &&
        !shopOrder.stockRestored
      ) {
        shopOrder.stockRestored = true;
        if (order.shopOrders.every((so) => so.stockRestored)) {
          order.stockRestored = true;
        }
        const restoredItems = await restoreOrderItemsStock(Item, [shopOrder]);
        emitItemStockUpdates(io, restoredItems);
      }
    } else if (status === "out for delivery" || status === "out_for_delivery") {
      order.orderStatus = "out for delivery";
    } else if (status === "accepted" || status === "confirmed") {
      order.orderStatus = "confirmed";
    } else if (status === "preparing" || status === "processing") {
      order.orderStatus = "preparing";
    } else if (status === "ready" || status === "picked" || status === "picked_up") {
      order.orderStatus = "ready";
    } else if (status === "delivered") {
      order.orderStatus = "delivered";
    }

    let deliveryBoyPayload = [];
    let assignment = null;

    if (status === "out for delivery" || status === "ready") {
      if (shopOrder.assignment) {
        assignment = await DeliverAssignment.findById(shopOrder.assignment)
          .populate("broadcastedTo", "fullName mobile email location profilePic vehicleNumber")
          .populate("assignedTo", "fullName mobile email location profilePic vehicleNumber");
      }
      if (!assignment) {
        assignment = await DeliverAssignment.findOne({
          order: order._id,
          shopOrderId: shopOrder._id,
        })
          .populate("broadcastedTo", "fullName mobile email location profilePic vehicleNumber")
          .populate("assignedTo", "fullName mobile email location profilePic vehicleNumber");
      }

      if (!assignment || assignment.status === "cancelled" || assignment.status === "expired") {
        const address = order.deliveryAddress || {};
        const shopLocation = shopOrder.shop?.location || {};
        const rawLng = address.longitude ?? address.location?.coordinates?.[0] ?? shopLocation.longitude;
        const rawLat = address.latitude ?? address.location?.coordinates?.[1] ?? shopLocation.latitude;
        const lng = Number(rawLng);
        const lat = Number(rawLat);

        let nearbyDeliveryBoys = [];
        if (!Number.isNaN(lng) && !Number.isNaN(lat) && (lng !== 0 || lat !== 0)) {
          try {
            nearbyDeliveryBoys = await User.find({
              role: "deliveryBoy",
              deliveryOnboardingStatus: "verified",
              isDutyOnline: { $ne: false },
              location: {
                $near: {
                  $geometry: {
                    type: "Point",
                    coordinates: [lng, lat],
                  },
                  $maxDistance: 25000,
                },
              },
            });
          } catch (geoErr) {
            console.warn("Geospatial delivery boy query failed, falling back to all:", geoErr.message);
          }
        }

        if (!nearbyDeliveryBoys || nearbyDeliveryBoys.length === 0) {
          nearbyDeliveryBoys = await User.find({
            role: "deliveryBoy",
            deliveryOnboardingStatus: "verified",
            isDutyOnline: { $ne: false },
          });
        }

        const nearbyIds = nearbyDeliveryBoys.map((boy) => boy._id);

        const busyAssignments = await DeliverAssignment.find({
          assignedTo: { $in: nearbyIds },
          status: { $in: ["assigned", "picked"] },
        }).select("assignedTo");

        const busyBoyIds = new Set(
          busyAssignments
            .filter((a) => a.assignedTo)
            .map((a) => a.assignedTo.toString()),
        );

        let availableBoys = nearbyDeliveryBoys.filter(
          (boy) => !busyBoyIds.has(boy._id.toString()),
        );
        if (availableBoys.length === 0 && nearbyDeliveryBoys.length > 0) {
          availableBoys = nearbyDeliveryBoys;
        }

        deliveryBoyPayload = availableBoys.map((boy) => ({
          _id: boy._id,
          id: boy._id,
          fullName: boy.fullName,
          mobile: boy.mobile,
          location: boy.location,
          profilePic: boy.profilePic,
          vehicleNumber: boy.vehicleNumber,
        }));

        assignment = await DeliverAssignment.create({
          order: order._id,
          shop: shopOrder.shop?._id || shopOrder.shop,
          shopOrderId: shopOrder._id,
          broadcastedTo: availableBoys.map((boy) => boy._id),
          status: "broadcasted",
        });

        shopOrder.assignment = assignment._id;
        shopOrder.assignDeliveryBoy = null;
        await order.save();

        if (io) {
          availableBoys.forEach((boy) => {
            const assignmentPayload = {
              sentTo: boy._id.toString(),
              assignmentId: assignment._id.toString(),
              orderId: order._id.toString(),
              orderStatus: order.orderStatus,
              paymentMethod: order.paymentMethod,
              paymentStatus: order.paymentStatus,
              totalAmount: order.totalAmount,
              shopOrderId: shopOrder._id.toString(),
              shop: {
                id: shopOrder.shop?._id?.toString(),
                name: shopOrder.shop?.name,
                image: shopOrder.shop?.image,
                location: shopOrder.shop?.location,
                address: shopOrder.shop?.address,
              },
              customer: {
                userId: order.user?._id?.toString(),
              },
              deliveryAddress: {
                receiverName: order.deliveryAddress?.receiverName,
                mobileNumber: order.deliveryAddress?.mobileNumber,
                latitude: order.deliveryAddress?.latitude,
                longitude: order.deliveryAddress?.longitude,
                city: order.deliveryAddress?.city,
                streetArea: order.deliveryAddress?.streetArea,
                landmark: order.deliveryAddress?.landmark,
              },
              items: shopOrder.items || [],
              subtotal: shopOrder.subtotal || 0,
              deliveryFee: shopOrder.deliveryFee || 0,
              shopOrderTotal: shopOrder.subtotal || 0,
              status: shopOrder.status,
              cookingInstruction: order.cookingInstruction,
              isScheduled: order.isScheduled,
              scheduledDate: order.scheduledDate,
              scheduledTimeSlot: order.scheduledTimeSlot,
              scheduledDeliveryTime: order.scheduledDeliveryTime,
              scheduleNotes: order.scheduleNotes,
              createdAt: order.createdAt,
            };

            if (boy.socketId) {
              io.to(boy.socketId).emit("newAssignment", assignmentPayload);
            }
            io.to(boy._id.toString()).emit("newAssignment", assignmentPayload);
          });
        }
      } else {
        deliveryBoyPayload = (assignment.broadcastedTo || []).map((boy) => ({
          _id: boy._id || boy,
          id: boy._id || boy,
          fullName: boy.fullName,
          mobile: boy.mobile,
          location: boy.location,
          profilePic: boy.profilePic,
          vehicleNumber: boy.vehicleNumber,
        }));
      }
    }

    await order.save();

    const populatedOrder = await Order.findById(order._id)
      .populate("deliveryAddress")
      .populate("shopOrders.shop")
      .populate("shopOrders.owner", "fullName email mobile socketId")
      .populate("shopOrders.assignDeliveryBoy", "fullName email mobile location profilePic vehicleNumber socketId")
      .populate({
        path: "shopOrders.assignment",
        populate: [
          { path: "broadcastedTo", select: "fullName email mobile location profilePic vehicleNumber" },
          { path: "assignedTo", select: "fullName email mobile location profilePic vehicleNumber" },
        ],
      })
      .populate("user", "fullName email mobile profilePic socketId");

    const updatedShopOrder = populatedOrder.shopOrders.find(
      (o) => (o.shop?._id || o.shop)?.toString() === shopId?.toString(),
    );

    if (io && populatedOrder) {
      populatedOrder.shopOrders.forEach((so) => {
        const userSocketId = populatedOrder.user?.socketId;
        const userId = populatedOrder.user?._id?.toString();
        const statusPayload = {
          orderId: populatedOrder._id.toString(),
          shopId: so.shop?._id?.toString(),
          status: so.status,
          orderStatus: populatedOrder.orderStatus,
          userId: userId,
          assignDeliveryBoy: so.assignDeliveryBoy,
          assignment: so.assignment,
        };

        if (userSocketId) {
          io.to(userSocketId).emit("update-status", statusPayload);
        }
        if (userId) {
          io.to(userId).emit("update-status", statusPayload);
        }
        io.to(`order_${populatedOrder._id}`).emit("update-status", statusPayload);

        const ownerSocketId = so.owner?.socketId;
        const ownerId = (so.owner?._id || so.owner)?.toString();
        const shopIdStr = (so.shop?._id || so.shop)?.toString();
        if (ownerSocketId) {
          io.to(ownerSocketId).emit("update-status", statusPayload);
        }
        if (ownerId) {
          io.to(ownerId).emit("update-status", statusPayload);
          io.to(`user_${ownerId}`).emit("update-status", statusPayload);
        }
        if (shopIdStr) {
          io.to(`shop_${shopIdStr}`).emit("update-status", statusPayload);
        }
        if (so.status === "cancelled") {
          const cancelPayload = {
            orderId: populatedOrder._id.toString(),
            shopId: shopIdStr,
            status: "cancelled",
            order: populatedOrder,
          };
          if (ownerSocketId) io.to(ownerSocketId).emit("order-cancelled", cancelPayload);
          if (ownerId) {
            io.to(ownerId).emit("order-cancelled", cancelPayload);
            io.to(`user_${ownerId}`).emit("order-cancelled", cancelPayload);
          }
          if (shopIdStr) io.to(`shop_${shopIdStr}`).emit("order-cancelled", cancelPayload);
        }
      });
    }

    return res.status(200).json({
      success: true,
      message: "Order status updated successfully",
      shopOrder: updatedShopOrder,
      assignDeliveryBoy: updatedShopOrder?.assignDeliveryBoy || updatedShopOrder?.assignment?.assignedTo || null,
      assignment: updatedShopOrder?.assignment || assignment,
      availableBoys: deliveryBoyPayload,
    });
  } catch (error) {
    console.error("Update Order Status Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

export const getAssignment = async (req, res) => {
  try {
    const { assignmentId } = req.params;

    const assignment = await DeliverAssignment.findById(assignmentId)
      .populate("broadcastedTo", "fullName mobile location")
      .populate("assignedTo", "fullName mobile location");

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: "Assignment not found",
      });
    }

    return res.status(200).json({
      success: true,
      assignment,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

export const getDeliveryAssignment = async (req, res) => {
  try {
    const deliveryBoyId = req.userId;

    const assignments = await DeliverAssignment.find({
      broadcastedTo: deliveryBoyId,
      status: "broadcasted",
    })
      .populate({
        path: "order",
        populate: {
          path: "deliveryAddress",
        },
      })
      .populate("shop");

    const formatted = assignments.map((assignment) => {
      const shopOrder = assignment.order?.shopOrders?.find(
        (so) => so._id.toString() === assignment.shopOrderId.toString(),
      );

      return {
        assignmentId: assignment._id.toString(),
        orderId: assignment.order?._id?.toString(),
        broadcastedTo: assignment.broadcastedTo,
        assignedTo: assignment.assignedTo || null,
        status: assignment.status,
        shopName: assignment.shop?.name,
        shopLocation: assignment.shop?.location,
        shopAddress: assignment.shop?.address,
        deliveryAddress: {
          receiverName: assignment.order?.deliveryAddress?.receiverName,
          mobileNumber: assignment.order?.deliveryAddress?.mobileNumber,
          latitude: assignment.order?.deliveryAddress?.latitude,
          longitude: assignment.order?.deliveryAddress?.longitude,
          city: assignment.order?.deliveryAddress?.city,
          streetArea: assignment.order?.deliveryAddress?.streetArea,
          landmark: assignment.order?.deliveryAddress?.landmark,
        },
        items: shopOrder?.items || [],
        subtotal: shopOrder?.subtotal || 0,
        deliveryFee: shopOrder?.deliveryFee || 0,
        shopOrderTotal: shopOrder?.totalAmount || 0,
        totalAmount: assignment.order?.totalAmount || 0,
        shopOrderStatus: shopOrder?.status,
        paymentMethod: assignment.order?.paymentMethod,
        paymentStatus: assignment.order?.paymentStatus,
        totalAmount: assignment.order?.totalAmount,
        cookingInstruction: assignment.order?.cookingInstruction || shopOrder?.cookingInstruction || "",
        isScheduled: assignment.order?.isScheduled || shopOrder?.isScheduled || false,
        scheduledDate: assignment.order?.scheduledDate || shopOrder?.scheduledDate || null,
        scheduledTimeSlot: assignment.order?.scheduledTimeSlot || shopOrder?.scheduledTimeSlot || null,
        scheduledDeliveryTime: assignment.order?.scheduledDeliveryTime || shopOrder?.scheduledDeliveryTime || null,
        createdAt: assignment.order?.createdAt,
      };
    });
    return res.status(200).json({
      success: true,
      assignments: formatted,
    });
  } catch (error) {
    console.error("Get assignment error:", error);
    return res.status(500).json({
      success: false,
      message: `Get assignment error: ${error.message}`,
    });
  }
};

export const acceptOrder = async (req, res) => {
  const session = await mongoose.startSession();
  try {
    session.startTransaction();
    const { assignmentId } = req.params;
    const assignment =
      await DeliverAssignment.findById(assignmentId).session(session);
    if (!assignment) {
      await session.abortTransaction();
      return res.status(404).json({
        success: false,
        message: "Assignment not found",
      });
    }
    if (assignment.status !== "broadcasted") {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: "Assignment has already been accepted or expired",
      });
    }
    const alreadyAssigned = await DeliverAssignment.findOne({
      assignedTo: req.userId,
      status: "assigned",
    }).session(session);
    if (alreadyAssigned) {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: "You are already assigned to another order",
      });
    }
    const order = await Order.findById(assignment.order).session(session);
    if (!order) {
      await session.abortTransaction();
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }
    const shopOrder = order.shopOrders.find(
      (so) => so._id.toString() === assignment.shopOrderId.toString(),
    );
    if (!shopOrder) {
      await session.abortTransaction();
      return res.status(404).json({
        success: false,
        message: "Shop order not found",
      });
    }
    if (shopOrder.assignDeliveryBoy) {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: "Order already accepted",
      });
    }
    assignment.assignedTo = req.userId;
    assignment.status = "assigned";
    assignment.acceptedAt = new Date();
    await assignment.save({ session });
    shopOrder.assignDeliveryBoy = req.userId;
    shopOrder.status = "out for delivery";
    await order.save({ session });
    await DeliverAssignment.updateMany(
      {
        order: assignment.order,
        shopOrderId: assignment.shopOrderId,
        _id: { $ne: assignment._id },
        status: "broadcasted",
      },
      {
        $set: {
          status: "cancelled",
        },
      },
      { session },
    );
    await session.commitTransaction();
    const io = req.app.get("io");
    if (io) {
      const updatedOrder = await Order.findById(order._id)
        .populate("user", "socketId _id")
        .populate("shopOrders.shop", "name location address")
        .populate("shopOrders.owner", "fullName socketId _id")
        .populate("shopOrders.assignDeliveryBoy", "fullName mobile location profilePic socketId _id");

      const currentShopOrder = updatedOrder?.shopOrders?.find(
        (so) => so._id.toString() === assignment.shopOrderId.toString()
      );
      const deliveryBoyObj = currentShopOrder?.assignDeliveryBoy;

      const userSocketId = updatedOrder?.user?.socketId;
      const userId = updatedOrder?.user?._id?.toString();
      const statusPayload = {
        orderId: updatedOrder._id.toString(),
        shopId: shopOrder.shop.toString(),
        status: "out for delivery",
        userId: userId,
        assignDeliveryBoy: deliveryBoyObj,
      };

      if (userSocketId) {
        io.to(userSocketId).emit("update-status", statusPayload);
      }
      if (userId) {
        io.to(userId).emit("update-status", statusPayload);
      }
      io.to(`order_${updatedOrder._id}`).emit("update-status", statusPayload);

      const ownerSocketId = currentShopOrder?.owner?.socketId;
      const ownerId = currentShopOrder?.owner?._id?.toString();
      if (ownerSocketId) {
        io.to(ownerSocketId).emit("update-status", statusPayload);
      }
      if (ownerId) {
        io.to(ownerId).emit("update-status", statusPayload);
      }

      io.emit("assignment-taken", {
        assignmentId: assignment._id.toString(),
        orderId: updatedOrder._id.toString(),
        shopOrderId: assignment.shopOrderId.toString(),
      });
    }
    return res.status(200).json({
      success: true,
      message: "Order accepted successfully",
    });
  } catch (error) {
    console.error("Accept Order Error:", error);
    if (session.inTransaction()) {
      await session.abortTransaction();
    }
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  } finally {
    session.endSession();
  }
};

export const getCurrentOrder = async (req, res) => {
  try {
    const assignment = await DeliverAssignment.findOne({
      assignedTo: req.userId,
      status: "assigned",
    })
      .populate("shop", "name image location")
      .populate("assignedTo", "fullName email mobile profilePic location")
      .populate({
        path: "order",
        populate: [
          {
            path: "user",
            select: "fullName email mobile location",
          },
          {
            path: "deliveryAddress",
          },
          {
            path: "shopOrders.owner",
            select: "fullName email mobile profilePic",
          },
        ],
      });

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: "Assignment not found",
      });
    }
    if (!assignment.order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }
    const shopOrder = assignment.order.shopOrders.find(
      (so) => so._id.toString() === assignment.shopOrderId.toString(),
    );
    if (!shopOrder) {
      return res.status(404).json({
        success: false,
        message: "Shop order not found",
      });
    }
    const deliveryBoyLocation = { lat: null, lon: null };
    if (assignment.assignedTo?.location?.coordinates?.length === 2) {
      deliveryBoyLocation.lat = assignment.assignedTo.location.coordinates[1];
      deliveryBoyLocation.lon = assignment.assignedTo.location.coordinates[0];
    }
    const customerLocation = {
      lat: assignment.order.deliveryAddress?.latitude ?? null,
      lon: assignment.order.deliveryAddress?.longitude ?? null,
    };
    return res.status(200).json({
      success: true,
      orderId: assignment.order._id,
      user: assignment.order.user,
      shopMobile: shopOrder.owner?.mobile,
      shopOwner: shopOrder.owner,
      deliveryBoy: assignment.assignedTo,
      shop: assignment.shop,
      shopOrder,
      cookingInstruction: assignment.order?.cookingInstruction || shopOrder?.cookingInstruction || "",
      deliveryAddress: assignment.order.deliveryAddress,
      deliveryBoyLocation,
      customerLocation,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

export const getOrderById = async (req, res) => {
  try {
    const { orderId } = req.params;
    const order = await Order.findById(orderId)
      .populate("user")
      .populate("deliveryAddress")
      .populate({
        path: "shopOrders.shop",
        model: "Shop",
      })
      .populate({
        path: "shopOrders.assignDeliveryBoy",
        model: "User",
        select: "fullName email mobile location profilePic vehicleNumber",
      })
      .populate({
        path: "shopOrders.assignment",
        populate: [
          { path: "broadcastedTo", select: "fullName email mobile location profilePic vehicleNumber" },
          { path: "assignedTo", select: "fullName email mobile location profilePic vehicleNumber" },
        ],
      })
      .populate({
        path: "shopOrders.owner",
        model: "User",
        select: "fullName email mobile profilePic",
      })
      .populate({
        path: "shopOrders.items.item",
        model: "Item",
      });
    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }
    return res.status(200).json({
      success: true,
      order,
    });
  } catch (error) {
    console.error("Get Order By Id Error:", error);
    return res.status(500).json({
      success: false,
      message: `Get Order By Id Error: ${error.message}`,
    });
  }
};

export const sendDeliveryOtp = async (req, res) => {
  try {
    const { orderId, shopOrderId } = req.body;

    if (!orderId || !shopOrderId) {
      return res.status(400).json({
        success: false,
        message: "orderId and shopOrderId are required",
      });
    }
    const order = await Order.findById(orderId).populate("user");

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }
    const shopOrder = order.shopOrders.id(shopOrderId);
    if (!shopOrder) {
      return res.status(404).json({
        success: false,
        message: "Shop order not found",
      });
    }
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    shopOrder.deliveryOtp = otp;
    shopOrder.otpExpires = new Date(Date.now() + 5 * 60 * 1000);
    await order.save();

    const io = req.app.get("io");
    if (io) {
      const otpPayload = {
        orderId: order._id.toString(),
        shopOrderId: shopOrder._id.toString(),
        deliveryOtp: otp,
      };
      if (order.user?.socketId) {
        io.to(order.user.socketId).emit("delivery-otp", otpPayload);
      }
      if (order.user?._id) {
        io.to(order.user._id.toString()).emit("delivery-otp", otpPayload);
      }
      io.to(`order_${order._id}`).emit("delivery-otp", otpPayload);
    }

    if (!order.user?.email) {
      return res.status(400).json({
        success: false,
        message: "Customer email not found",
      });
    }
    await sendDeliveryOtpMail(order.user, otp);
    return res.status(200).json({
      success: true,
      message: "Delivery OTP sent successfully",
      deliveryOtp: otp,
    });
  } catch (error) {
    console.error("Send Delivery OTP Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to send delivery OTP",
      error: error.message,
    });
  }
};

export const verifyDeliveryOtp = async (req, res) => {
  try {
    const { orderId, shopOrderId, otp } = req.body;
    if (!orderId || !shopOrderId || !otp) {
      return res.status(400).json({
        success: false,
        message: "orderId, shopOrderId and OTP are required",
      });
    }
    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    const shopOrder = order.shopOrders.id(shopOrderId);
    if (!shopOrder) {
      return res.status(404).json({
        success: false,
        message: "Shop order not found",
      });
    }
    if (!shopOrder.deliveryOtp) {
      return res.status(400).json({
        success: false,
        message: "OTP has not been generated",
      });
    }
    if (!shopOrder.otpExpires || new Date() > new Date(shopOrder.otpExpires)) {
      return res.status(400).json({
        success: false,
        message: "OTP has expired. Please request a new OTP",
      });
    }
    if (shopOrder.deliveryOtp.toString() !== otp.toString()) {
      return res.status(400).json({
        success: false,
        message: "Invalid OTP",
      });
    }

    shopOrder.deliveryOtp = null;
    shopOrder.otpExpires = null;
    shopOrder.status = "delivered";
    shopOrder.deliveredAt = new Date();
    if (order.paymentMethod?.toLowerCase() === "cod") {
      const allDelivered = order.shopOrders.every(
        (shopOrder) => shopOrder.status === "delivered",
      );

      if (allDelivered) {
        order.paymentStatus = "paid";
      }
    }
    await order.save();
    await DeliverAssignment.deleteOne({
      order: order._id,
      shopOrderId: shopOrder._id,
    });

    const io = req.app.get("io");
    if (io) {
      const populatedOrder = await Order.findById(order._id)
        .populate("user", "socketId _id")
        .populate("shopOrders.owner", "socketId _id");

      const deliveredPayload = {
        orderId: order._id.toString(),
        shopId: shopOrder.shop?.toString(),
        status: "delivered",
        userId: populatedOrder?.user?._id?.toString(),
        orderStatus: order.orderStatus,
      };

      if (populatedOrder?.user?.socketId) {
        io.to(populatedOrder.user.socketId).emit("update-status", deliveredPayload);
      }
      if (populatedOrder?.user?._id) {
        io.to(populatedOrder.user._id.toString()).emit("update-status", deliveredPayload);
      }
      io.to(`order_${order._id}`).emit("update-status", deliveredPayload);

      const currentShopOrder = populatedOrder?.shopOrders?.id(shopOrderId);
      if (currentShopOrder?.owner?.socketId) {
        io.to(currentShopOrder.owner.socketId).emit("update-status", deliveredPayload);
      }
      if (currentShopOrder?.owner?._id) {
        io.to(currentShopOrder.owner._id.toString()).emit("update-status", deliveredPayload);
      }
    }

    return res.status(200).json({
      success: true,
      message: "OTP verified. Order delivered successfully",
      shopOrder,
    });
  } catch (error) {
    console.error("Verify Delivery OTP Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to verify delivery OTP",
      error: error.message,
    });
  }
};

const calculateGeoDistance = (lat1, lon1, lat2, lon2) => {
  if (!lat1 || !lon1 || !lat2 || !lon2) return 0;
  const R = 6371;
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) *
      Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return parseFloat((R * c).toFixed(1));
};

export const getDeliveryPartnerEarnings = async (req, res) => {
  try {
    const user = await User.findById(req.userId).select("role fullName mobile email");
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const orders = await Order.find({
      "shopOrders.assignDeliveryBoy": req.userId,
    })
      .populate("deliveryAddress")
      .populate("shopOrders.shop", "name address location city image")
      .populate("user", "fullName mobile")
      .sort({ createdAt: -1 });

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
    const dayOfWeek = now.getDay();
    const distanceToMonday = (dayOfWeek + 6) % 7;
    const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - distanceToMonday, 0, 0, 0);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);

    const completedDeliveries = [];
    const inProgressDeliveries = [];

    orders.forEach((order) => {
      order.shopOrders.forEach((shopOrder) => {
        if (shopOrder.assignDeliveryBoy?.toString() !== req.userId.toString()) {
          return;
        }

        const shopLat = shopOrder.shop?.location?.coordinates?.[1] || shopOrder.shop?.location?.latitude;
        const shopLon = shopOrder.shop?.location?.coordinates?.[0] || shopOrder.shop?.location?.longitude;
        const custLat = order.deliveryAddress?.latitude;
        const custLon = order.deliveryAddress?.longitude;
        const distanceKm = calculateGeoDistance(shopLat, shopLon, custLat, custLon);

        const basePay = Math.max(Number(shopOrder.deliveryFee) || 0, 40);
        const distancePay = distanceKm > 2 ? Math.round((distanceKm - 2) * 10) : 0;
        const tip = order.shopOrders.length > 0 ? Math.round((Number(order.tipAmount) || 0) / order.shopOrders.length) : (Number(order.tipAmount) || 0);
        const totalEarning = basePay + distancePay + tip;

        const deliveredAt = shopOrder.deliveredAt || shopOrder.updatedAt || order.updatedAt;

        const itemRecord = {
          orderId: order._id.toString(),
          shopOrderId: shopOrder._id.toString(),
          shopName: shopOrder.shop?.name || "Restaurant",
          shopAddress: shopOrder.shop?.address || "",
          shopImage: shopOrder.shop?.image || "",
          customerName: order.deliveryAddress?.receiverName || order.user?.fullName || "Customer",
          customerMobile: order.deliveryAddress?.mobileNumber || order.user?.mobile || "",
          deliveryAddress: [order.deliveryAddress?.streetArea, order.deliveryAddress?.landmark, order.deliveryAddress?.city].filter(Boolean).join(", "),
          itemCount: shopOrder.items?.reduce((s, it) => s + (Number(it.quantity) || 1), 0) || shopOrder.items?.length || 0,
          items: shopOrder.items?.map((it) => ({ name: it.name, quantity: it.quantity, price: it.price })) || [],
          distanceKm,
          basePay,
          distancePay,
          tip,
          totalEarning,
          paymentMethod: order.paymentMethod,
          paymentStatus: order.paymentStatus,
          status: shopOrder.status,
          deliveredAt,
          cookingInstruction: order.cookingInstruction,
        isScheduled: order.isScheduled,
        scheduledDate: order.scheduledDate,
        scheduledTimeSlot: order.scheduledTimeSlot,
        scheduledDeliveryTime: order.scheduledDeliveryTime,
        scheduleNotes: order.scheduleNotes,
        createdAt: order.createdAt,
        };

        if (shopOrder.status === "delivered") {
          completedDeliveries.push(itemRecord);
        } else if (shopOrder.status === "out for delivery" || shopOrder.status === "accepted") {
          inProgressDeliveries.push(itemRecord);
        }
      });
    });

    let totalEarnings = 0;
    let todayEarnings = 0;
    let weekEarnings = 0;
    let monthEarnings = 0;
    let totalTips = 0;
    let totalDistanceKm = 0;

    let todayDeliveriesCount = 0;
    let weekDeliveriesCount = 0;
    let monthDeliveriesCount = 0;

    completedDeliveries.forEach((delivery) => {
      const delDate = new Date(delivery.deliveredAt);
      totalEarnings += delivery.totalEarning;
      totalTips += delivery.tip;
      totalDistanceKm += delivery.distanceKm;

      if (delDate >= startOfToday) {
        todayEarnings += delivery.totalEarning;
        todayDeliveriesCount++;
      }
      if (delDate >= startOfWeek) {
        weekEarnings += delivery.totalEarning;
        weekDeliveriesCount++;
      }
      if (delDate >= startOfMonth) {
        monthEarnings += delivery.totalEarning;
        monthDeliveriesCount++;
      }
    });

    const last7Days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i, 0, 0, 0);
      const nextDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i + 1, 0, 0, 0);
      const dayDeliveries = completedDeliveries.filter((del) => {
        const delTime = new Date(del.deliveredAt);
        return delTime >= d && delTime < nextDay;
      });
      const dayEarnings = dayDeliveries.reduce((sum, del) => sum + del.totalEarning, 0);
      last7Days.push({
        date: d.toISOString().split("T")[0],
        day: d.toLocaleDateString("en-US", { weekday: "short" }),
        earnings: dayEarnings,
        deliveries: dayDeliveries.length,
      });
    }

    const totalDeliveries = completedDeliveries.length;
    const avgPerOrder = totalDeliveries > 0 ? Math.round(totalEarnings / totalDeliveries) : 0;

    return res.status(200).json({
      success: true,
      partner: {
        id: user._id,
        name: user.fullName,
        mobile: user.mobile,
      },
      summary: {
        totalEarnings,
        todayEarnings,
        weekEarnings,
        monthEarnings,
        totalDeliveries,
        todayDeliveries: todayDeliveriesCount,
        weekDeliveries: weekDeliveriesCount,
        monthDeliveries: monthDeliveriesCount,
        totalTips,
        totalDistanceKm: parseFloat(totalDistanceKm.toFixed(1)),
        avgPerOrder,
        inProgressCount: inProgressDeliveries.length,
      },
      last7Days,
      completedDeliveries,
      inProgressDeliveries,
    });
  } catch (error) {
    console.error("Get Delivery Partner Earnings Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch delivery earnings",
      error: error.message,
    });
  }
};

export const rateOrder = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { rating, ratingComment, deliveryRating, deliveryComment } = req.body;

    if (!rating && !deliveryRating) {
      return res.status(400).json({
        success: false,
        message: "Please provide a rating.",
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
        message: "Unauthorized to rate this order",
      });
    }

    if (rating) {
      order.rating = Math.min(5, Math.max(1, Number(rating)));
      order.ratingComment = ratingComment || "";
      
      if (Array.isArray(order.shopOrders)) {
        for (const so of order.shopOrders) {
          const shopId = so.shop?._id || so.shop;
          if (shopId) {
            const shop = await Shop.findById(shopId);
            if (shop) {
              const currentTotal = shop.totalReviews || 0;
              const currentRating = shop.rating || 4.2;
              const newTotal = currentTotal + 1;
              const newRating = Number(
                (((currentRating * currentTotal) + order.rating) / newTotal).toFixed(1)
              );
              shop.rating = newRating;
              shop.totalReviews = newTotal;
              await shop.save();
            }
          }
        }
      }
    }

    if (deliveryRating) {
      order.deliveryRating = Math.min(5, Math.max(1, Number(deliveryRating)));
      order.deliveryComment = deliveryComment || "";
    }

    await order.save();

    const populatedOrder = await Order.findById(orderId)
      .populate("deliveryAddress")
      .populate("shopOrders.shop")
      .populate("shopOrders.assignDeliveryBoy", "fullName mobile profilePic");

    return res.status(200).json({
      success: true,
      message: "Thank you for rating your order!",
      order: populatedOrder,
    });
  } catch (error) {
    console.error("Rate order error:", error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

export const getScheduleSlots = async (req, res) => {
  try {
    const { shopId } = req.params;
    const { date: targetDateStr, dateLabel } = req.query;

    const shop = await Shop.findById(shopId).select("name openTime closeTime deliveryTime isOpen");
    if (!shop) {
      return res.status(404).json({ success: false, message: "Shop not found" });
    }

    const now = new Date();
    let todayDateStr;
    let currentMin;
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
      parts.forEach((p) => { map[p.type] = p.value; });
      const h = parseInt(map.hour, 10) || 0;
      const m = parseInt(map.minute, 10) || 0;
      todayDateStr = `${map.year}-${map.month}-${map.day}`;
      currentMin = h * 60 + m;
    } catch {
      todayDateStr = now.toISOString().split("T")[0];
      currentMin = now.getHours() * 60 + now.getMinutes();
    }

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

    const formatMinTo12h = (totalMins) => {
      const normalized = ((totalMins % 1440) + 1440) % 1440;
      const h24 = Math.floor(normalized / 60);
      const mins = normalized % 60;
      const period = h24 >= 12 ? "PM" : "AM";
      const h12 = h24 % 12 || 12;
      return `${h12.toString().padStart(2, "0")}:${mins.toString().padStart(2, "0")} ${period}`;
    };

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
      earliestOneHourTime: firstAvailable ? firstAvailable.startTime : formatMinTo12h(earliestAllowedStart),
      minLeadMinutes,
      slots,
      hasAvailableSlots: slots.some((s) => !s.disabled),
    });
  } catch (error) {
    console.error("getScheduleSlots error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};
