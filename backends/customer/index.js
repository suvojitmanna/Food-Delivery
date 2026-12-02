import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, ".env") });
dotenv.config();

import "./config/passport.js";
import authRouter from "./routes/auth.route.js";
import userRouter from "./routes/user.route.js";
import shopRouter from "./routes/shop.route.js";
import itemRouter from "./routes/item.route.js";
import orderRouter from "./routes/order.route.js";
import addressRouter from "./routes/address.route.js";
import couponRouter from "./routes/coupon.route.js";
import goldRouter from "./routes/gold.route.js";
import { createServiceApp } from "../../shared/appFactory.js";

await createServiceApp({
  serviceName: "backend-customer",
  defaultPort: 8001,
  startupLabel: "🛍️ [Customer Service]",
  routes: [
    { path: "/api/auth", router: authRouter },
    { path: "/api/user", router: userRouter },
    { path: "/api/shop", router: shopRouter },
    { path: "/api/item", router: itemRouter },
    { path: "/api/delivery-address", router: addressRouter },
    { path: "/api/order", router: orderRouter },
    { path: "/api/coupon", router: couponRouter },
    { path: "/api/gold", router: goldRouter },
  ],
});
