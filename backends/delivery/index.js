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
import orderRouter from "./routes/order.route.js";
import { createServiceApp } from "../../shared/appFactory.js";

await createServiceApp({
  serviceName: "backend-delivery",
  defaultPort: 8003,
  startupLabel: "🛵 [Delivery Partner Service]",
  routes: [
    { path: "/api/auth", router: authRouter },
    { path: "/api/user", router: userRouter },
    { path: "/api/order", router: orderRouter },
  ],
});
