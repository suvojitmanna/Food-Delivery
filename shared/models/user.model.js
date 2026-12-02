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
      select: false,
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
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    loginOtp: {
      type: String,
      select: false,
    },
    loginOtpExpires: {
      type: Date,
      select: false,
    },
    signupOtp: {
      type: String,
      select: false,
    },
    signupOtpExpires: {
      type: Date,
      select: false,
    },
    resetOtp: {
      type: String,
      select: false,
    },
    isOtpVerified: {
      type: Boolean,
      default: false,
    },
    otpExpires: {
      type: Date,
      select: false,
    },
    resetOtpExpire: {
      type: Date,
      select: false,
    },
    socketId: {
      type: String,
    },
    isOnline: {
      type: Boolean,
      default: false,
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
      otp: { type: String, default: "", select: false },
      purpose: {
        type: String,
        enum: ["primary", "extra", "account"],
        default: "primary",
      },
      expiresAt: { type: Date, default: null, select: false },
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
    dateOfBirth: {
      type: String,
      default: "",
      trim: true,
    },
    gender: {
      type: String,
      enum: ["", "Male", "Female", "Other"],
      default: "",
    },
    alternateMobile: {
      type: String,
      default: "",
      trim: true,
    },
    riderContact: {
      email: { type: String, default: "", lowercase: true, trim: true },
      emailVerified: { type: Boolean, default: true },
    },
    address: {
      type: String,
      default: "",
      trim: true,
    },
    city: {
      type: String,
      default: "",
      trim: true,
    },
    state: {
      type: String,
      default: "",
      trim: true,
    },
    pincode: {
      type: String,
      default: "",
      trim: true,
    },
    workZone: {
      type: String,
      default: "",
      trim: true,
    },
    emergencyContact: {
      name: { type: String, default: "", trim: true },
      relation: { type: String, default: "", trim: true },
      phone: { type: String, default: "", trim: true },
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
    vehicleModel: {
      type: String,
      default: "",
      trim: true,
    },
    vehicleColor: {
      type: String,
      default: "",
      trim: true,
    },
    drivingLicenseNumber: {
      type: String,
      default: "",
      trim: true,
      uppercase: true,
    },
    drivingLicenseExpiry: {
      type: String,
      default: "",
      trim: true,
    },
    rcNumber: {
      type: String,
      default: "",
      trim: true,
      uppercase: true,
    },
    workType: {
      type: String,
      enum: ["", "full_time", "part_time", "weekend"],
      default: "full_time",
    },
    preferredShift: {
      type: String,
      enum: ["", "morning", "afternoon", "evening", "late_night", "flexible"],
      default: "flexible",
    },
    languagesKnown: {
      type: [String],
      default: [],
    },
    tshirtSize: {
      type: String,
      enum: ["", "S", "M", "L", "XL", "XXL"],
      default: "L",
    },
    hasHelmet: {
      type: Boolean,
      default: true,
    },
    hasThermalBag: {
      type: Boolean,
      default: false,
    },
    aadhaarNumber: {
      type: String,
      default: "",
      trim: true,
    },
    panNumber: {
      type: String,
      default: "",
      trim: true,
      uppercase: true,
    },
    panName: {
      type: String,
      default: "",
      trim: true,
    },
    bankDetails: {
      accountHolderName: { type: String, default: "", trim: true },
      bankName: { type: String, default: "", trim: true },
      accountNumber: { type: String, default: "", trim: true },
      ifscCode: { type: String, default: "", trim: true, uppercase: true },
      upiId: { type: String, default: "", trim: true },
    },
    deliveryDocuments: {
      profilePhoto: { type: String, default: "" },
      aadhaarFrontDoc: { type: String, default: "" },
      aadhaarBackDoc: { type: String, default: "" },
      panDoc: { type: String, default: "" },
      drivingLicenseDoc: { type: String, default: "" },
      vehicleRcDoc: { type: String, default: "" },
      vehiclePhotoDoc: { type: String, default: "" },
      bankDoc: { type: String, default: "" },
      policeVerificationDoc: { type: String, default: "" },
    },
    contractAccepted: {
      type: Boolean,
      default: false,
    },
    contractAcceptedAt: {
      type: Date,
      default: null,
    },
    contractSignedBy: {
      type: String,
      default: "",
      trim: true,
    },
    deliveryOnboardingStatus: {
      type: String,
      enum: [
        "not_submitted",
        "under_review",
        "verified",
        "rejected",
        "suspended",
      ],
      default: "not_submitted",
    },
    deliveryVerificationNote: {
      type: String,
      default: "",
      trim: true,
    },
    deliverySubmittedAt: {
      type: Date,
      default: null,
    },
    deliveryVerifiedAt: {
      type: Date,
      default: null,
    },
    deliveryVerifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    isDutyOnline: {
      type: Boolean,
      default: true,
    },
    goldMembership: {
      isActive: { type: Boolean, default: false },
      planId: { type: String, default: "", trim: true },
      planName: { type: String, default: "", trim: true },
      status: {
        type: String,
        enum: ["none", "active", "expired", "cancelled"],
        default: "none",
      },
      startedAt: { type: Date, default: null },
      expiresAt: { type: Date, default: null },
      autoRenew: { type: Boolean, default: false },
      totalSaved: { type: Number, default: 0 },
      goldOrdersCount: { type: Number, default: 0 },
    },
  },
  {
    timestamps: true,
  },
);

userSchema.index({ location: "2dsphere" });
userSchema.index({ role: 1, deliveryOnboardingStatus: 1 });

const User = mongoose.models.User || mongoose.model("User", userSchema);

export default User;
