import Order from "../models/order.model.js";
import Shop from "../models/shop.model.js";
import User from "../models/user.model.js";
import DeliveryAddress from "../models/address.model.js";
import DeliverAssignment from "../models/deliveryAssignment.model.js";
import mongoose from "mongoose";
import { sendDeliveryOtpMail } from "../utils/mail.js";
import dotenv from "dotenv"
import Razorpay from "razorpay";
import crypto from "crypto";

dotenv.config()

const instance = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
});

export const placeOrder = async (req, res) => {
    try {
        const {
            cartItems,
            paymentMethod,
            deliveryAddress,
            tipAmount,
            cookingInstruction,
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
        const shopOrders = await Promise.all(
            Object.keys(groupedItems).map(async (shopId) => {
                const shop = await Shop.findById(shopId).populate("owner");
                if (!shop) {
                    throw new Error("Shop not found");
                }
                const items = groupedItems[shopId];
                const subtotal = items.reduce(
                    (sum, item) =>
                        sum +
                        Number(item.price) *
                        Number(item.quantity), 0
                );
                return {
                    shop: shop._id,
                    owner: shop.owner._id,
                    subtotal,
                    deliveryFee: Number(shop.deliveryFee || 0),
                    items: items.map((item) => ({
                        item: item.item || item._id,
                        name: item.name,
                        image: item.image,
                        price: Number(item.price),
                        quantity: Number(item.quantity),
                    })),
                };
            })
        );
        const itemTotal = shopOrders.reduce(
            (sum, shopOrder) => sum + Number(shopOrder.subtotal), 0);
        const deliveryFee = shopOrders.reduce(
            (sum, shopOrder) => sum + Number(shopOrder.deliveryFee || 0), 0);
        const platformFee = 8;
        const gst = Math.round(itemTotal * 0.06);
        const tip = Number(tipAmount || 0);
        const calculatedTotal = itemTotal + deliveryFee + platformFee + gst + tip;
        const orderData = {
            user: req.userId,
            deliveryAddress,
            itemTotal,
            deliveryFee,
            platformFee,
            gst,
            tipAmount: tip,
            cookingInstruction:
                cookingInstruction || "",
            totalAmount: calculatedTotal,
            shopOrders,
        };
        if (paymentMethod === "cod") {
            const createdOrder = await Order.create({
                ...orderData,
                paymentMethod: "cod",
                paymentStatus: "pending",
                orderStatus: "pending",
                payment: false,
            });

            const order = await Order.findById(createdOrder._id)
                .populate("deliveryAddress")
                .populate("shopOrders.shop")
                .populate("shopOrders.owner", "fullName socketId")
                .populate("user", "fullName email mobile profilePic")

            const io = req.app.get("io");
            if (io) {
                order.shopOrders.forEach((shopOrder) => {
                    const ownerSocketId = shopOrder.owner?.socketId;
                    if (ownerSocketId) {
                        io.to(ownerSocketId).emit("newOrder", {
                            _id: order._id,

                            paymentMethod: order.paymentMethod,
                            paymentStatus: order.paymentStatus,
                            orderStatus: order.orderStatus,

                            // ADD THESE
                            itemTotal: order.itemTotal,
                            deliveryFee: order.deliveryFee,
                            platformFee: order.platformFee,
                            gst: order.gst,
                            packingFee: order.packingFee,
                            tipAmount: order.tipAmount,
                            couponDiscount: order.couponDiscount,

                            // ⭐ IMPORTANT
                            totalAmount: order.totalAmount,

                            user: order.user,
                            deliveryAddress: order.deliveryAddress,

                            createdAt: order.createdAt,

                            shopOrders: [shopOrder],
                        });
                    } else {
                        console.log(
                            "Owner is offline / no socketId:",
                            shopOrder.owner?._id
                        );
                    }
                });
            }

            return res.status(201).json({
                success: true,
                paymentRequired: false,
                order,
            });
        }

        if (paymentMethod === "online") {
            const razorpayOrder =
                await instance.orders.create({
                    amount: Math.round(
                        calculatedTotal * 100
                    ),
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
            });
            const order = await Order.findById(
                createdOrder._id
            )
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
        console.error(
            "Place order error:",
            error
        );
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
        const generatedSignature = crypto.createHmac("sha256",
            process.env.RAZORPAY_KEY_SECRET
        ).update(
            order.razorpayOrderId + "|" + razorpay_payment_id
        ).digest("hex");

        if (generatedSignature !== razorpay_signature) {
            return res.status(400).json({
                success: false,
                message: "Payment verification failed",
            });
        }

        order.paymentMethod = "online";
        order.paymentStatus = "paid";
        order.payment = true;
        order.orderStatus = "pending";
        order.razorpayPaymentId = razorpay_payment_id;
        order.razorpaySignature = razorpay_signature;

        await order.save();
        const populatedOrder = await Order.findById(
            order._id
        )
            .populate("deliveryAddress")
            .populate("shopOrders.shop")
            .populate("shopOrders.owner");

        const io = req.app.get("io");
        if (io) {
            populatedOrder.shopOrders.forEach(
                (shopOrder) => {
                    const ownerSocketId =
                        shopOrder.owner?.socketId;

                    if (ownerSocketId) {
                        io.to(ownerSocketId).emit("newOrder", {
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
                            totalAmount: populatedOrder.totalAmount,

                            user: populatedOrder.user,
                            deliveryAddress: populatedOrder.deliveryAddress,
                            createdAt: populatedOrder.createdAt,

                            shopOrders: [shopOrder],
                        });
                        console.log(
                            "New paid online order sent to owner:", ownerSocketId);
                    } else {
                        console.log("Owner offline / no socketId:", shopOrder.owner?._id);
                    }
                }
            );
        }
        return res.status(200).json({
            success: true,
            message: "Payment verified successfully",
            order: populatedOrder,
        });
    } catch (error) {
        console.error(
            "Razorpay verification error:",
            error
        );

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
        if (
            order.user.toString() !==
            req.userId.toString()
        ) {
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
        await Order.findByIdAndDelete(orderId);
        return res.status(200).json({
            success: true,
            message: "Payment failed. Order was not placed.",
        });
    } catch (error) {
        console.error(
            "Payment failed error:",
            error,
        );
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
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
            const populatedOrder = await Order.findById(order._id)
                .populate("deliveryAddress")
                .populate("shopOrders.shop")
                .populate("shopOrders.owner", "fullName socketId")
                .populate("shopOrders.assignDeliveryBoy", "fullName socketId")
                .populate("user", "fullName email mobile profilePic")

            const assignments = await DeliverAssignment.find({
                order: order._id,
                status: {
                    $in: [
                        "broadcasted",
                        "assigned",
                        "picked",
                    ],
                },
            });

            for (const assignment of assignments) {
                assignment.status = "cancelled";
                await assignment.save();
                if (io && assignment.assignedTo) {
                    const deliveryBoy = await User.findById(
                        assignment.assignedTo
                    ).select("socketId");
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
                populatedOrder.shopOrders.forEach(
                    (shopOrder) => {
                        const ownerSocketId =
                            shopOrder.owner?.socketId;
                        if (ownerSocketId) {
                            io.to(ownerSocketId).emit("order-cancelled", {
                                orderId: populatedOrder._id.toString(),
                                shopId: shopOrder.shop?._id?.toString(),
                                status: "cancelled",
                            });
                            console.log("Cancellation sent to owner:", ownerSocketId);
                        }
                    }
                );
            }
            return res.status(200).json({
                success: true,
                message: "Order cancelled successfully",
                order,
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
                    message:
                        "Razorpay payment ID not found",
                });
            }
            if (order.refundStatus === "processed") {
                return res.status(200).json({
                    success: true,
                    message:
                        "Order already cancelled and refunded.",
                    order,
                });
            }
            const refunds =
                await instance.payments.fetchMultipleRefund(
                    order.razorpayPaymentId
                );
            const existingRefund = refunds.items?.find((refund) =>
                refund.status === "processed" ||
                refund.status === "pending"
            );
            if (existingRefund) {
                order.orderStatus = "cancelled";
                order.paymentStatus = "refunded";
                order.payment = false;
                order.refundStatus =
                    existingRefund.status === "processed" ? "processed" : "pending";
                order.refundId = existingRefund.id;
                order.refundedAmount = existingRefund.amount / 100;
                order.shopOrders.forEach((shopOrder) => { shopOrder.status = "cancelled" });
                await order.save();
                const assignments =
                    await DeliverAssignment.find({
                        order: order._id, status: {
                            $in: [
                                "broadcasted",
                                "assigned",
                                "picked",
                            ],
                        },
                    });

                for (const assignment of assignments) {
                    assignment.status = "cancelled";
                    await assignment.save();

                    if (io && assignment.broadcastedTo?.length) {
                        const deliveryBoys =
                            await User.find({
                                _id: {
                                    $in:
                                        assignment.broadcastedTo,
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
                const populatedOrder =
                    await Order.findById(order._id)
                        .populate("deliveryAddress")
                        .populate("shopOrders.shop")
                        .populate("shopOrders.owner", "fullName socketId")
                        .populate("user", "fullName email mobile profilePic");
                if (io) {
                    populatedOrder.shopOrders.forEach((shopOrder) => {
                        const ownerSocketId = shopOrder.owner?.socketId;
                        if (ownerSocketId) {
                            io.to(ownerSocketId).emit("order-cancelled", {
                                orderId: populatedOrder._id.toString(),
                                shopId: shopOrder.shop?._id?.toString(),
                                status: "cancelled",
                            });
                        }
                    });
                }

                return res.status(200).json({
                    success: true,
                    message: "Order cancelled. Refund already processed.",
                    order,
                });
            }
            const refund =
                await instance.payments.refund(order.razorpayPaymentId, {
                    amount: Math.round(order.totalAmount * 100),
                    notes: { orderId: order._id.toString(), reason: "Customer cancelled order", },
                })
            order.orderStatus = "cancelled";
            order.paymentStatus = "refunded";
            order.payment = false;
            order.refundStatus = refund.status === "processed" ? "processed" : "pending";
            order.refundId = refund.id;
            order.refundedAmount = refund.amount / 100;
            order.shopOrders.forEach((shopOrder) => {
                shopOrder.status = "cancelled";
            });

            await order.save();
            const assignments =
                await DeliverAssignment.find({
                    order: order._id,
                    status: {
                        $in: [
                            "broadcasted",
                            "assigned",
                            "picked",
                        ],
                    },
                });

            for (const assignment of assignments) {
                assignment.status = "cancelled";
                await assignment.save();
                if (io && assignment.broadcastedTo?.length) {
                    const deliveryBoys =
                        await User.find({
                            _id: {
                                $in:
                                    assignment.broadcastedTo,
                            },
                        }).select("socketId");

                    deliveryBoys.forEach((boy) => {
                        if (boy.socketId) {
                            io.to(boy.socketId).emit("order-cancelled", {
                                orderId: order._id.toString(),
                                assignmentId: assignment._id.toString(),
                                shopOrderId: assignment.shopOrderId?.toString(),
                                status: "cancelled",
                            })
                        }
                    });
                }

                if (io && assignment.assignedTo) {
                    const deliveryBoy = await User.findById(assignment.assignedTo).select("socketId");

                    if (deliveryBoy?.socketId) {
                        io.to(deliveryBoy.socketId).emit("order-cancelled",
                            {
                                orderId: order._id.toString(),
                                assignmentId: assignment._id.toString(),
                                shopOrderId: assignment.shopOrderId?.toString(),
                                status: "cancelled",
                            }
                        );
                    }
                }
            }
            const populatedOrder =
                await Order.findById(order._id)
                    .populate("deliveryAddress")
                    .populate("shopOrders.shop")
                    .populate("shopOrders.owner", "fullName socketId"
                    )
                    .populate("user", "fullName email mobile profilePic"
                    );
            if (io) {
                populatedOrder.shopOrders.forEach((shopOrder) => {
                    const ownerSocketId = shopOrder.owner?.socketId;
                    if (ownerSocketId) {
                        io.to(ownerSocketId).emit("order-cancelled", {
                            orderId: populatedOrder._id.toString(),
                            shopId: shopOrder.shop?._id?.toString(),
                            status: "cancelled",
                        });

                        console.log("Cancellation sent to owner:", ownerSocketId);
                    }
                });
            }
            return res.status(200).json({
                success: true,
                message: "Order cancelled and refund initiated successfully.",
                order,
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
                .populate("shopOrders.owner", "name email mobile")
                .sort({ createdAt: -1 });
            filteredOrders = orders;
        } else {
            orders = await Order.find({
                "shopOrders.owner": req.userId,
            })
                .populate("deliveryAddress")
                .populate("shopOrders.shop", "name image address location")
                .populate("shopOrders.owner", "fullName email mobile profilePic")
                .populate("shopOrders.assignDeliveryBoy", "fullName email mobile ")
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
                createdAt: order.createdAt,
                updatedAt: order.updatedAt,
                shopOrders: order.shopOrders.filter((o) =>
                    o.owner._id.equals(req.userId)
                ),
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
        const deletedOrder = await Order.findByIdAndDelete(id);
        if (!deletedOrder) {
            return res.status(404).json({
                success: false,
                message: "Order not found",
            });
        }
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
            (o) => o.shop?._id?.toString() === shopId
        );
        if (!shopOrder) {
            return res.status(404).json({
                success: false,
                message: "Shop order not found",
            });
        }
        shopOrder.status = status;
        if (status === "cancelled") {
            order.orderStatus = "cancelled";
        }

        let deliveryBoyPayload = [];
        let assignment = null;

        if (status === "out for delivery" && !shopOrder.assignment) {
            const { longitude, latitude } = order.deliveryAddress;
            const lng = Number(longitude);
            const lat = Number(latitude);
            if (Number.isNaN(lng) || Number.isNaN(lat)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid delivery coordinates",
                });
            }

            const nearbyDeliveryBoys = await User.find({
                role: "deliveryBoy",
                location: {
                    $near: {
                        $geometry: {
                            type: "Point",
                            coordinates: [lng, lat],
                        },
                        $maxDistance: 5000,
                    },
                },
            });

            const nearbyIds = nearbyDeliveryBoys.map(
                (boy) => boy._id
            );

            const busyAssignments = await DeliverAssignment.find({
                assignedTo: { $in: nearbyIds },
                status: {
                    $in: ["assigned", "picked"],
                },
            }).select("assignedTo");

            const busyBoyIds = new Set(
                busyAssignments
                    .filter((a) => a.assignedTo)
                    .map((a) => a.assignedTo.toString())
            );

            // Only completely available boys
            const availableBoys = nearbyDeliveryBoys.filter(
                (boy) => !busyBoyIds.has(boy._id.toString())
            );
            deliveryBoyPayload = availableBoys.map((boy) => ({
                id: boy._id,
                fullName: boy.fullName,
                longitude: boy.location?.coordinates?.[0],
                latitude: boy.location?.coordinates?.[1],
                mobile: boy.mobile,
            }));

            if (availableBoys.length === 0) {
                shopOrder.status = "processing";
                await order.save();

                return res.status(200).json({
                    success: true,
                    message: "Order status updated but no delivery boys are available.",
                    shopOrder,
                    assignDeliveryBoy: null,
                    assignment: null,
                    availableBoys: [],
                });
            }
            assignment = await DeliverAssignment.create({
                order: order._id,
                shop: shopOrder.shop._id,
                shopOrderId: shopOrder._id,
                broadcastedTo: availableBoys.map((boy) => boy._id),
                status: "broadcasted",
            });
            shopOrder.assignment = assignment._id;
            shopOrder.assignDeliveryBoy = null;
            await order.save();
            availableBoys.forEach((boy) => {
                if (!boy.socketId) {
                    console.log("No socket ID for:", boy._id.toString());
                    return;
                }
                io.to(boy.socketId).emit("newAssignment", {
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
                    createdAt: order.createdAt,
                });
            });
        }

        await order.save();
        await order.populate("shopOrders.shop", "name location address");
        await order.populate("shopOrders.assignDeliveryBoy", "fullName mobile");
        const updatedShopOrder = order.shopOrders.find(
            (o) => o.shop?._id?.toString() === shopId
        );
        const populatedOrder = await Order.findById(order._id)
            .populate("deliveryAddress")
            .populate("shopOrders.shop")
            .populate("shopOrders.owner", "fullName socketId")
            .populate("user", "fullName email mobile profilePic socketId");


        if (io) {
            populatedOrder.shopOrders.forEach((shopOrder) => {
                const userSocketId = populatedOrder.user?.socketId;

                if (userSocketId) {
                    io.to(userSocketId).emit("update-status", {
                        orderId: populatedOrder._id.toString(),
                        shopId: shopOrder.shop?._id?.toString(),
                        status: shopOrder.status,
                        orderStatus: populatedOrder.orderStatus,
                        userId: populatedOrder.user?._id?.toString(),
                    });
                }
            });
        }

        return res.status(200).json({
            success: true,
            message: "Order status updated successfully",
            shopOrder: updatedShopOrder,
            assignDeliveryBoy: updatedShopOrder.assignDeliveryBoy,
            assignment: assignment || updatedShopOrder.assignment,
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
                (so) =>
                    so._id.toString() ===
                    assignment.shopOrderId.toString()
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
                createdAt: assignment.order?.createdAt,
            };
        })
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
        const assignment = await DeliverAssignment.findById(
            assignmentId
        ).session(session);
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
        const order = await Order.findById(
            assignment.order
        ).session(session);
        if (!order) {
            await session.abortTransaction();
            return res.status(404).json({
                success: false,
                message: "Order not found",
            });
        }
        const shopOrder = order.shopOrders.find(
            (so) =>
                so._id.toString() ===
                assignment.shopOrderId.toString()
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
        await assignment.save({ session })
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
            { session }
        );
        await session.commitTransaction();
        const io = req.app.get("io");
        if (io) {
            const updatedOrder = await Order.findById(order._id)
                .populate("user", "socketId");
            const userSocketId = updatedOrder?.user?.socketId;
            if (userSocketId) {
                io.to(userSocketId).emit("update-status", {
                    orderId: updatedOrder._id.toString(),
                    shopId: shopOrder.shop.toString(),
                    status: "out for delivery",
                    userId: updatedOrder.user._id.toString(),
                });
            } else {
                console.log("Customer socket not found:", updatedOrder?.user?._id);
            }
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
            .populate(
                "assignedTo",
                "fullName email mobile profilePic location"
            )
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
            (so) => so._id.toString() === assignment.shopOrderId.toString()
        );
        if (!shopOrder) {
            return res.status(404).json({
                success: false,
                message: "Shop order not found",
            });
        }
        const deliveryBoyLocation = { lat: null, lon: null, };
        if (
            assignment.assignedTo?.location?.coordinates?.length === 2
        ) {
            deliveryBoyLocation.lat =
                assignment.assignedTo.location.coordinates[1];
            deliveryBoyLocation.lon =
                assignment.assignedTo.location.coordinates[0];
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
            })
            .populate({
                path: "shopOrders.owner",
                model: "User",
                select: "fullName email mobile profilePic",
            })
            .populate({
                path: "shopOrders.items",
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
        console.error(
            "Get Order By Id Error:",
            error
        );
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
        const order = await Order.findById(orderId)
            .populate("user");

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
        const otp = Math.floor(
            100000 + Math.random() * 900000
        ).toString();
        shopOrder.deliveryOtp = otp;
        shopOrder.otpExpires = new Date(
            Date.now() + 5 * 60 * 1000
        );
        await order.save();
        if (!order.user?.email) {
            return res.status(400).json({
                success: false,
                message: "Customer email not found",
            });
        }
        await sendDeliveryOtpMail(
            order.user, otp
        );
        return res.status(200).json({
            success: true,
            message: "Delivery OTP sent successfully",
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
                message:
                    "orderId, shopOrderId and OTP are required",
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
        if (
            !shopOrder.otpExpires ||
            new Date() > new Date(shopOrder.otpExpires)
        ) {
            return res.status(400).json({
                success: false,
                message:
                    "OTP has expired. Please request a new OTP",
            });
        }
        if (
            shopOrder.deliveryOtp.toString() !==
            otp.toString()
        ) {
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
                (shopOrder) => shopOrder.status === "delivered"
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

        return res.status(200).json({
            success: true,
            message: "OTP verified. Order delivered successfully",
            shopOrder,
        });

    } catch (error) {
        console.error("Verify Delivery OTP Error:", error)
        return res.status(500).json({
            success: false,
            message: "Failed to verify delivery OTP",
            error: error.message,
        });
    }
};
