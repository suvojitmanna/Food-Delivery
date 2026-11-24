import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, ".env") });
dotenv.config();

import express from "express";
import http from "http";
import cors from "cors";
import cookieParser from "cookie-parser";
import { Server } from "socket.io";
import connectDb from "./config/db.js";
import { socketHandler } from "./socket.js";

const app = express();
const port = process.env.PORT || 8000;
const server = http.createServer(app);

const CUSTOMER_SERVICE = process.env.CUSTOMER_SERVICE_URL || "http://localhost:8001";
const OWNER_SERVICE = process.env.OWNER_SERVICE_URL || "http://localhost:8002";
const DELIVERY_SERVICE = process.env.DELIVERY_SERVICE_URL || "http://localhost:8003";
const ADMIN_SERVICE = process.env.ADMIN_SERVICE_URL || "http://localhost:8004";

const corsOriginHandler = (origin, callback) => {
  callback(null, true);
};

const io = new Server(server, {
  cors: {
    origin: corsOriginHandler,
    credentials: true,
    methods: ["POST", "GET", "PUT", "DELETE", "PATCH", "OPTIONS"],
  },
});

app.set("io", io);

app.use(
  cors({
    origin: corsOriginHandler,
    credentials: true,
  })
);

app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));
app.use(cookieParser());

// Connect database for socket user status & location tracking
connectDb();
socketHandler(io);

// Internal Socket Event Relay Endpoint
// Allows any microservice (customer, owner, delivery, admin) to broadcast events through this gateway
app.post("/internal/socket-emit", (req, res) => {
  try {
    const { event, data, room } = req.body;
    if (!event) {
      return res.status(400).json({ error: "Event name required" });
    }

    if (room) {
      io.to(room).emit(event, data);
    } else {
      io.emit(event, data);
    }

    return res.status(200).json({ success: true, broadcasted: true, event, room });
  } catch (error) {
    console.error("[Gateway Socket-Emit Error]:", error);
    return res.status(500).json({ error: error.message });
  }
});

// Proxy helper using native fetch
const proxyTo = (targetService) => async (req, res) => {
  try {
    const targetUrl = `${targetService}${req.originalUrl}`;
    const headers = { ...req.headers };
    delete headers.host;
    delete headers["content-length"];

    const fetchOptions = {
      method: req.method,
      headers,
    };

    if (["POST", "PUT", "PATCH"].includes(req.method) && req.body && Object.keys(req.body).length > 0) {
      fetchOptions.headers["content-type"] = "application/json";
      fetchOptions.body = JSON.stringify(req.body);
    }

    const response = await fetch(targetUrl, fetchOptions);
    const contentType = response.headers.get("content-type") || "";

    response.headers.forEach((value, key) => {
      if (key.toLowerCase() !== "transfer-encoding") {
        res.setHeader(key, value);
      }
    });

    res.status(response.status);

    if (contentType.includes("application/json")) {
      const data = await response.json();
      return res.json(data);
    } else {
      const text = await response.text();
      return res.send(text);
    }
  } catch (err) {
    console.error(`[Gateway Proxy Error -> ${targetService}]:`, err.message);
    return res.status(502).json({
      success: false,
      message: `Gateway failed to reach downstream microservice at ${targetService}`,
      error: err.message,
    });
  }
};

// Route forwarding
app.use("/api/admin", proxyTo(ADMIN_SERVICE));
app.use("/api/coupon", proxyTo(CUSTOMER_SERVICE));
app.use("/api/delivery-address", proxyTo(CUSTOMER_SERVICE));
app.use("/api/shop", proxyTo(OWNER_SERVICE));
app.use("/api/item", proxyTo(OWNER_SERVICE));

// Split order endpoints to appropriate microservice
app.use("/api/order", (req, res, next) => {
  const path = req.path;
  if (
    path.startsWith("/get-assignment") ||
    path.startsWith("/accept-order") ||
    path.startsWith("/assignment") ||
    path.startsWith("/get-current-order") ||
    path.startsWith("/send-delivery-otp") ||
    path.startsWith("/send-verify-otp") ||
    path.startsWith("/delivery-earnings")
  ) {
    return proxyTo(DELIVERY_SERVICE)(req, res, next);
  } else if (path.startsWith("/update-status")) {
    return proxyTo(OWNER_SERVICE)(req, res, next);
  } else {
    return proxyTo(CUSTOMER_SERVICE)(req, res, next);
  }
});

app.use("/api/auth", proxyTo(CUSTOMER_SERVICE));
app.use("/api/user", proxyTo(CUSTOMER_SERVICE));

// Health check
app.get("/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    service: "backend-gateway",
    port,
    services: {
      customer: CUSTOMER_SERVICE,
      owner: OWNER_SERVICE,
      delivery: DELIVERY_SERVICE,
      admin: ADMIN_SERVICE,
    },
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

server.listen(port, () => {
  console.log(`🚀 [Gateway & Socket Hub] Running on http://localhost:${port}`);
});
