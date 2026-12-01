import crypto from "crypto";
import User from "../models/user.model.js";
import DeliverAssignment from "../models/deliveryAssignment.model.js";
import uploadOnCloudinary from "../utils/cloudinary.js";
import { sendDeliveryContactEmailOtp } from "../utils/mail.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^\d{10}$/;
const AADHAAR_REGEX = /^\d{12}$/;
const PAN_REGEX = /^[A-Z]{5}\d{4}[A-Z]$/;
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;

const DELIVERY_DOCUMENT_FIELDS = [
  "profilePhoto",
  "aadhaarFrontDoc",
  "aadhaarBackDoc",
  "panDoc",
  "drivingLicenseDoc",
  "vehicleRcDoc",
  "vehiclePhotoDoc",
  "bankDoc",
  "policeVerificationDoc",
];

const parseJsonObject = (value, fallback = null) => {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed;
      }
    } catch {
      return fallback;
    }
  }
  return fallback;
};

const parseListField = (value, fallback = []) => {
  if (Array.isArray(value)) {
    return value.map((v) => String(v).trim()).filter(Boolean);
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return fallback;
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.map((v) => String(v).trim()).filter(Boolean);
      }
    } catch (e) {
      console.log(e);
    }
    return trimmed
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return fallback;
};

const parseBooleanField = (value, fallback = false) => {
  if (typeof value === "boolean") return value;
  if (value === "true") return true;
  if (value === "false") return false;
  return fallback;
};

const isAdultDob = (dobStr = "") => {
  if (!dobStr) return false;
  const dob = new Date(dobStr);
  if (Number.isNaN(dob.getTime())) return false;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const monthDiff = today.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
    age--;
  }
  return age >= 18 && age <= 80;
};

const buildVerifiedRiderEmails = (user) => {
  const verified = new Set();
  if (user?.email && user?.isEmailVerified !== false) {
    verified.add(user.email.trim().toLowerCase());
  }
  (user?.verifiedBusinessEmails || []).forEach((e) => {
    if (e) verified.add(String(e).trim().toLowerCase());
  });
  if (
    user?.riderContact?.email &&
    user?.riderContact?.emailVerified !== false
  ) {
    verified.add(user.riderContact.email.trim().toLowerCase());
  }
  return verified;
};

const uploadDeliveryDocs = async (req, existingDocs = {}) => {
  const nextDocs = {
    profilePhoto: existingDocs?.profilePhoto || "",
    aadhaarFrontDoc: existingDocs?.aadhaarFrontDoc || "",
    aadhaarBackDoc: existingDocs?.aadhaarBackDoc || "",
    panDoc: existingDocs?.panDoc || "",
    drivingLicenseDoc: existingDocs?.drivingLicenseDoc || "",
    vehicleRcDoc: existingDocs?.vehicleRcDoc || "",
    vehiclePhotoDoc: existingDocs?.vehiclePhotoDoc || "",
    bankDoc: existingDocs?.bankDoc || "",
    policeVerificationDoc: existingDocs?.policeVerificationDoc || "",
  };
  const newlyUploadedFields = [];

  for (const field of DELIVERY_DOCUMENT_FIELDS) {
    const file = req.files?.[field]?.[0];
    if (file?.path) {
      const uploadedUrl = await uploadOnCloudinary(file.path);
      if (uploadedUrl) {
        nextDocs[field] = uploadedUrl;
        newlyUploadedFields.push(field);
      }
    }
  }

  return { nextDocs, newlyUploadedFields };
};

export const getCurrentUser = async (req, res) => {
  try {
    const userId = req.user._id;

    if (!userId) {
      return res.status(404).json({
        success: false,
        message: "UserId not found",
      });
    }

    const user = await User.findById(userId)
      .select("-password")
      .populate("deliveryVerifiedBy", "fullName email");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    return res.status(200).json({
      success: true,
      user,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: `get current user error ${error.message}`,
    });
  }
};

export const updateRole = async (req, res) => {
  try {
    const { role, mobile } = req.body;

    const user = await User.findById(req.userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }
    user.role = role;
    if (mobile) {
      const exists = await User.findOne({
        mobile,
        _id: { $ne: user._id },
      });

      if (exists) {
        return res.status(400).json({
          success: false,
          message: "Mobile number already exists",
        });
      }

      user.mobile = mobile;
    }
    if (user.authType === "google") {
      if (user.mobile) {
        user.isProfileComplete = true;
      }
    } else {
      user.isProfileComplete = true;
    }

    await user.save();

    return res.status(200).json({
      success: true,
      user,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

export const updateUserLocation = async (req, res) => {
  try {
    const { lat, lon } = req.body;

    if (lat == null || lon == null) {
      return res.status(400).json({
        success: false,
        message: "Latitude and longitude are required.",
      });
    }
    if (lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      return res.status(400).json({
        success: false,
        message: "Invalid latitude or longitude.",
      });
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      {
        location: {
          type: "Point",
          coordinates: [Number(lon), Number(lat)],
        },
      },
      {
        returnDocument: "after",
        runValidators: true,
      },
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const io = req.app.get("io");
    if (io && user.role === "deliveryBoy") {
      try {
        const activeAssignment = await DeliverAssignment.findOne({
          assignedTo: user._id,
          status: "assigned",
        }).populate({
          path: "order",
          populate: { path: "user", select: "socketId _id" },
        });

        if (activeAssignment?.order) {
          const customerSocketId = activeAssignment.order.user?.socketId;
          const customerUserId = activeAssignment.order.user?._id?.toString();
          const locationPayload = {
            orderId: activeAssignment.order._id.toString(),
            shopOrderId: activeAssignment.shopOrderId.toString(),
            deliveryBoyId: user._id.toString(),
            location: {
              lat: Number(lat),
              lon: Number(lon),
            },
            timestamp: new Date(),
          };

          if (customerSocketId) {
            io.to(customerSocketId).emit(
              "delivery-boy-location",
              locationPayload,
            );
          }
          if (customerUserId) {
            io.to(customerUserId).emit(
              "delivery-boy-location",
              locationPayload,
            );
          }
          io.to(`order_${activeAssignment.order._id}`).emit(
            "delivery-boy-location",
            locationPayload,
          );
        }
      } catch (broadcastErr) {
        console.error("Live location broadcast error:", broadcastErr);
      }
    }

    return res.status(200).json({
      success: true,
      message: "Location updated successfully.",
      location: user.location,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

export const submitDeliveryPartnerOnboarding = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Delivery partner account not found",
      });
    }

    const {
      fullName,
      mobile,
      alternateMobile,
      contactEmail,
      dateOfBirth,
      gender,
      address,
      city,
      state,
      pincode,
      workZone,
      latitude,
      longitude,
      emergencyContact,
      vehicleType,
      vehicleNumber,
      vehicleModel,
      vehicleColor,
      drivingLicenseNumber,
      drivingLicenseExpiry,
      rcNumber,
      workType,
      preferredShift,
      languagesKnown,
      tshirtSize,
      hasHelmet,
      hasThermalBag,
      aadhaarNumber,
      panNumber,
      panName,
      bankDetails,
      contractAccepted,
      contractSignedBy,
    } = req.body;

    const cleanFullName = (fullName || user.fullName || "").trim();
    const cleanMobile = (mobile || user.mobile || "").trim();
    const cleanAlternateMobile = (alternateMobile || "").trim();
    const cleanDob = (dateOfBirth || "").trim();
    const cleanGender = (gender || "").trim();
    const cleanAddress = (address || "").trim();
    const cleanCity = (city || "").trim();
    const cleanState = (state || "").trim();
    const cleanPincode = (pincode || "").trim();
    const cleanWorkZone = (workZone || "").trim();

    if (!cleanFullName) {
      return res
        .status(400)
        .json({ success: false, message: "Full legal name is required." });
    }
    if (!PHONE_REGEX.test(cleanMobile)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid 10-digit primary mobile number.",
      });
    }

    const duplicateMobile = await User.findOne({
      mobile: cleanMobile,
      _id: { $ne: user._id },
    });
    if (duplicateMobile) {
      return res.status(400).json({
        success: false,
        message:
          "This mobile number is already linked to another Vingo account.",
      });
    }

    if (cleanAlternateMobile && !PHONE_REGEX.test(cleanAlternateMobile)) {
      return res.status(400).json({
        success: false,
        message: "Alternate mobile number must be 10 digits.",
      });
    }
    if (!isAdultDob(cleanDob)) {
      return res.status(400).json({
        success: false,
        message:
          "You must be at least 18 years old with a valid date of birth.",
      });
    }
    if (!["Male", "Female", "Other"].includes(cleanGender)) {
      return res.status(400).json({
        success: false,
        message: "Please select your gender.",
      });
    }
    if (!cleanAddress || !cleanCity || !cleanState) {
      return res.status(400).json({
        success: false,
        message: "Complete residential address, city, and state are required.",
      });
    }
    if (cleanPincode && !/^\d{6}$/.test(cleanPincode)) {
      return res.status(400).json({
        success: false,
        message: "Pincode must be 6 digits.",
      });
    }

    const parsedEmergency = parseJsonObject(emergencyContact, {});
    const emName = (parsedEmergency?.name || "").trim();
    const emRelation = (parsedEmergency?.relation || "Parent").trim();
    const emPhone = (parsedEmergency?.phone || "").trim();
    if (!emName || !PHONE_REGEX.test(emPhone)) {
      return res.status(400).json({
        success: false,
        message:
          "Emergency contact name and valid 10-digit phone number are required.",
      });
    }

    const cleanContactEmail = (
      contactEmail ||
      user.riderContact?.email ||
      user.email ||
      ""
    )
      .trim()
      .toLowerCase();
    if (cleanContactEmail) {
      const verifiedEmails = buildVerifiedRiderEmails(user);
      if (!verifiedEmails.has(cleanContactEmail)) {
        return res.status(400).json({
          success: false,
          message: `Contact email "${cleanContactEmail}" must be verified via OTP before submitting.`,
        });
      }
    }

    const cleanVehicleType = (vehicleType || "").trim();
    if (
      !["motorcycle", "scooter", "ev", "bicycle"].includes(cleanVehicleType)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please select your delivery vehicle type.",
      });
    }

    const isBicycle = cleanVehicleType === "bicycle";
    const cleanVehicleNumber = (vehicleNumber || "").trim().toUpperCase();
    const cleanDlNumber = (drivingLicenseNumber || "").trim().toUpperCase();
    const cleanRcNumber = (rcNumber || "").trim().toUpperCase();

    if (!isBicycle) {
      if (cleanVehicleNumber.length < 6) {
        return res.status(400).json({
          success: false,
          message:
            "Please enter a valid vehicle registration number (e.g. WB02AB1234).",
        });
      }
      if (cleanDlNumber.length < 8) {
        return res.status(400).json({
          success: false,
          message: "Please enter a valid Driving License number.",
        });
      }
    }

    const cleanAadhaar = (aadhaarNumber || "").replace(/\s+/g, "").trim();
    const cleanPan = (panNumber || "").trim().toUpperCase();
    const cleanPanName = (panName || "").trim();

    if (!AADHAAR_REGEX.test(cleanAadhaar)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid 12-digit Aadhaar number.",
      });
    }
    if (!PAN_REGEX.test(cleanPan)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid 10-character PAN (e.g. ABCDE1234F).",
      });
    }
    if (!cleanPanName) {
      return res.status(400).json({
        success: false,
        message: "Full legal name as printed on PAN card is required.",
      });
    }

    const parsedBank = parseJsonObject(bankDetails, {});
    const accHolder = (parsedBank?.accountHolderName || "").trim();
    const bankName = (parsedBank?.bankName || "").trim();
    const accNumber = (parsedBank?.accountNumber || "").trim();
    const ifsc = (parsedBank?.ifscCode || "").trim().toUpperCase();
    const upiId = (parsedBank?.upiId || "").trim();

    if (!accHolder || accNumber.length < 9 || !IFSC_REGEX.test(ifsc)) {
      return res.status(400).json({
        success: false,
        message:
          "Please enter complete Bank Account Holder, Account Number (9–18 digits), and valid IFSC code.",
      });
    }

    const parsedContractAccepted = parseBooleanField(contractAccepted, false);
    const cleanSignedBy = (contractSignedBy || cleanFullName).trim();
    if (!parsedContractAccepted || !cleanSignedBy) {
      return res.status(400).json({
        success: false,
        message:
          "Please enter signatory name and accept the Vingo Delivery Partner Agreement.",
      });
    }

    const { nextDocs, newlyUploadedFields } = await uploadDeliveryDocs(
      req,
      user.deliveryDocuments || {},
    );

    const kycChanged =
      user.aadhaarNumber !== cleanAadhaar ||
      user.panNumber !== cleanPan ||
      user.drivingLicenseNumber !== cleanDlNumber ||
      user.vehicleNumber !== cleanVehicleNumber ||
      user.bankDetails?.accountNumber !== accNumber ||
      user.bankDetails?.ifscCode !== ifsc ||
      newlyUploadedFields.some((f) =>
        [
          "aadhaarFrontDoc",
          "aadhaarBackDoc",
          "panDoc",
          "drivingLicenseDoc",
          "vehicleRcDoc",
          "bankDoc",
        ].includes(f),
      );

    user.fullName = cleanFullName;
    user.mobile = cleanMobile;
    user.alternateMobile = cleanAlternateMobile;
    user.riderContact = {
      email: cleanContactEmail || user.email,
      emailVerified: true,
    };
    user.dateOfBirth = cleanDob;
    user.gender = cleanGender;
    user.address = cleanAddress;
    user.city = cleanCity;
    user.state = cleanState;
    user.pincode = cleanPincode;
    user.workZone = cleanWorkZone || cleanCity;
    user.emergencyContact = {
      name: emName,
      relation: emRelation,
      phone: emPhone,
    };

    const numLat = Number(latitude);
    const numLon = Number(longitude);
    if (
      Number.isFinite(numLat) &&
      Number.isFinite(numLon) &&
      (numLat !== 0 || numLon !== 0)
    ) {
      user.location = {
        type: "Point",
        coordinates: [numLon, numLat],
      };
    }

    user.vehicleType = cleanVehicleType;
    user.vehicleNumber = isBicycle
      ? cleanVehicleNumber || "BICYCLE"
      : cleanVehicleNumber;
    user.vehicleModel = (vehicleModel || "").trim();
    user.vehicleColor = (vehicleColor || "").trim();
    user.drivingLicenseNumber = isBicycle ? "" : cleanDlNumber;
    user.drivingLicenseExpiry = isBicycle
      ? ""
      : (drivingLicenseExpiry || "").trim();
    user.rcNumber = isBicycle ? "" : cleanRcNumber;

    user.workType = ["full_time", "part_time", "weekend"].includes(workType)
      ? workType
      : "full_time";
    user.preferredShift = [
      "morning",
      "afternoon",
      "evening",
      "late_night",
      "flexible",
    ].includes(preferredShift)
      ? preferredShift
      : "flexible";
    user.languagesKnown = parseListField(languagesKnown, []);
    user.tshirtSize = ["S", "M", "L", "XL", "XXL"].includes(tshirtSize)
      ? tshirtSize
      : "L";
    user.hasHelmet = parseBooleanField(hasHelmet, true);
    user.hasThermalBag = parseBooleanField(hasThermalBag, false);

    user.aadhaarNumber = cleanAadhaar;
    user.panNumber = cleanPan;
    user.panName = cleanPanName;
    user.bankDetails = {
      accountHolderName: accHolder,
      bankName,
      accountNumber: accNumber,
      ifscCode: ifsc,
      upiId,
    };
    user.deliveryDocuments = nextDocs;
    if (nextDocs.profilePhoto) {
      user.profilePic = nextDocs.profilePhoto;
    }

    user.contractAccepted = true;
    user.contractAcceptedAt = user.contractAcceptedAt || new Date();
    user.contractSignedBy = cleanSignedBy;
    user.isProfileComplete = true;

    const wasVerified = user.deliveryOnboardingStatus === "verified";
    if (!wasVerified || kycChanged) {
      user.deliveryOnboardingStatus = "under_review";
      user.deliveryVerificationNote = "";
      user.deliverySubmittedAt = new Date();
      user.isDutyOnline = false;
    }

    await user.save();

    const safeUser = await User.findById(user._id)
      .select("-password")
      .populate("deliveryVerifiedBy", "fullName email");

    const io = req.app.get("io");
    if (io) {
      io.emit("delivery-partner-submitted", {
        boyId: user._id.toString(),
        fullName: user.fullName,
        city: user.city,
        vehicleType: user.vehicleType,
        deliveryOnboardingStatus: user.deliveryOnboardingStatus,
      });
    }

    return res.status(200).json({
      success: true,
      user: safeUser,
      message:
        safeUser.deliveryOnboardingStatus === "verified"
          ? "Rider preferences updated successfully!"
          : "Delivery Partner application submitted! Pending Vingo Admin verification.",
    });
  } catch (error) {
    console.error("Submit Delivery Partner Onboarding Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to save delivery partner details",
    });
  }
};

export const toggleDeliveryDutyStatus = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select("-password");
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Delivery partner not found",
      });
    }

    if (user.deliveryOnboardingStatus !== "verified") {
      return res.status(403).json({
        success: false,
        message:
          user.deliveryOnboardingStatus === "rejected"
            ? "Your verification was rejected. Please update your KYC and resubmit."
            : user.deliveryOnboardingStatus === "under_review"
              ? "Your profile is pending Vingo Admin verification before you can go on duty."
              : "Complete your Delivery Partner KYC registration to go online.",
      });
    }

    const nextDuty =
      typeof req.body?.isDutyOnline === "boolean"
        ? req.body.isDutyOnline
        : user.isDutyOnline === false;

    user.isDutyOnline = nextDuty;
    user.isOnline = nextDuty;
    await user.save();

    return res.status(200).json({
      success: true,
      user,
      isDutyOnline: user.isDutyOnline,
      message: user.isDutyOnline
        ? "You are now ON DUTY and visible for nearby delivery requests!"
        : "You are now OFF DUTY. You will not receive new delivery alerts.",
    });
  } catch (error) {
    console.error("Toggle Delivery Duty Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to update duty status",
    });
  }
};

export const sendDeliveryContactEmailOtpCode = async (req, res) => {
  try {
    const cleanEmail = (req.body?.email || "").trim().toLowerCase();
    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address.",
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Account not found.",
      });
    }

    const otp = crypto.randomInt(100000, 999999).toString();
    user.businessEmailOtp = {
      email: cleanEmail,
      otp,
      purpose: "primary",
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    };
    await user.save();

    const sent = await sendDeliveryContactEmailOtp({
      email: cleanEmail,
      otp,
      fullName: user.fullName || "Partner",
    });

    if (!sent) {
      return res.status(500).json({
        success: false,
        message:
          "Unable to send OTP email right now. Check SMTP configuration.",
      });
    }

    return res.status(200).json({
      success: true,
      email: cleanEmail,
      message: `6-digit verification code sent to ${cleanEmail}`,
    });
  } catch (error) {
    console.error("Send Delivery Contact Email OTP Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to send OTP",
    });
  }
};

export const verifyDeliveryContactEmailOtpCode = async (req, res) => {
  try {
    const cleanEmail = (req.body?.email || "").trim().toLowerCase();
    const cleanOtp = (req.body?.otp || "").toString().trim();

    if (!cleanEmail || !cleanOtp) {
      return res.status(400).json({
        success: false,
        message: "Email and 6-digit OTP are required.",
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Account not found.",
      });
    }

    const challenge = user.businessEmailOtp;
    if (
      !challenge ||
      !challenge.otp ||
      challenge.email !== cleanEmail ||
      challenge.otp !== cleanOtp
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid OTP code for this email address.",
      });
    }

    if (
      challenge.expiresAt &&
      new Date(challenge.expiresAt).getTime() < Date.now()
    ) {
      return res.status(400).json({
        success: false,
        message: "OTP has expired. Please request a new code.",
      });
    }

    const existingVerified = Array.isArray(user.verifiedBusinessEmails)
      ? user.verifiedBusinessEmails.map((e) => e.toLowerCase())
      : [];
    if (!existingVerified.includes(cleanEmail)) {
      user.verifiedBusinessEmails = [...existingVerified, cleanEmail];
    }
    user.riderContact = {
      email: cleanEmail,
      emailVerified: true,
    };
    user.businessEmailOtp = {
      email: "",
      otp: "",
      purpose: "primary",
      expiresAt: null,
    };
    await user.save();

    const safeUser = await User.findById(user._id).select("-password");

    return res.status(200).json({
      success: true,
      verifiedEmail: cleanEmail,
      user: safeUser,
      message: `Contact email ${cleanEmail} verified via OTP!`,
    });
  } catch (error) {
    console.error("Verify Delivery Contact Email OTP Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to verify OTP",
    });
  }
};
