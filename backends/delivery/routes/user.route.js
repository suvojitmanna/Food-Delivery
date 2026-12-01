import express from "express";
import {
  getCurrentUser,
  updateRole,
  updateUserLocation,
  submitDeliveryPartnerOnboarding,
  toggleDeliveryDutyStatus,
  sendDeliveryContactEmailOtpCode,
  verifyDeliveryContactEmailOtpCode,
} from "../controllers/user.controller.js";
import { isAuth } from "../middleware/isAuth.js";
import upload from "../middleware/multer.js";

const deliveryUploadFields = upload.fields([
  { name: "profilePhoto", maxCount: 1 },
  { name: "aadhaarFrontDoc", maxCount: 1 },
  { name: "aadhaarBackDoc", maxCount: 1 },
  { name: "panDoc", maxCount: 1 },
  { name: "drivingLicenseDoc", maxCount: 1 },
  { name: "vehicleRcDoc", maxCount: 1 },
  { name: "vehiclePhotoDoc", maxCount: 1 },
  { name: "bankDoc", maxCount: 1 },
  { name: "policeVerificationDoc", maxCount: 1 },
]);

const userRouter = express.Router();
userRouter.get("/current", isAuth, getCurrentUser);
userRouter.put("/update-role", isAuth, updateRole);
userRouter.post("/update-location", isAuth, updateUserLocation);
userRouter.post(
  "/delivery-onboarding",
  isAuth,
  deliveryUploadFields,
  submitDeliveryPartnerOnboarding
);
userRouter.post("/toggle-duty", isAuth, toggleDeliveryDutyStatus);
userRouter.post(
  "/send-contact-email-otp",
  isAuth,
  sendDeliveryContactEmailOtpCode
);
userRouter.post(
  "/verify-contact-email-otp",
  isAuth,
  verifyDeliveryContactEmailOtpCode
);

export default userRouter;
