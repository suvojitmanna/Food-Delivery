import { isAuth } from "../middleware/isAuth.js";
import { createCouponRouter } from "../../../shared/routes/coupon.route.js";

const couponRouter = createCouponRouter({
  isAuth,
  cookieNames: ["owner_token"],
});

export default couponRouter;
