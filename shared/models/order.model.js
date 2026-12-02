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
    gstRate: {
      type: Number,
      default: 0,
    },
    packingFeePerUnit: {
      type: Number,
      default: 0,
    },
    packingFeeTotal: {
      type: Number,
      default: 0,
    },
  },
  { _id: false },
);

const settlementBreakdownSchema = new mongoose.Schema(
  {
    modelVersion: { type: String, default: "zomato_v1" },
    commissionRate: { type: Number, default: 20 },
    commissionGstRate: { type: Number, default: 18 },
    pgFeeRate: { type: Number, default: 0 },
    customerPaid: { type: Number, default: 0 },
    itemTotal: { type: Number, default: 0 },
    packingFee: { type: Number, default: 0 },
    foodGst: { type: Number, default: 0 },
    customerDeliveryFee: { type: Number, default: 0 },
    platformFee: { type: Number, default: 0 },
    tipAmount: { type: Number, default: 0 },
    couponDiscount: { type: Number, default: 0 },
    ownerCouponDiscount: { type: Number, default: 0 },
    adminCouponDiscount: { type: Number, default: 0 },
    goldDiscount: { type: Number, default: 0 },
    ownerGoldDiscount: { type: Number, default: 0 },
    adminGoldDiscount: { type: Number, default: 0 },
    goldDeliverySaved: { type: Number, default: 0 },
    ownerGross: { type: Number, default: 0 },
    platformCommission: { type: Number, default: 0 },
    commissionGst: { type: Number, default: 0 },
    pgFee: { type: Number, default: 0 },
    ownerNetPayout: { type: Number, default: 0 },
    distanceKm: { type: Number, default: 0 },
    riderBasePay: { type: Number, default: 0 },
    riderDistancePay: { type: Number, default: 0 },
    riderTip: { type: Number, default: 0 },
    riderDeliveryCost: { type: Number, default: 0 },
    riderTotalPayout: { type: Number, default: 0 },
    deliverySubsidy: { type: Number, default: 0 },
    totalTaxPool: { type: Number, default: 0 },
    adminGrossIntake: { type: Number, default: 0 },
    adminNetProfit: { type: Number, default: 0 },
    codCashCollected: { type: Number, default: 0 },
    codCashToDeposit: { type: Number, default: 0 },
    settledAt: { type: Date, default: null },
  },
  { _id: false },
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
    packingFee: {
      type: Number,
      default: 0,
    },
    gst: {
      type: Number,
      default: 0,
    },
    deliveryFee: {
      type: Number,
      default: 0,
    },
    goldDeliverySaved: {
      type: Number,
      default: 0,
    },
    goldDiscount: {
      type: Number,
      default: 0,
    },
    distanceKm: {
      type: Number,
      default: 0,
    },
    settlementBreakdown: {
      type: settlementBreakdownSchema,
      default: null,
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
      default: null,
    },
    assignDeliveryBoy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    deliveryOtp: {
      type: String,
      default: null,
    },
    otpExpires: {
      type: Date,
      default: null,
    },
    deliveredAt: {
      type: Date,
      default: null,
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
    },
  },
  { timestamps: true },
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
    couponFundedBy: {
      type: String,
      enum: ["none", "owner", "admin"],
      default: "none",
    },
    isGoldOrder: {
      type: Boolean,
      default: false,
    },
    isVipPriority: {
      type: Boolean,
      default: false,
    },
    goldPlanName: {
      type: String,
      default: "",
    },
    goldDeliverySaved: {
      type: Number,
      default: 0,
    },
    goldDiscount: {
      type: Number,
      default: 0,
    },
    goldSavingsCredited: {
      type: Boolean,
      default: false,
    },
    totalAmount: {
      type: Number,
      required: true,
    },
    settlementBreakdown: {
      type: settlementBreakdownSchema,
      default: null,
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
      enum: ["not_requested", "pending", "processed", "failed"],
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
    hiddenByCustomer: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  },
);

orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ "shopOrders.owner": 1, createdAt: -1 });
orderSchema.index({ "shopOrders.assignDeliveryBoy": 1, createdAt: -1 });
orderSchema.index({ orderStatus: 1, paymentStatus: 1 });

const Order = mongoose.models.Order || mongoose.model("Order", orderSchema);

export default Order;
