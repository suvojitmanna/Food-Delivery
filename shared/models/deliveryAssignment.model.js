import mongoose from "mongoose";

const deliverAssignmentSchema = new mongoose.Schema(
  {
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      required: true,
    },
    shop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Shop",
      required: true,
    },
    shopOrderId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    broadcastedTo: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    status: {
      type: String,
      enum: [
        "broadcasted",
        "assigned",
        "picked",
        "completed",
        "cancelled",
        "expired",
      ],
      default: "broadcasted",
    },
    acceptedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

deliverAssignmentSchema.index({ order: 1, status: 1 });
deliverAssignmentSchema.index({ assignedTo: 1, status: 1 });
deliverAssignmentSchema.index({ broadcastedTo: 1, status: 1 });

const DeliverAssignment =
  mongoose.models.DeliverAssignment ||
  mongoose.model("DeliverAssignment", deliverAssignmentSchema);

export default DeliverAssignment;
