import Order from "../../models/order.model.js";
import User from "../../models/user.model.js";
import Payout from "../../models/payout.model.js";
import DeliverAssignment from "../../models/deliveryAssignment.model.js";
import { sendDeliveryOtpMail } from "../../utils/mail.js";
import { resolveOrderSettlement } from "../../utils/moneyDistribution.js";
import { withResourceLock } from "../../utils/asyncLock.js";
import {
  generateNumericOtp,
  isValidObjectId,
  timingSafeEqualStr,
} from "../../utils/cryptoUtils.js";
import { isProduction } from "../../config/env.js";
import { emitToCustomer, emitToShopOwner } from "./helpers.js";

const RIDER_SAFE_POPULATE = "fullName mobile location profilePic vehicleNumber";

export const getAssignment = async (req, res) => {
  try {
    const { assignmentId } = req.params;
    if (!isValidObjectId(assignmentId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid assignment ID",
      });
    }

    const assignment = await DeliverAssignment.findById(assignmentId)
      .populate("broadcastedTo", "fullName mobile location")
      .populate("assignedTo", "fullName mobile location")
      .populate("order", "user shopOrders.owner");

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: "Assignment not found",
      });
    }

    const callerId = req.userId.toString();
    const isAdmin = req.user?.role === "admin";
    const isBroadcasted = (assignment.broadcastedTo || []).some(
      (b) => (b?._id || b)?.toString() === callerId,
    );
    const isAssigned =
      (assignment.assignedTo?._id || assignment.assignedTo)?.toString() ===
      callerId;
    const isOrderOwner = assignment.order?.user?.toString() === callerId;
    const isShopOwner = (assignment.order?.shopOrders || []).some(
      (so) => so.owner?.toString() === callerId,
    );

    if (
      !isAdmin &&
      !isBroadcasted &&
      !isAssigned &&
      !isOrderOwner &&
      !isShopOwner
    ) {
      return res.status(403).json({
        success: false,
        message: "Unauthorized access to assignment",
      });
    }

    return res.status(200).json({
      success: true,
      assignment,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: isProduction() ? "Failed to fetch assignment" : error.message,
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
        populate: { path: "deliveryAddress" },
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
        cookingInstruction:
          assignment.order?.cookingInstruction ||
          shopOrder?.cookingInstruction ||
          "",
        isScheduled:
          assignment.order?.isScheduled || shopOrder?.isScheduled || false,
        scheduledDate:
          assignment.order?.scheduledDate || shopOrder?.scheduledDate || null,
        scheduledTimeSlot:
          assignment.order?.scheduledTimeSlot ||
          shopOrder?.scheduledTimeSlot ||
          null,
        scheduledDeliveryTime:
          assignment.order?.scheduledDeliveryTime ||
          shopOrder?.scheduledDeliveryTime ||
          null,
        createdAt: assignment.order?.createdAt,
      };
    });

    return res.status(200).json({
      success: true,
      assignments: formatted,
    });
  } catch (error) {
    console.error("Get assignment error:", error.message);
    return res.status(500).json({
      success: false,
      message: isProduction() ? "Failed to load assignments" : error.message,
    });
  }
};

export const acceptOrder = async (req, res) => {
  try {
    const { assignmentId } = req.params;
    if (!isValidObjectId(assignmentId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid assignment ID",
      });
    }

    const rider = await User.findById(req.userId).select(
      "role deliveryOnboardingStatus",
    );
    if (!rider || rider.role !== "deliveryBoy") {
      return res.status(403).json({
        success: false,
        message: "Only delivery partners can accept delivery assignments.",
      });
    }
    if (rider.deliveryOnboardingStatus !== "verified") {
      return res.status(403).json({
        success: false,
        message: "Your delivery partner account must be verified first.",
      });
    }

    const alreadyAssigned = await DeliverAssignment.findOne({
      assignedTo: req.userId,
      status: "assigned",
    }).select("_id");
    if (alreadyAssigned) {
      return res.status(400).json({
        success: false,
        message: "You are already assigned to another order",
      });
    }

    const assignment = await DeliverAssignment.findOneAndUpdate(
      {
        _id: assignmentId,
        status: "broadcasted",
      },
      {
        $set: {
          assignedTo: req.userId,
          status: "assigned",
          acceptedAt: new Date(),
        },
      },
      { returnDocument: "after" },
    );

    if (!assignment) {
      const existing = await DeliverAssignment.findById(assignmentId).select(
        "status",
      );
      if (!existing) {
        return res.status(404).json({
          success: false,
          message: "Assignment not found",
        });
      }
      return res.status(400).json({
        success: false,
        message: "Assignment has already been accepted or expired",
      });
    }

    const order = await Order.findById(assignment.order);
    if (!order) {
      await DeliverAssignment.findByIdAndUpdate(assignment._id, {
        $set: { status: "cancelled", assignedTo: null },
      });
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    const shopOrder = order.shopOrders.find(
      (so) => so._id.toString() === assignment.shopOrderId.toString(),
    );
    if (!shopOrder) {
      await DeliverAssignment.findByIdAndUpdate(assignment._id, {
        $set: { status: "cancelled", assignedTo: null },
      });
      return res.status(404).json({
        success: false,
        message: "Shop order not found",
      });
    }

    if (shopOrder.assignDeliveryBoy) {
      await DeliverAssignment.findByIdAndUpdate(assignment._id, {
        $set: { status: "cancelled", assignedTo: null },
      });
      return res.status(400).json({
        success: false,
        message: "Order already accepted",
      });
    }

    shopOrder.assignDeliveryBoy = req.userId;
    shopOrder.status = "out for delivery";
    await order.save();

    await DeliverAssignment.updateMany(
      {
        order: assignment.order,
        shopOrderId: assignment.shopOrderId,
        _id: { $ne: assignment._id },
        status: "broadcasted",
      },
      { $set: { status: "cancelled" } },
    );

    const io = req.app.get("io");
    if (io) {
      const updatedOrder = await Order.findById(order._id)
        .populate("user", "socketId _id")
        .populate("shopOrders.shop", "name location address")
        .populate("shopOrders.owner", "fullName socketId _id")
        .populate(
          "shopOrders.assignDeliveryBoy",
          `${RIDER_SAFE_POPULATE} socketId _id`,
        );

      const currentShopOrder = updatedOrder?.shopOrders?.find(
        (so) => so._id.toString() === assignment.shopOrderId.toString(),
      );
      const deliveryBoyObj = currentShopOrder?.assignDeliveryBoy;
      const userId = updatedOrder?.user?._id?.toString();
      const statusPayload = {
        orderId: updatedOrder._id.toString(),
        shopId: shopOrder.shop.toString(),
        status: "out for delivery",
        userId,
        assignDeliveryBoy: deliveryBoyObj,
      };

      emitToCustomer(io, updatedOrder?.user, "update-status", statusPayload);
      io.to(`order_${updatedOrder._id}`).emit("update-status", statusPayload);
      emitToShopOwner(io, currentShopOrder, "update-status", statusPayload);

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
    console.error("Accept Order Error:", error.message);
    return res.status(500).json({
      success: false,
      message: isProduction() ? "Failed to accept order" : error.message,
    });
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
          { path: "user", select: "fullName email mobile location" },
          { path: "deliveryAddress" },
          { path: "shopOrders.owner", select: "fullName email mobile profilePic" },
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

    const shopOrderDoc = assignment.order.shopOrders.find(
      (so) => so._id.toString() === assignment.shopOrderId.toString(),
    );
    if (!shopOrderDoc) {
      return res.status(404).json({
        success: false,
        message: "Shop order not found",
      });
    }

    const shopOrder =
      typeof shopOrderDoc.toObject === "function"
        ? shopOrderDoc.toObject()
        : { ...shopOrderDoc };
    delete shopOrder.deliveryOtp;
    delete shopOrder.otpExpires;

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
      shopMobile: shopOrderDoc.owner?.mobile,
      shopOwner: shopOrderDoc.owner,
      deliveryBoy: assignment.assignedTo,
      shop: assignment.shop,
      shopOrder,
      cookingInstruction:
        assignment.order?.cookingInstruction ||
        shopOrder?.cookingInstruction ||
        "",
      deliveryAddress: assignment.order.deliveryAddress,
      deliveryBoyLocation,
      customerLocation,
    });
  } catch (error) {
    console.error("Get Current Order Error:", error.message);
    return res.status(500).json({
      success: false,
      message: isProduction() ? "Failed to load current order" : error.message,
    });
  }
};

export const sendDeliveryOtp = async (req, res) => {
  try {
    const { orderId, shopOrderId } = req.body || {};
    if (!isValidObjectId(orderId) || !isValidObjectId(shopOrderId)) {
      return res.status(400).json({
        success: false,
        message: "Valid orderId and shopOrderId are required",
      });
    }

    const order = await Order.findById(orderId).populate(
      "user",
      "fullName email socketId",
    );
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

    const callerId = req.userId.toString();
    const isAssignedRider = shopOrder.assignDeliveryBoy?.toString() === callerId;
    const isAdmin = req.user?.role === "admin";
    if (!isAssignedRider && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: "Unauthorized: order is not assigned to you.",
      });
    }

    const otp = generateNumericOtp(6);
    shopOrder.deliveryOtp = otp;
    shopOrder.otpExpires = new Date(Date.now() + 5 * 60 * 1000);
    await order.save();

    if (!order.user?.email) {
      return res.status(400).json({
        success: false,
        message: "Customer email not found",
      });
    }

    await sendDeliveryOtpMail(order.user, otp);

    const io = req.app.get("io");
    if (io && order.user) {
      emitToCustomer(io, order.user, "delivery-otp", {
        orderId: order._id.toString(),
        shopOrderId: shopOrder._id.toString(),
        deliveryOtp: otp,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Delivery OTP sent successfully",
    });
  } catch (error) {
    console.error("Send Delivery OTP Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to send delivery OTP",
    });
  }
};

export const verifyDeliveryOtp = async (req, res) => {
  try {
    const { orderId, shopOrderId, otp } = req.body || {};
    if (!isValidObjectId(orderId) || !isValidObjectId(shopOrderId) || !otp) {
      return res.status(400).json({
        success: false,
        message: "Valid orderId, shopOrderId, and OTP are required",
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

    const callerId = req.userId.toString();
    const isAssignedRider = shopOrder.assignDeliveryBoy?.toString() === callerId;
    const isAdmin = req.user?.role === "admin";
    if (!isAssignedRider && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: "Unauthorized: you are not assigned to deliver this order.",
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
    if (!timingSafeEqualStr(String(shopOrder.deliveryOtp), String(otp).trim())) {
      return res.status(400).json({
        success: false,
        message: "Invalid OTP",
      });
    }

    shopOrder.deliveryOtp = null;
    shopOrder.otpExpires = null;
    shopOrder.status = "delivered";
    shopOrder.deliveredAt = new Date();
    if (order.shopOrders.every((so) => so.status === "delivered")) {
      order.orderStatus = "delivered";
      if (order.paymentMethod?.toLowerCase() === "cod") {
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

      emitToCustomer(io, populatedOrder?.user, "update-status", deliveredPayload);
      io.to(`order_${order._id}`).emit("update-status", deliveredPayload);

      const currentShopOrder = populatedOrder?.shopOrders?.id(shopOrderId);
      emitToShopOwner(io, currentShopOrder, "update-status", deliveredPayload);

      if (order.isGoldOrder) {
        io.to("admin").emit("gold-admin-updated", {
          orderId: order._id.toString(),
          action: "gold_order_delivered",
          reason: "order_delivered",
        });
      }
    }

    return res.status(200).json({
      success: true,
      message: "OTP verified. Order delivered successfully",
      shopOrder,
    });
  } catch (error) {
    console.error("Verify Delivery OTP Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to verify delivery OTP",
    });
  }
};

const computeRiderWalletData = async (riderId) => {
  const [orders, payouts] = await Promise.all([
    Order.find({
      "shopOrders.assignDeliveryBoy": riderId,
    })
      .populate("deliveryAddress")
      .populate(
        "shopOrders.shop",
        "name address location city image commissionRate",
      )
      .populate("user", "fullName mobile")
      .sort({ createdAt: -1 }),
    Payout.find({
      recipientRole: "deliveryBoy",
      recipientUser: riderId,
      status: "processed",
    }).sort({ createdAt: -1 }),
  ]);

  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    0,
    0,
    0,
  );
  const dayOfWeek = now.getDay();
  const distanceToMonday = (dayOfWeek + 6) % 7;
  const startOfWeek = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - distanceToMonday,
    0,
    0,
    0,
  );
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);

  const completedDeliveries = [];
  const inProgressDeliveries = [];

  orders.forEach((order) => {
    const { shopBreakdowns } = resolveOrderSettlement(order);

    order.shopOrders.forEach((shopOrder, idx) => {
      if (shopOrder.assignDeliveryBoy?.toString() !== riderId.toString()) {
        return;
      }

      const split = shopBreakdowns[idx] || {};
      const distanceKm = Number(split.distanceKm) || 0;
      const basePay =
        Number(split.riderBasePay) ||
        Math.max(Number(shopOrder.deliveryFee) || 0, 40);
      const distancePay = Number(split.riderDistancePay) || 0;
      const tip = Number(split.riderTip) || 0;
      const totalEarning =
        Number(split.riderTotalPayout) || basePay + distancePay + tip;
      const customerPaid = Number(split.customerPaid) || 0;
      const isCod = order.paymentMethod?.toLowerCase() === "cod";
      const codCashCollected = isCod
        ? Number(split.codCashCollected ?? customerPaid)
        : 0;

      const deliveredAt =
        shopOrder.deliveredAt || shopOrder.updatedAt || order.updatedAt;

      const itemRecord = {
        orderId: order._id.toString(),
        shopOrderId: shopOrder._id.toString(),
        shopName: shopOrder.shop?.name || "Restaurant",
        shopAddress: shopOrder.shop?.address || "",
        shopImage: shopOrder.shop?.image || "",
        customerName:
          order.deliveryAddress?.receiverName ||
          order.user?.fullName ||
          "Customer",
        customerMobile:
          order.deliveryAddress?.mobileNumber || order.user?.mobile || "",
        deliveryAddress: [
          order.deliveryAddress?.streetArea,
          order.deliveryAddress?.landmark,
          order.deliveryAddress?.city,
        ]
          .filter(Boolean)
          .join(", "),
        itemCount:
          shopOrder.items?.reduce(
            (s, it) => s + (Number(it.quantity) || 1),
            0,
          ) ||
          shopOrder.items?.length ||
          0,
        items:
          shopOrder.items?.map((it) => ({
            name: it.name,
            quantity: it.quantity,
            price: it.price,
          })) || [],
        distanceKm,
        basePay,
        distancePay,
        tip,
        totalEarning,
        customerPaid,
        codCashCollected,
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
      } else if (
        shopOrder.status === "out for delivery" ||
        shopOrder.status === "accepted"
      ) {
        inProgressDeliveries.push(itemRecord);
      }
    });
  });

  let totalEarnings = 0;
  let totalBasePay = 0;
  let totalDistancePay = 0;
  let todayEarnings = 0;
  let weekEarnings = 0;
  let monthEarnings = 0;
  let totalTips = 0;
  let totalDistanceKm = 0;
  let codCashCollected = 0;

  let todayDeliveriesCount = 0;
  let weekDeliveriesCount = 0;
  let monthDeliveriesCount = 0;

  completedDeliveries.forEach((delivery) => {
    const delDate = new Date(delivery.deliveredAt);
    totalEarnings += delivery.totalEarning;
    totalBasePay += delivery.basePay;
    totalDistancePay += delivery.distancePay;
    totalTips += delivery.tip;
    totalDistanceKm += delivery.distanceKm;
    codCashCollected += delivery.codCashCollected;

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

  const totalWithdrawn = payouts
    .filter((p) => p.type === "rider_cashout")
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const codCashDeposited = payouts
    .filter((p) => p.type === "cod_deposit")
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

  const codCashInHand = Math.max(0, codCashCollected - codCashDeposited);
  const netWalletBalance = totalEarnings - totalWithdrawn - codCashInHand;
  const availableForCashout = Math.max(0, netWalletBalance);
  const codSettlementDue = Math.max(0, -netWalletBalance);

  const last7Days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - i,
      0,
      0,
      0,
    );
    const nextDay = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - i + 1,
      0,
      0,
      0,
    );
    const dayDeliveries = completedDeliveries.filter((del) => {
      const delTime = new Date(del.deliveredAt);
      return delTime >= d && delTime < nextDay;
    });
    const dayEarnings = dayDeliveries.reduce(
      (sum, del) => sum + del.totalEarning,
      0,
    );
    last7Days.push({
      date: d.toISOString().split("T")[0],
      day: d.toLocaleDateString("en-US", { weekday: "short" }),
      earnings: dayEarnings,
      deliveries: dayDeliveries.length,
    });
  }

  const totalDeliveries = completedDeliveries.length;
  const avgPerOrder =
    totalDeliveries > 0 ? Math.round(totalEarnings / totalDeliveries) : 0;

  return {
    summary: {
      totalEarnings,
      totalBasePay,
      totalDistancePay,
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
      codCashCollected,
      codCashDeposited,
      codCashInHand,
      totalWithdrawn,
      netWalletBalance,
      availableForCashout,
      codSettlementDue,
    },
    last7Days,
    completedDeliveries,
    inProgressDeliveries,
    payoutHistory: payouts.slice(0, 20),
  };
};

export const getDeliveryPartnerEarnings = async (req, res) => {
  try {
    const user = await User.findById(req.userId).select(
      "role fullName mobile email bankDetails vehicleType vehicleNumber deliveryOnboardingStatus",
    );
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const walletData = await computeRiderWalletData(req.userId);

    return res.status(200).json({
      success: true,
      partner: {
        id: user._id,
        name: user.fullName,
        mobile: user.mobile,
        vehicleType: user.vehicleType || "",
        vehicleNumber: user.vehicleNumber || "",
        deliveryOnboardingStatus:
          user.deliveryOnboardingStatus || "not_submitted",
        bankDetails: user.bankDetails || null,
      },
      ...walletData,
    });
  } catch (error) {
    console.error("Get Delivery Partner Earnings Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch delivery earnings",
    });
  }
};

export const requestDeliveryPayout = async (req, res) => {
  return withResourceLock(`rider-payout:${req.userId}`, async () => {
    try {
      const { amount, accountDetails, note } = req.body || {};
      const walletData = await computeRiderWalletData(req.userId);
      const available = walletData.summary.availableForCashout;

      const reqAmount =
        amount !== undefined && amount !== ""
          ? Math.round(Number(amount))
          : available;

      if (!Number.isFinite(reqAmount) || reqAmount <= 0) {
        return res.status(400).json({
          success: false,
          message: "Please enter a valid payout amount.",
        });
      }
      if (reqAmount > available) {
        return res.status(400).json({
          success: false,
          message: `Insufficient withdrawable balance. Available: ₹${available}`,
        });
      }
      if (!String(accountDetails || "").trim()) {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid UPI ID or bank account.",
        });
      }

      const payout = await Payout.create({
        recipientRole: "deliveryBoy",
        recipientUser: req.userId,
        type: "rider_cashout",
        amount: reqAmount,
        accountDetails: String(accountDetails).trim(),
        note: String(note || "Delivery Partner Instant Cashout").trim(),
        status: "processed",
        referenceId: `VINGO_RIDER_${Date.now()}`,
        createdBy: req.userId,
        processedAt: new Date(),
      });

      return res.status(201).json({
        success: true,
        message: `₹${reqAmount.toLocaleString("en-IN")} transferred to ${String(accountDetails).trim()}!`,
        payout,
        availableForCashout: Math.max(0, available - reqAmount),
      });
    } catch (error) {
      console.error("Rider Payout Error:", error.message);
      return res.status(500).json({
        success: false,
        message: "Failed to process rider cashout",
      });
    }
  });
};

export const settleDeliveryCodCash = async (req, res) => {
  return withResourceLock(`rider-cod:${req.userId}`, async () => {
    try {
      const { amount, accountDetails, note } = req.body || {};
      const walletData = await computeRiderWalletData(req.userId);
      const dueAmount = walletData.summary.codSettlementDue;

      if (dueAmount <= 0) {
        return res.status(400).json({
          success: false,
          message: "No COD cash deposit is currently due.",
        });
      }

      const depositAmount =
        amount !== undefined && amount !== ""
          ? Math.round(Number(amount))
          : dueAmount;

      if (
        !Number.isFinite(depositAmount) ||
        depositAmount <= 0 ||
        depositAmount > dueAmount
      ) {
        return res.status(400).json({
          success: false,
          message: `Deposit amount must be between ₹1 and ₹${dueAmount}.`,
        });
      }

      const payout = await Payout.create({
        recipientRole: "deliveryBoy",
        recipientUser: req.userId,
        type: "cod_deposit",
        amount: depositAmount,
        accountDetails: String(accountDetails || "vingo.cod@icici").trim(),
        note: String(note || "COD Floating Cash Settlement to Vingo").trim(),
        status: "processed",
        referenceId: `VINGO_COD_${Date.now()}`,
        createdBy: req.userId,
        processedAt: new Date(),
      });

      return res.status(201).json({
        success: true,
        message: `COD cash deposit of ₹${depositAmount.toLocaleString("en-IN")} settled successfully!`,
        payout,
        codSettlementDue: Math.max(0, dueAmount - depositAmount),
      });
    } catch (error) {
      console.error("Rider COD Deposit Error:", error.message);
      return res.status(500).json({
        success: false,
        message: "Failed to settle COD cash",
      });
    }
  });
};
