import express from "express";
import User from "../models/user.model.js";
import { createOptionalAuth } from "../middleware/isAuth.js";
import {
  applyCoupon,
  createCoupon,
  deleteCoupon,
  getAllAdminCoupons,
  getAvailableCoupons,
  getOwnerCoupons,
  toggleCouponStatus,
} from "../controllers/coupon.controller.js";

export const createCouponRouter = ({
  isAuth,
  cookieNames = ["customer_token", "owner_token", "admin_token"],
} = {}) => {
  const router = express.Router();
  const optionalAuth = createOptionalAuth({ UserModel: User, cookieNames });

  router.get("/available", optionalAuth, getAvailableCoupons);
  router.post("/apply", optionalAuth, applyCoupon);

  router.post("/create", isAuth, createCoupon);
  router.get("/admin/all", isAuth, getAllAdminCoupons);
  router.get("/owner/my-coupons", isAuth, getOwnerCoupons);
  router.put("/toggle/:id", isAuth, toggleCouponStatus);
  router.delete("/:id", isAuth, deleteCoupon);

  return router;
};
