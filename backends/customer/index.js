import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, ".env") });
dotenv.config();

import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import session from "express-session";
import passport from "passport";

import connectDb from "./config/db.js";
import "./config/passport.js";

import authRouter from "./routes/auth.route.js";
import userRouter from "./routes/user.route.js";
import shopRouter from "./routes/shop.route.js";
import itemRouter from "./routes/item.route.js";
import orderRouter from "./routes/order.route.js";
import addressRouter from "./routes/address.route.js";
import couponRouter from "./routes/coupon.route.js";

import { createSocketEmitter } from "../../shared/utils/socketEmitter.js";

const app = express();
const port = process.env.PORT || 8001;

// Setup Socket Emitter to broadcast to Central Gateway (port 8000)
const io = createSocketEmitter(process.env.GATEWAY_URL || "http://localhost:8000");
app.set("io", io);

app.use(
  cors({
    origin: (origin, callback) => callback(null, true),
    credentials: true,
  })
);

app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));
app.use(cookieParser());

app.use(
  session({
    secret: process.env.SESSION_SECRET || "vingo_customer_secret_key",
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    },
  })
);

app.use(passport.initialize());
app.use(passport.session());

// Customer API Routes
app.use("/api/auth", authRouter);
app.use("/api/user", userRouter);
app.use("/api/shop", shopRouter);
app.use("/api/item", itemRouter);
app.use("/api/delivery-address", addressRouter);
app.use("/api/order", orderRouter);
app.use("/api/coupon", couponRouter);

app.get("/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    service: "backend-customer",
    port,
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

connectDb().then(() => {
  app.listen(port, () => {
    console.log(`🛍️ [Customer Service] Running on http://localhost:${port}`);
  });
});
