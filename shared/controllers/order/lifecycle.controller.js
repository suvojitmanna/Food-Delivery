import Order from "../../models/order.model.js";
import Shop from "../../models/shop.model.js";
import Item from "../../models/item.model.js";
import User from "../../models/user.model.js";
import DeliverAssignment from "../../models/deliveryAssignment.model.js";
import {
  emitItemStockUpdates,
  restoreOrderItemsStock,
} from "../../utils/itemStock.js";
import { withResourceLock } from "../../utils/asyncLock.js";
import { isValidObjectId } from "../../utils/cryptoUtils.js";
import {
  ORDER_CUSTOMER_FIELDS,
  ORDER_OWNER_FIELDS,
  sanitizeOrderForViewer,
} from "../../utils/sanitize.js";
import { isProduction } from "../../config/env.js";
import {
  emitToCustomer,
  emitToShopOwner,
  getRazorpayInstance,
  restoreCancelledOrderStock,
  revertCouponUsageIfApplied,
  revertUserGoldSavingsIfCredited,
} from "./helpers.js";

const NON_CANCELLABLE_STATUSES = new Set([
  "delivered",
  "picked",
  "picked_up",
  "out for delivery",
  "out_for_delivery",
]);

const ALLOWED_ORDER_STATUSES = new Set([
  "pending",
  "placed",
  "accepted",
  "confirmed",
  "preparing",
  "processing",
  "ready",
  "picked",
  "picked_up",
  "out for delivery",
  "out_for_delivery",
  "delivered",
  "cancelled",
]);

const notifyCancelledAssignments = async (orderId, io) => {
  const assignments = await DeliverAssignment.find({
    order: orderId,
    status: { $in: ["broadcasted", "assigned", "picked"] },
  });

  for (const assignment of assignments) {
    assignment.status = "cancelled";
    await assignment.save();

    const cancelPayload = {
      orderId: orderId.toString(),
      assignmentId: assignment._id.toString(),
      shopOrderId: assignment.shopOrderId?.toString(),
      status: "cancelled",
    };

    if (io && assignment.assignedTo) {
      const deliveryBoy = await User.findById(assignment.assignedTo).select(
        "socketId",
      );
      if (deliveryBoy?.socketId) {
        io.to(deliveryBoy.socketId).emit("order-cancelled", cancelPayload);
      }
      io.to(assignment.assignedTo.toString()).emit(
        "order-cancelled",
        cancelPayload,
      );
    }

    if (io && assignment.broadcastedTo?.length) {
      const deliveryBoys = await User.find({
        _id: { $in: assignment.broadcastedTo },
      }).select("socketId");
      deliveryBoys.forEach((boy) => {
        if (boy.socketId) {
          io.to(boy.socketId).emit("order-cancelled", cancelPayload);
        }
        io.to(boy._id.toString()).emit("order-cancelled", cancelPayload);
      });
    }
  }
};

export const cancelOrder = async (req, res) => {
  const { orderId } = req.params;
  if (!isValidObjectId(orderId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid order ID",
    });
  }

  return withResourceLock(`order-cancel:${orderId}`, async () => {
    try {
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

      const currentStatus = String(order.orderStatus || "").toLowerCase();
      const anyDispatchedOrDelivered =
        NON_CANCELLABLE_STATUSES.has(currentStatus) ||
        (order.shopOrders || []).some((so) =>
          NON_CANCELLABLE_STATUSES.has(String(so.status || "").toLowerCase()),
        );
      if (anyDispatchedOrDelivered) {
        return res.status(400).json({
          success: false,
          message:
            "This order cannot be cancelled because it is already out for delivery or delivered.",
        });
      }

      const io = req.app.get("io");

      if (
        order.paymentMethod === "cod" ||
        order.orderStatus === "payment_pending"
      ) {
        order.orderStatus = "cancelled";
        order.shopOrders.forEach((shopOrder) => {
          shopOrder.status = "cancelled";
        });

        await order.save();
        await restoreCancelledOrderStock(order, io);
        await revertUserGoldSavingsIfCredited(order, io);
        await revertCouponUsageIfApplied(order);
        await notifyCancelledAssignments(order._id, io);

        const populatedOrder = await Order.findById(order._id)
          .populate("deliveryAddress")
          .populate("shopOrders.shop")
          .populate("shopOrders.owner", ORDER_OWNER_FIELDS)
          .populate("shopOrders.assignDeliveryBoy", "fullName socketId")
          .populate("user", ORDER_CUSTOMER_FIELDS);

        const safeOrder = sanitizeOrderForViewer(populatedOrder, {
          viewerRole: "user",
          isOrderOwner: true,
        });

        if (io && safeOrder) {
          io.to(`order_${order._id}`).emit("order-cancelled", {
            orderId: order._id.toString(),
            status: "cancelled",
          });
          safeOrder.shopOrders.forEach((shopOrder) => {
            emitToShopOwner(io, shopOrder, "order-cancelled", {
              orderId: safeOrder._id.toString(),
              shopId: (shopOrder.shop?._id || shopOrder.shop)?.toString(),
              status: "cancelled",
              order: safeOrder,
            });
          });
        }

        return res.status(200).json({
          success: true,
          message: "Order cancelled successfully",
          order: safeOrder,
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

        const razorpayInstance = getRazorpayInstance();
        if (!razorpayInstance) {
          return res.status(503).json({
            success: false,
            message: "Refund service unavailable.",
          });
        }

        if (order.refundStatus === "processed") {
          return res.status(200).json({
            success: true,
            message: "Order already cancelled and refunded.",
            order: sanitizeOrderForViewer(order, {
              viewerRole: "user",
              isOrderOwner: true,
            }),
          });
        }

        const refunds = await razorpayInstance.payments.fetchMultipleRefund(
          order.razorpayPaymentId,
        );
        const existingRefund = refunds.items?.find(
          (r) => r.status === "processed" || r.status === "pending",
        );

        let refundResult = existingRefund;
        if (!refundResult) {
          refundResult = await razorpayInstance.payments.refund(
            order.razorpayPaymentId,
            {
              amount: Math.round(Number(order.totalAmount) * 100),
              notes: {
                orderId: order._id.toString(),
                reason: "Customer cancelled order",
              },
            },
          );
        }

        order.orderStatus = "cancelled";
        order.paymentStatus = "refunded";
        order.payment = false;
        order.refundStatus =
          refundResult.status === "processed" ? "processed" : "pending";
        order.refundId = refundResult.id;
        order.refundedAmount = refundResult.amount / 100;
        order.shopOrders.forEach((shopOrder) => {
          shopOrder.status = "cancelled";
        });

        await order.save();
        await restoreCancelledOrderStock(order, io);
        await revertUserGoldSavingsIfCredited(order, io);
        await revertCouponUsageIfApplied(order);
        await notifyCancelledAssignments(order._id, io);

        const populatedOrder = await Order.findById(order._id)
          .populate("deliveryAddress")
          .populate("shopOrders.shop")
          .populate("shopOrders.owner", ORDER_OWNER_FIELDS)
          .populate("user", ORDER_CUSTOMER_FIELDS);

        const safeOrder = sanitizeOrderForViewer(populatedOrder, {
          viewerRole: "user",
          isOrderOwner: true,
        });

        if (io && safeOrder) {
          io.to(`order_${order._id}`).emit("order-cancelled", {
            orderId: order._id.toString(),
            status: "cancelled",
          });
          safeOrder.shopOrders.forEach((shopOrder) => {
            emitToShopOwner(io, shopOrder, "order-cancelled", {
              orderId: safeOrder._id.toString(),
              shopId: (shopOrder.shop?._id || shopOrder.shop)?.toString(),
              status: "cancelled",
              order: safeOrder,
            });
          });
        }

        return res.status(200).json({
          success: true,
          message: existingRefund
            ? "Order cancelled. Refund already processed."
            : "Order cancelled and refund initiated successfully.",
          order: safeOrder,
        });
      }

      return res.status(400).json({
        success: false,
        message: "Invalid payment method",
      });
    } catch (error) {
      console.error("Cancel order / refund error:", error.message);
      return res.status(500).json({
        success: false,
        message: isProduction() ? "Failed to cancel order" : error.message,
      });
    }
  });
};

export const getPlaceOrder = async (req, res) => {
  try {
    const user = await User.findById(req.userId).select("role");
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    let filteredOrders = [];
    if (user.role === "user") {
      const orders = await Order.find({
        user: req.userId,
        hiddenByCustomer: { $ne: true },
      })
        .populate("deliveryAddress")
        .populate("shopOrders.shop", "name image address location")
        .populate("shopOrders.owner", ORDER_OWNER_FIELDS)
        .populate(
          "shopOrders.assignDeliveryBoy",
          "fullName email mobile profilePic location vehicleNumber",
        )
        .populate({
          path: "shopOrders.assignment",
          populate: [
            {
              path: "broadcastedTo",
              select: "fullName email mobile location profilePic vehicleNumber",
            },
            {
              path: "assignedTo",
              select: "fullName email mobile location profilePic vehicleNumber",
            },
          ],
        })
        .sort({ createdAt: -1 });

      filteredOrders = orders.map((order) =>
        sanitizeOrderForViewer(order, {
          viewerRole: "user",
          isOrderOwner: true,
        }),
      );
    } else {
      const orders = await Order.find({
        "shopOrders.owner": req.userId,
      })
        .populate("deliveryAddress")
        .populate("shopOrders.shop", "name image address location")
        .populate("shopOrders.owner", ORDER_OWNER_FIELDS)
        .populate(
          "shopOrders.assignDeliveryBoy",
          "fullName email mobile profilePic location vehicleNumber",
        )
        .populate({
          path: "shopOrders.assignment",
          populate: [
            {
              path: "broadcastedTo",
              select: "fullName email mobile location profilePic vehicleNumber",
            },
            {
              path: "assignedTo",
              select: "fullName email mobile location profilePic vehicleNumber",
            },
          ],
        })
        .populate("user", ORDER_CUSTOMER_FIELDS)
        .sort({ createdAt: -1 });

      filteredOrders = orders.map((order) => {
        const plain = sanitizeOrderForViewer(order, {
          viewerRole: user.role,
          isOrderOwner: false,
        });
        return {
          ...plain,
          shopOrders: (plain.shopOrders || []).filter((o) => {
            const ownerId = (o.owner?._id || o.owner)?.toString();
            return ownerId === req.userId.toString();
          }),
        };
      });
    }

    return res.status(200).json({
      success: true,
      totalOrders: filteredOrders.length,
      orders: filteredOrders,
    });
  } catch (error) {
    console.error("Get Orders Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch orders.",
    });
  }
};

export const deleteOrder = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID",
      });
    }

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

    const status = String(order.orderStatus || "").toLowerCase();
    const isTerminalOrDraft =
      status === "delivered" ||
      status === "cancelled" ||
      status === "payment_pending";
    if (!isTerminalOrDraft) {
      return res.status(400).json({
        success: false,
        message: "Active orders cannot be deleted. Cancel the order first.",
      });
    }

    if (status === "payment_pending" && order.paymentStatus !== "paid") {
      await Order.findByIdAndDelete(id);
    } else {
      order.hiddenByCustomer = true;
      await order.save();
    }

    return res.status(200).json({
      success: true,
      message: "Order deleted successfully",
      orderId: id,
    });
  } catch (error) {
    console.error("Delete Order Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

export const updateOrderStatus = async (req, res) => {
  try {
    const { orderId, shopId } = req.params;
    const { status } = req.body || {};

    if (!isValidObjectId(orderId) || !isValidObjectId(shopId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order or shop ID",
      });
    }

    if (!status || !ALLOWED_ORDER_STATUSES.has(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order status value",
      });
    }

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
      (o) => (o.shop?._id || o.shop)?.toString() === shopId.toString(),
    );
    if (!shopOrder) {
      return res.status(404).json({
        success: false,
        message: "Shop order not found",
      });
    }

    const callerIsOwner = shopOrder.owner?.toString() === req.userId.toString();
    const callerIsAdmin = req.user?.role === "admin";
    if (!callerIsOwner && !callerIsAdmin) {
      return res.status(403).json({
        success: false,
        message: "Unauthorized: you do not own this restaurant order",
      });
    }

    const prevShopOrderStatus = shopOrder.status;
    shopOrder.status = status;
    if (req.body.prepTimeMinutes !== undefined) {
      const prepMins = Math.max(
        5,
        Math.min(180, Number(req.body.prepTimeMinutes) || 20),
      );
      shopOrder.prepTimeMinutes = prepMins;
      shopOrder.estimatedReadyAt = new Date(Date.now() + prepMins * 60 * 1000);
    }

    if (status === "cancelled") {
      if (order.shopOrders.every((so) => so.status === "cancelled")) {
        order.orderStatus = "cancelled";
      }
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
      if (order.orderStatus === "cancelled") {
        await revertUserGoldSavingsIfCredited(order, io);
        await revertCouponUsageIfApplied(order);
      }
    } else if (status === "out for delivery" || status === "out_for_delivery") {
      order.orderStatus = "out for delivery";
    } else if (status === "accepted" || status === "confirmed") {
      order.orderStatus = "confirmed";
    } else if (status === "preparing" || status === "processing") {
      order.orderStatus = "preparing";
    } else if (
      status === "ready" ||
      status === "picked" ||
      status === "picked_up"
    ) {
      order.orderStatus = "ready";
    } else if (status === "delivered") {
      if (order.shopOrders.every((so) => so.status === "delivered")) {
        order.orderStatus = "delivered";
      }
    }

    let deliveryBoyPayload = [];
    let assignment = null;

    if (status === "out for delivery" || status === "ready") {
      if (shopOrder.assignment) {
        assignment = await DeliverAssignment.findById(shopOrder.assignment)
          .populate(
            "broadcastedTo",
            "fullName mobile email location profilePic vehicleNumber",
          )
          .populate(
            "assignedTo",
            "fullName mobile email location profilePic vehicleNumber",
          );
      }
      if (!assignment) {
        assignment = await DeliverAssignment.findOne({
          order: order._id,
          shopOrderId: shopOrder._id,
        })
          .populate(
            "broadcastedTo",
            "fullName mobile email location profilePic vehicleNumber",
          )
          .populate(
            "assignedTo",
            "fullName mobile email location profilePic vehicleNumber",
          );
      }

      if (
        !assignment ||
        assignment.status === "cancelled" ||
        assignment.status === "expired"
      ) {
        const address = order.deliveryAddress || {};
        const shopLocation = shopOrder.shop?.location || {};
        const rawLng =
          address.longitude ??
          address.location?.coordinates?.[0] ??
          shopLocation.longitude;
        const rawLat =
          address.latitude ??
          address.location?.coordinates?.[1] ??
          shopLocation.latitude;
        const lng = Number(rawLng);
        const lat = Number(rawLat);

        let nearbyDeliveryBoys = [];
        if (
          Number.isFinite(lng) &&
          Number.isFinite(lat) &&
          (lng !== 0 || lat !== 0)
        ) {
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
            console.warn(
              "Geospatial delivery boy query failed, falling back to all:",
              geoErr.message,
            );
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
      .populate("shopOrders.owner", ORDER_OWNER_FIELDS)
      .populate(
        "shopOrders.assignDeliveryBoy",
        "fullName email mobile location profilePic vehicleNumber socketId",
      )
      .populate({
        path: "shopOrders.assignment",
        populate: [
          {
            path: "broadcastedTo",
            select: "fullName email mobile location profilePic vehicleNumber",
          },
          {
            path: "assignedTo",
            select: "fullName email mobile location profilePic vehicleNumber",
          },
        ],
      })
      .populate("user", `${ORDER_CUSTOMER_FIELDS} socketId`);

    const safeOrder = sanitizeOrderForViewer(populatedOrder, {
      viewerRole: req.user?.role || "owner",
      isOrderOwner: false,
    });
    const updatedShopOrder = safeOrder.shopOrders.find(
      (o) => (o.shop?._id || o.shop)?.toString() === shopId.toString(),
    );

    if (io && populatedOrder) {
      populatedOrder.shopOrders.forEach((so, index) => {
        const safeSo = safeOrder.shopOrders[index] || so;
        const userId = populatedOrder.user?._id?.toString();
        const statusPayload = {
          orderId: populatedOrder._id.toString(),
          shopId: so.shop?._id?.toString(),
          status: so.status,
          orderStatus: populatedOrder.orderStatus,
          userId,
          assignDeliveryBoy: safeSo.assignDeliveryBoy,
          assignment: safeSo.assignment,
        };

        emitToCustomer(io, populatedOrder.user, "update-status", statusPayload);
        io.to(`order_${populatedOrder._id}`).emit(
          "update-status",
          statusPayload,
        );
        emitToShopOwner(io, so, "update-status", statusPayload);

        if (so.status === "cancelled") {
          emitToShopOwner(io, so, "order-cancelled", {
            orderId: populatedOrder._id.toString(),
            shopId: (so.shop?._id || so.shop)?.toString(),
            status: "cancelled",
            order: safeOrder,
          });
        }
      });
    }

    return res.status(200).json({
      success: true,
      message: "Order status updated successfully",
      shopOrder: updatedShopOrder,
      assignDeliveryBoy:
        updatedShopOrder?.assignDeliveryBoy ||
        updatedShopOrder?.assignment?.assignedTo ||
        null,
      assignment: updatedShopOrder?.assignment || assignment,
      availableBoys: deliveryBoyPayload,
    });
  } catch (error) {
    console.error("Update Order Status Error:", error.message);
    return res.status(500).json({
      success: false,
      message: isProduction() ? "Failed to update order status" : error.message,
    });
  }
};

export const getOrderById = async (req, res) => {
  try {
    const { orderId } = req.params;
    if (!isValidObjectId(orderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID",
      });
    }

    const order = await Order.findById(orderId)
      .populate("user", ORDER_CUSTOMER_FIELDS)
      .populate("deliveryAddress")
      .populate({ path: "shopOrders.shop", model: "Shop" })
      .populate({
        path: "shopOrders.assignDeliveryBoy",
        model: "User",
        select: "fullName email mobile location profilePic vehicleNumber",
      })
      .populate({
        path: "shopOrders.assignment",
        populate: [
          {
            path: "broadcastedTo",
            select: "fullName email mobile location profilePic vehicleNumber",
          },
          {
            path: "assignedTo",
            select: "fullName email mobile location profilePic vehicleNumber",
          },
        ],
      })
      .populate({
        path: "shopOrders.owner",
        model: "User",
        select: "fullName email mobile profilePic",
      })
      .populate({ path: "shopOrders.items.item", model: "Item" });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    const callerId = req.userId.toString();
    const isOrderOwner = order.user?._id?.toString() === callerId;
    const isShopOwner = (order.shopOrders || []).some(
      (so) => (so.owner?._id || so.owner)?.toString() === callerId,
    );
    const isAssignedRider = (order.shopOrders || []).some(
      (so) =>
        (so.assignDeliveryBoy?._id || so.assignDeliveryBoy)?.toString() ===
        callerId,
    );
    const isAdmin = req.user?.role === "admin";

    let isBroadcastedRider = false;
    if (!isOrderOwner && !isShopOwner && !isAssignedRider && !isAdmin) {
      isBroadcastedRider = Boolean(
        await DeliverAssignment.exists({
          order: order._id,
          broadcastedTo: req.userId,
        }),
      );
    }

    if (
      !isAdmin &&
      !isOrderOwner &&
      !isShopOwner &&
      !isAssignedRider &&
      !isBroadcastedRider
    ) {
      return res.status(403).json({
        success: false,
        message: "Unauthorized access to order",
      });
    }

    return res.status(200).json({
      success: true,
      order: sanitizeOrderForViewer(order, {
        viewerRole: req.user?.role || "user",
        isOrderOwner,
      }),
    });
  } catch (error) {
    console.error("Get Order By Id Error:", error.message);
    return res.status(500).json({
      success: false,
      message: isProduction() ? "Failed to fetch order" : error.message,
    });
  }
};

export const rateOrder = async (req, res) => {
  try {
    const { orderId } = req.params;
    if (!isValidObjectId(orderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID",
      });
    }

    const { rating, ratingComment, deliveryRating, deliveryComment } =
      req.body || {};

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

    const isDelivered =
      order.orderStatus === "delivered" ||
      (order.shopOrders || []).some((so) => so.status === "delivered");
    if (!isDelivered) {
      return res.status(400).json({
        success: false,
        message: "You can only rate an order after delivery.",
      });
    }

    if (rating) {
      const previousRating = order.rating;
      const clampedRating = Math.min(5, Math.max(1, Number(rating)));
      order.rating = clampedRating;
      order.ratingComment = String(ratingComment || "").trim();

      if (Array.isArray(order.shopOrders)) {
        for (const so of order.shopOrders) {
          const shopId = so.shop?._id || so.shop;
          if (!shopId) continue;
          const shop = await Shop.findById(shopId);
          if (!shop) continue;

          const currentTotal = shop.totalReviews || 0;
          const currentRating = shop.rating || 4.2;
          if (previousRating != null && currentTotal > 0) {
            const adjusted =
              (currentRating * currentTotal - previousRating + clampedRating) /
              currentTotal;
            shop.rating = Number(adjusted.toFixed(1));
          } else {
            const newTotal = currentTotal + 1;
            const newRating = Number(
              (
                (currentRating * currentTotal + clampedRating) /
                newTotal
              ).toFixed(1),
            );
            shop.rating = newRating;
            shop.totalReviews = newTotal;
          }
          await shop.save();
        }
      }
    }

    if (deliveryRating) {
      order.deliveryRating = Math.min(5, Math.max(1, Number(deliveryRating)));
      order.deliveryComment = String(deliveryComment || "").trim();
    }

    await order.save();

    const populatedOrder = await Order.findById(orderId)
      .populate("deliveryAddress")
      .populate("shopOrders.shop")
      .populate("shopOrders.assignDeliveryBoy", "fullName mobile profilePic");

    return res.status(200).json({
      success: true,
      message: "Thank you for rating your order!",
      order: sanitizeOrderForViewer(populatedOrder, {
        viewerRole: "user",
        isOrderOwner: true,
      }),
    });
  } catch (error) {
    console.error("Rate order error:", error.message);
    return res.status(500).json({
      success: false,
      message: isProduction() ? "Failed to rate order" : error.message,
    });
  }
};
