import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      unique: true,
      required: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      default: "",
    },
    mobile: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
      set: (value) => {
        if (typeof value !== "string") return value;
        const trimmed = value.trim();
        return trimmed === "" ? undefined : trimmed;
      },
    },
    role: {
      type: String,
      enum: ["user", "owner", "deliveryBoy", "admin"],
      default: "user",
    },
    isProfileComplete: {
      type: Boolean,
      default: false,
    },
    isMobileVerified: {
      type: Boolean,
      default: false,
    },
    resetOtp: {
      type: String,
    },
    isOtpVerified: {
      type: Boolean,
      default: false,
    },
    otpExpires: {
      type: Date,
    },
    resetOtpExpire: {
      type: Date,
    },
    socketId: {
      type: String
    },
    isOnline: {
      type: Boolean,
      default: false
    },
    googleId: {
      type: String,
      default: "",
    },
    profilePic: {
      type: String,
      default: "",
    },
    authType: {
      type: String,
      enum: ["local", "google"],
      default: "local",
    },
    verifiedBusinessEmails: {
      type: [String],
      default: [],
    },
    businessEmailOtp: {
      email: { type: String, lowercase: true, trim: true, default: "" },
      otp: { type: String, default: "" },
      purpose: {
        type: String,
        enum: ["primary", "extra", "account"],
        default: "primary",
      },
      expiresAt: { type: Date, default: null },
    },
    location: {
      type: {
        type: String,
        enum: ["Point"],
        default: "Point",
        required: true,
      },
      coordinates: {
        type: [Number],
        default: [0, 0],
        validate: {
          validator: (value) => value.length === 2,
          message: "Coordinates must contain [longitude, latitude]",
        },
      },
    },
    vehicleType: {
      type: String,
      enum: ["", "motorcycle", "scooter", "ev", "bicycle"],
      default: "",
    },
    vehicleNumber: {
      type: String,
      default: "",
      trim: true,
      uppercase: true,
    },
    deliveryOnboardingStatus: {
      type: String,
      enum: ["not_submitted", "under_review", "verified", "rejected", "suspended"],
      default: "not_submitted",
    },
    isDutyOnline: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

userSchema.index({ location: "2dsphere" });

const User = mongoose.model("User", userSchema);

export default User;