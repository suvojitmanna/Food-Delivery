import mongoose from "mongoose";

const shopOrderItemSchema = new mongoose.Schema(
    {
        item: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Item",
            required: true,
        },
        name: String,
        image: String,
        price: {
            type: Number,
            required: true,
        },
        quantity: {
            type: Number,
            required: true,
        },
    },
    { _id: false }
);

const shopOrderSchema = new mongoose.Schema(
    {
        shop: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Shop",
            required: true,
        },
        owner: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        subtotal: {
            type: Number,
            required: true,
        },
        deliveryFee: {
            type: Number,
            default: 0,
        },
        status: {
            type: String,
            enum: [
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
            ],
            default: "pending",
        },
        items: [shopOrderItemSchema],
        prepTimeMinutes: {
            type: Number,
            default: 20,
        },
        estimatedReadyAt: {
            type: Date,
            default: null,
        },
        specialInstructions: {
            type: String,
            default: "",
        },
        assignment: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "DeliverAssignment",
            default: null
        },
        assignDeliveryBoy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
        },
        deliveryOtp: {
            type: String,
            default: null
        },
        otpExpires: {
            type: Date,
            default: null
        },
        deliveredAt: {
            type: Date,
            default: null
        },
        isScheduled: {
            type: Boolean,
            default: false,
        },
        scheduledDate: {
            type: String,
            default: null,
        },
        scheduledTimeSlot: {
            type: String,
            default: null,
        },
        scheduledDeliveryTime: {
            type: Date,
            default: null,
        },
        cookingInstruction: {
            type: String,
            default: "",
        },
        stockRestored: {
            type: Boolean,
            default: false,
        }
    },
    { timestamps: true }
);

const orderSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        cookingInstruction: {
            type: String,
            default: "",
        },
        isScheduled: {
            type: Boolean,
            default: false,
        },
        scheduledDate: {
            type: String,
            default: null,
        },
        scheduledTimeSlot: {
            type: String,
            default: null,
        },
        scheduledDeliveryTime: {
            type: Date,
            default: null,
        },
        scheduleNotes: {
            type: String,
            default: "",
        },
        paymentMethod: {
            type: String,
            enum: ["cod", "online"],
            required: true,
        },
        paymentStatus: {
            type: String,
            enum: ["pending", "paid", "failed", "refunded"],
            default: "pending",
        },
        deliveryAddress: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "DeliveryAddress",
            required: true,
        },
        itemTotal: {
            type: Number,
            default: 0,
        },
        deliveryFee: {
            type: Number,
            default: 0,
        },
        platformFee: {
            type: Number,
            default: 0,
        },
        gst: {
            type: Number,
            default: 0,
        },
        packingFee: {
            type: Number,
            default: 0,
        },
        tipAmount: {
            type: Number,
            default: 0,
        },
        couponDiscount: {
            type: Number,
            default: 0,
        },
        couponCode: {
            type: String,
            default: "",
        },
        totalAmount: {
            type: Number,
            required: true,
        },
        shopOrders: [shopOrderSchema],
        payment: {
            type: Boolean,
            default: false,
        },
        razorpayOrderId: {
            type: String,
            default: null,
        },
        razorpayPaymentId: {
            type: String,
            default: null,
        },
        razorpaySignature: {
            type: String,
            default: null,
        },
        orderStatus: {
            type: String,
            enum: [
                "payment_pending",
                "pending",
                "placed",
                "accepted",
                "confirmed",
                "preparing",
                "processing",
                "ready",
                "picked",
                "picked_up",
                "out_for_delivery",
                "out for delivery",
                "delivered",
                "cancelled",
            ],
            default: "pending",
        },
        refundStatus: {
            type: String,
            enum: [
                "not_requested",
                "pending",
                "processed",
                "failed",
            ],
            default: "not_requested",
        },
        refundId: {
            type: String,
            default: null,
        },
        refundedAmount: {
            type: Number,
            default: 0,
        },
        rating: {
            type: Number,
            default: null,
            min: 1,
            max: 5,
        },
        ratingComment: {
            type: String,
            default: "",
        },
        deliveryRating: {
            type: Number,
            default: null,
            min: 1,
            max: 5,
        },
        deliveryComment: {
            type: String,
            default: "",
        },
        stockDeducted: {
            type: Boolean,
            default: false,
        },
        stockRestored: {
            type: Boolean,
            default: false,
        },
    },
    {
        timestamps: true,
    }
);

export default mongoose.model("Order", orderSchema);