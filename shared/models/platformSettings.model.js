import mongoose from "mongoose";
import { DEFAULT_GOLD_CONFIG } from "../utils/goldMembership.js";

const goldPlanSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    durationDays: { type: Number, required: true, min: 1 },
    price: { type: Number, required: true, min: 1 },
    originalPrice: { type: Number, default: 0, min: 0 },
    badge: { type: String, default: "", trim: true },
    tagline: { type: String, default: "", trim: true },
    isActive: { type: Boolean, default: true },
  },
  { _id: false },
);

const platformSettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      unique: true,
      default: "global",
      trim: true,
    },
    isCodEnabled: {
      type: Boolean,
      default: true,
    },
    goldConfig: {
      enabled: { type: Boolean, default: true },
      minOrderValue: { type: Number, default: 199, min: 0 },
      maxFreeDeliveryKm: { type: Number, default: 7, min: 1 },
      rushVipPriority: { type: Boolean, default: true },
      dineOutDefaultDiscount: { type: Number, default: 25, min: 0, max: 60 },
      plans: {
        type: [goldPlanSchema],
        default: () => DEFAULT_GOLD_CONFIG.plans.map((p) => ({ ...p })),
      },
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true },
);

const PlatformSettings =
  mongoose.models.PlatformSettings ||
  mongoose.model("PlatformSettings", platformSettingsSchema);

export default PlatformSettings;
