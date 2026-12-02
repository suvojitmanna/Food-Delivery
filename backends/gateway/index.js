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
import mongoose from "mongoose";
import { Server } from "socket.io";
import connectDb from "../../shared/config/db.js";
import {
  getInternalSocketSecret,
  isProduction,
  validateServiceEnv,
} from "../../shared/config/env.js";
import { timingSafeEqualStr } from "../../shared/utils/cryptoUtils.js";
import {
  createCorsOptions,
  createRateLimiter,
  errorHandler,
  notFoundHandler,
  securityHeaders,
} from "../../shared/middleware/security.js";
import { socketHandler } from "./socket.js";

validateServiceEnv({
  serviceName: "backend-gateway",
  requireMongo: true,
  requireJwt: true,
  requireSession: false,
});

const app = express();
const port = Number(process.env.PORT) || 8000;
const server = http.createServer(app);

server.requestTimeout = 30000;
server.headersTimeout = 35000;

const CUSTOMER_SERVICE =
  process.env.CUSTOMER_SERVICE_URL || "http://localhost:8001";
const OWNER_SERVICE = process.env.OWNER_SERVICE_URL || "http://localhost:8002";
const DELIVERY_SERVICE =
  process.env.DELIVERY_SERVICE_URL || "http://localhost:8003";
const ADMIN_SERVICE = process.env.ADMIN_SERVICE_URL || "http://localhost:8004";

const SERVICE_BY_PORTAL = {
  customer: CUSTOMER_SERVICE,
  user: CUSTOMER_SERVICE,
  owner: OWNER_SERVICE,
  delivery: DELIVERY_SERVICE,
  deliveryBoy: DELIVERY_SERVICE,
  admin: ADMIN_SERVICE,
};

const corsOptions = createCorsOptions();

const io = new Server(server, {
  cors: corsOptions,
});

app.set("trust proxy", 1);
app.disable("x-powered-by");
app.set("io", io);

app.use(securityHeaders());
app.use(cors(corsOptions));
app.use(cookieParser());

connectDb("backend-gateway");
socketHandler(io);

app.post(
  "/internal/socket-emit",
  express.json({ limit: "2mb" }),
  (req, res) => {
    try {
      const providedSecret = String(req.headers["x-internal-secret"] || "");
      const expectedSecret = getInternalSocketSecret();
      if (
        !expectedSecret ||
        !timingSafeEqualStr(providedSecret, expectedSecret)
      ) {
        return res.status(401).json({
          success: false,
          error: "Unauthorized internal emit request",
        });
      }

      const { event, data, room } = req.body || {};
      if (!event || typeof event !== "string") {
        return res.status(400).json({ error: "Valid event name required" });
      }

      if (room && typeof room === "string") {
        io.to(room).emit(event, data);
      } else {
        io.emit(event, data);
      }

      return res
        .status(200)
        .json({ success: true, broadcasted: true, event, room: room || null });
    } catch (error) {
      console.error("[Gateway Socket-Emit Error]:", error.message);
      return res.status(500).json({
        success: false,
        error: isProduction() ? "Internal Server Error" : error.message,
      });
    }
  },
);

const matchesOriginUrl = (sourceHeader, configuredUrl, devPort) => {
  if (!sourceHeader) return false;
  if (configuredUrl) {
    try {
      const targetOrigin = new URL(configuredUrl).origin;
      if (sourceHeader.startsWith(targetOrigin)) return true;
    } catch {
      return devPort
        ? new RegExp(
            `^https?://(localhost|127\\.0\\.0\\.1):${devPort}(/|$)`,
            "i",
          ).test(sourceHeader)
        : false;
    }
  }
  return devPort
    ? new RegExp(
        `^https?://(localhost|127\\.0\\.0\\.1):${devPort}(/|$)`,
        "i",
      ).test(sourceHeader)
    : false;
};

const resolvePortalService = (req, fallbackService = CUSTOMER_SERVICE) => {
  const headerPortal = String(req.headers["x-vingo-portal"] || "")
    .trim()
    .toLowerCase();
  if (headerPortal && SERVICE_BY_PORTAL[headerPortal]) {
    return SERVICE_BY_PORTAL[headerPortal];
  }

  const originOrReferer = req.headers.origin || req.headers.referer || "";
  if (matchesOriginUrl(originOrReferer, process.env.ADMIN_CLIENT_URL, 5176)) {
    return ADMIN_SERVICE;
  }
  if (
    matchesOriginUrl(originOrReferer, process.env.DELIVERY_CLIENT_URL, 5175)
  ) {
    return DELIVERY_SERVICE;
  }
  if (matchesOriginUrl(originOrReferer, process.env.OWNER_CLIENT_URL, 5174)) {
    return OWNER_SERVICE;
  }
  if (
    matchesOriginUrl(originOrReferer, process.env.CUSTOMER_CLIENT_URL, 5173)
  ) {
    return CUSTOMER_SERVICE;
  }

  if (req.cookies?.admin_token) return ADMIN_SERVICE;
  if (req.cookies?.delivery_token) return DELIVERY_SERVICE;
  if (req.cookies?.owner_token) return OWNER_SERVICE;
  if (req.cookies?.customer_token) return CUSTOMER_SERVICE;

  return fallbackService;
};

const proxyTo = (targetService) => async (req, res) => {
  try {
    const targetUrl = `${targetService}${req.originalUrl}`;
    const headers = { ...req.headers };
    delete headers.host;
    delete headers.connection;
    delete headers["content-length"];
    delete headers["transfer-encoding"];

    const hasRequestBody =
      !["GET", "HEAD"].includes(req.method) &&
      (Boolean(req.headers["content-length"]) ||
        Boolean(req.headers["transfer-encoding"]));

    const fetchOptions = {
      method: req.method,
      headers,
      redirect: "manual",
      signal: AbortSignal.timeout(30000),
      ...(hasRequestBody ? { body: req, duplex: "half" } : {}),
    };

    const response = await fetch(targetUrl, fetchOptions);

    const setCookies =
      typeof response.headers.getSetCookie === "function"
        ? response.headers.getSetCookie()
        : [];

    response.headers.forEach((value, key) => {
      const lower = key.toLowerCase();
      if (
        lower === "transfer-encoding" ||
        lower === "set-cookie" ||
        lower === "content-encoding" ||
        lower === "content-length"
      ) {
        return;
      }
      res.setHeader(key, value);
    });

    for (const cookieVal of setCookies) {
      res.append("set-cookie", cookieVal);
    }

    res.status(response.status);
    const bodyBuffer = Buffer.from(await response.arrayBuffer());
    return res.send(bodyBuffer);
  } catch (err) {
    console.error(`[Gateway Proxy Error -> ${targetService}]:`, err.message);
    return res.status(502).json({
      success: false,
      message: isProduction()
        ? "Service temporarily unavailable."
        : `Gateway failed to reach downstream microservice: ${err.message}`,
    });
  }
};

const gatewayRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.GATEWAY_RATE_LIMIT_MAX) || 1200,
  keyPrefix: "gateway",
});
app.use("/api", gatewayRateLimiter);

app.use("/api/admin", proxyTo(ADMIN_SERVICE));
app.use("/api/gold", proxyTo(CUSTOMER_SERVICE));
app.use("/api/delivery-address", proxyTo(CUSTOMER_SERVICE));

app.use("/api/coupon", (req, res, next) => {
  const pathUrl = req.path;
  if (pathUrl.startsWith("/admin")) {
    return proxyTo(ADMIN_SERVICE)(req, res, next);
  }
  if (pathUrl.startsWith("/owner")) {
    return proxyTo(OWNER_SERVICE)(req, res, next);
  }
  if (pathUrl.startsWith("/available") || pathUrl.startsWith("/apply")) {
    return proxyTo(CUSTOMER_SERVICE)(req, res, next);
  }
  return proxyTo(resolvePortalService(req, ADMIN_SERVICE))(req, res, next);
});

app.use("/api/shop", (req, res, next) => {
  const pathUrl = req.path;
  if (
    pathUrl.startsWith("/create-edit") ||
    pathUrl.startsWith("/toggle-status") ||
    pathUrl.startsWith("/get-my") ||
    pathUrl.startsWith("/earnings") ||
    pathUrl.startsWith("/payout") ||
    pathUrl.includes("business-email") ||
    req.method === "DELETE"
  ) {
    return proxyTo(OWNER_SERVICE)(req, res, next);
  }
  return proxyTo(resolvePortalService(req, CUSTOMER_SERVICE))(req, res, next);
});

app.use("/api/item", (req, res, next) => {
  const pathUrl = req.path;
  if (
    pathUrl.startsWith("/add-item") ||
    pathUrl.startsWith("/edit-item") ||
    pathUrl.startsWith("/toggle-availability") ||
    pathUrl.startsWith("/delete")
  ) {
    return proxyTo(OWNER_SERVICE)(req, res, next);
  }
  return proxyTo(resolvePortalService(req, CUSTOMER_SERVICE))(req, res, next);
});

app.use("/api/order", (req, res, next) => {
  const pathUrl = req.path;
  if (
    pathUrl.startsWith("/get-assignment") ||
    pathUrl.startsWith("/accept-order") ||
    pathUrl.startsWith("/assignment") ||
    pathUrl.startsWith("/get-current-order") ||
    pathUrl.startsWith("/send-delivery-otp") ||
    pathUrl.startsWith("/send-verify-otp") ||
    pathUrl.startsWith("/delivery-earnings") ||
    pathUrl.startsWith("/delivery-payout") ||
    pathUrl.startsWith("/delivery-cod-settle")
  ) {
    return proxyTo(DELIVERY_SERVICE)(req, res, next);
  }
  if (pathUrl.startsWith("/update-status")) {
    return proxyTo(OWNER_SERVICE)(req, res, next);
  }
  if (
    pathUrl.startsWith("/my-orders") ||
    pathUrl.startsWith("/get-order-by-id")
  ) {
    return proxyTo(resolvePortalService(req, CUSTOMER_SERVICE))(req, res, next);
  }
  return proxyTo(CUSTOMER_SERVICE)(req, res, next);
});

app.use("/api/auth", (req, res, next) => {
  return proxyTo(resolvePortalService(req, CUSTOMER_SERVICE))(req, res, next);
});

app.use("/api/user", (req, res, next) => {
  const pathUrl = req.path;
  if (
    pathUrl.startsWith("/delivery-onboarding") ||
    pathUrl.startsWith("/toggle-duty") ||
    pathUrl.includes("contact-email-otp")
  ) {
    return proxyTo(DELIVERY_SERVICE)(req, res, next);
  }
  return proxyTo(resolvePortalService(req, CUSTOMER_SERVICE))(req, res, next);
});

app.get("/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    service: "backend-gateway",
    port,
    ...(isProduction()
      ? {}
      : {
          services: {
            customer: CUSTOMER_SERVICE,
            owner: OWNER_SERVICE,
            delivery: DELIVERY_SERVICE,
            admin: ADMIN_SERVICE,
          },
        }),
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

app.use(notFoundHandler);
app.use(errorHandler);

server.listen(port, () => {
  console.log(`🚀 [Gateway & Socket Hub] Running on http://localhost:${port}`);
});

let shuttingDown = false;
const shutdown = (signal) => {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[backend-gateway] Received ${signal}; closing server...`);
  server.close(async () => {
    try {
      await mongoose.connection.close();
    } catch (err) {
      console.error("[backend-gateway] Error closing DB:", err.message);
    }
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
