import mongoose from "mongoose";

const goldSubscriptionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    planId: {
      type: String,
      required: true,
      trim: true,
    },
    planName: {
      type: String,
      required: true,
      trim: true,
    },
    durationDays: {
      type: Number,
      required: true,
      min: 1,
    },
    amountPaid: {
      type: Number,
      required: true,
      min: 1,
    },
    originalPrice: {
      type: Number,
      default: 0,
    },
    paymentMethod: {
      type: String,
      enum: ["online"],
      default: "online",
    },
    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed"],
      default: "pending",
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
    startsAt: {
      type: Date,
      default: null,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
    nonRefundable: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true },
);

goldSubscriptionSchema.index({ user: 1, createdAt: -1 });
goldSubscriptionSchema.index({ paymentStatus: 1, createdAt: -1 });

const GoldSubscription =
  mongoose.models.GoldSubscription ||
  mongoose.model("GoldSubscription", goldSubscriptionSchema);

export default GoldSubscription;
