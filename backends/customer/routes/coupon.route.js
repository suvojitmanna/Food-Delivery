import { isAuth } from "../middleware/isAuth.js";
import { createCouponRouter } from "../../../shared/routes/coupon.route.js";

const couponRouter = createCouponRouter({
  isAuth,
  cookieNames: ["customer_token"],
});

export default couponRouter;
