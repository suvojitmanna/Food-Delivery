import mongoose from "mongoose";

const payoutSchema = new mongoose.Schema(
  {
    recipientRole: {
      type: String,
      enum: ["owner", "deliveryBoy", "admin"],
      required: true,
    },
    recipientUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    shop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Shop",
      default: null,
    },
    type: {
      type: String,
      enum: [
        "merchant_settlement",
        "rider_cashout",
        "cod_deposit",
        "platform_reserve",
        "merchant_batch",
        "delivery_fleet",
      ],
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 1,
    },
    accountDetails: {
      type: String,
      default: "",
      trim: true,
    },
    note: {
      type: String,
      default: "",
      trim: true,
    },
    status: {
      type: String,
      enum: ["processed", "pending", "failed"],
      default: "processed",
    },
    referenceId: {
      type: String,
      required: true,
      trim: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    processedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true },
);

payoutSchema.index({ recipientRole: 1, recipientUser: 1, createdAt: -1 });
payoutSchema.index({ shop: 1, createdAt: -1 });

const Payout = mongoose.models.Payout || mongoose.model("Payout", payoutSchema);

export default Payout;
