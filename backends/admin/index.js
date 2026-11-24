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
import adminRouter from "./routes/admin.route.js";
import couponRouter from "./routes/coupon.route.js";

import { createSocketEmitter } from "../../shared/utils/socketEmitter.js";

const app = express();
const port = process.env.PORT || 8004;

// Realtime socket emitter connecting to Gateway (port 8000)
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
    secret: process.env.SESSION_SECRET || "vingo_admin_secret_key",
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

// Vingo Main Owner / Admin API Routes
app.use("/api/auth", authRouter);
app.use("/api/user", userRouter);
app.use("/api/admin", adminRouter);
app.use("/api/coupon", couponRouter);

app.get("/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    service: "backend-admin",
    port,
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

connectDb().then(() => {
  app.listen(port, () => {
    console.log(`👑 [Vingo Main Owner / Admin Service] Running on http://localhost:${port}`);
  });
});
