import express from "express";
import jwt from "jsonwebtoken";
import User from "../models/user.model.js";
import { isAuth } from "../middleware/isAuth.js";
import {
  createCoupon,
  getAvailableCoupons,
  applyCoupon,
  getAllAdminCoupons,
  getOwnerCoupons,
  toggleCouponStatus,
  deleteCoupon,
} from "../controllers/coupon.controller.js";

const couponRouter = express.Router();

const optionalAuth = async (req, res, next) => {
  try {
    const token = req.cookies?.customer_token || (req.headers?.authorization?.startsWith("Bearer ") ? req.headers.authorization.split(" ")[1] : null);
    if (token) {
      const decoded = jwt.verify(token, process.env.JWT_SECRET_KEY);
      const user = await User.findById(decoded.id).select("-password");
      if (user) {
        req.user = user;
        req.userId = user._id;
      }
    }
    next();
  } catch {
    next();
  }
};

couponRouter.get("/available", optionalAuth, getAvailableCoupons);
couponRouter.post("/apply", optionalAuth, applyCoupon);

couponRouter.post("/create", isAuth, createCoupon);
couponRouter.get("/admin/all", isAuth, getAllAdminCoupons);
couponRouter.get("/owner/my-coupons", isAuth, getOwnerCoupons);
couponRouter.put("/toggle/:id", isAuth, toggleCouponStatus);
couponRouter.delete("/:id", isAuth, deleteCoupon);

export default couponRouter;
