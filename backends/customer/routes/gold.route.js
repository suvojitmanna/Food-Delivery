import express from "express";
import { isAuth } from "../middleware/isAuth.js";
import {
  getGoldOverview,
  createGoldSubscriptionOrder,
  verifyGoldSubscriptionPayment,
  markGoldSubscriptionFailed,
  toggleGoldAutoRenew,
  cancelGoldMembership,
} from "../controllers/gold.controller.js";

const goldRouter = express.Router();

goldRouter.get("/plans", isAuth, getGoldOverview);
goldRouter.post("/subscribe/create-order", isAuth, createGoldSubscriptionOrder);
goldRouter.post("/subscribe/verify", isAuth, verifyGoldSubscriptionPayment);
goldRouter.post("/subscribe/payment-failed", isAuth, markGoldSubscriptionFailed);
goldRouter.patch("/membership/auto-renew", isAuth, toggleGoldAutoRenew);
goldRouter.post("/membership/cancel", isAuth, cancelGoldMembership);

export default goldRouter;
