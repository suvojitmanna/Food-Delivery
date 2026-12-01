import express from "express";
import { isAuth } from "../middleware/isAuth.js";
import {
  createOrEditShop,
  getMyShop,
  getShopByCity,
  getShopEarnings,
  requestShopPayout,
  deleteShop,
  toggleShopStatus,
  getBrands,
  getAvailableShops,
  sendBusinessEmailOtpCode,
  verifyBusinessEmailOtpCode,
  removeExtraBusinessEmail,
  getPlatformSettings,
} from "../controllers/shop.controller.js";
import upload from "../middleware/multer.js";

const shopUploadFields = upload.fields([
  { name: "image", maxCount: 1 },
  { name: "menuImage", maxCount: 1 },
  { name: "fssaiDoc", maxCount: 1 },
  { name: "panDoc", maxCount: 1 },
  { name: "gstDoc", maxCount: 1 },
  { name: "bankDoc", maxCount: 1 },
]);

const shopRouter = express.Router();
shopRouter.get("/brands", getBrands);
shopRouter.get("/platform-settings", getPlatformSettings);
shopRouter.get("/available-shops", isAuth, getAvailableShops);
shopRouter.post("/create-edit", isAuth, shopUploadFields, createOrEditShop);
shopRouter.post("/send-business-email-otp", isAuth, sendBusinessEmailOtpCode);
shopRouter.post("/verify-business-email-otp", isAuth, verifyBusinessEmailOtpCode);
shopRouter.delete("/extra-business-email", isAuth, removeExtraBusinessEmail);
shopRouter.post("/toggle-status", isAuth, toggleShopStatus);
shopRouter.get("/get-my", isAuth, getMyShop);
shopRouter.get("/get-by-city/:city", isAuth, getShopByCity);
shopRouter.get("/earnings", isAuth, getShopEarnings);
shopRouter.post("/payout", isAuth, requestShopPayout);
shopRouter.delete("/:shopId", isAuth, deleteShop);

export default shopRouter;
