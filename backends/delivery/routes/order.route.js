import express from "express";
import { isAuth } from "../middleware/isAuth.js";
import {
  acceptOrder,
  cancelOrder,
  createRazorpayOrderForExisting,
  deleteOrder,
  getAssignment,
  getCurrentOrder,
  getDeliveryAssignment,
  getDeliveryPartnerEarnings,
  requestDeliveryPayout,
  settleDeliveryCodCash,
  getOrderById,
  getPlaceOrder,
  paymentFailed,
  placeOrder,
  sendDeliveryOtp,
  updateOrderStatus,
  verifyDeliveryOtp,
  verifyRazorpayPayment,
  rateOrder,
} from "../controllers/order.controller.js";

const orderRouter = express.Router();

orderRouter.post("/place-order", isAuth, placeOrder);
orderRouter.post("/rate/:orderId", isAuth, rateOrder);
orderRouter.post(
  "/create-razorpay-order/:orderId",
  isAuth,
  createRazorpayOrderForExisting,
);
orderRouter.post("/verify-payment", isAuth, verifyRazorpayPayment);
orderRouter.post("/payment-failed", isAuth, paymentFailed);
orderRouter.put("/cancel/:orderId", isAuth, cancelOrder);
orderRouter.get("/my-orders", isAuth, getPlaceOrder);
orderRouter.get("/get-assignment", isAuth, getDeliveryAssignment);
orderRouter.get("/get-current-order", isAuth, getCurrentOrder);
orderRouter.get("/delivery-earnings", isAuth, getDeliveryPartnerEarnings);
orderRouter.post("/delivery-payout", isAuth, requestDeliveryPayout);
orderRouter.post("/delivery-cod-settle", isAuth, settleDeliveryCodCash);
orderRouter.post("/update-status/:orderId/:shopId", isAuth, updateOrderStatus);
orderRouter.get("/assignment/:assignmentId", isAuth, getAssignment);
orderRouter.get("/accept-order/:assignmentId", isAuth, acceptOrder);
orderRouter.get("/get-order-by-id/:orderId", isAuth, getOrderById);
orderRouter.post("/send-delivery-otp", isAuth, sendDeliveryOtp);
orderRouter.post("/send-verify-otp", isAuth, verifyDeliveryOtp);
orderRouter.delete("/:id", isAuth, deleteOrder);

export default orderRouter;
