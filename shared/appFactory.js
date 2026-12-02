import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import passport from "passport";
import session from "express-session";
import mongoose from "mongoose";
import connectDb from "./config/db.js";
import { getSessionSecret, validateServiceEnv } from "./config/env.js";
import { createSocketEmitter } from "./utils/socketEmitter.js";
import {
  createCorsOptions,
  createRateLimiter,
  errorHandler,
  getAuthCookieOptions,
  notFoundHandler,
  securityHeaders,
} from "./middleware/security.js";

export const createServiceApp = async ({
  serviceName,
  defaultPort,
  startupLabel,
  routes = [],
  configurePassport,
  jsonLimit = "2mb",
} = {}) => {
  validateServiceEnv({
    serviceName,
    requireMongo: true,
    requireJwt: true,
    requireSession: Boolean(configurePassport),
  });

  if (typeof configurePassport === "function") {
    configurePassport();
  }

  const app = express();
  const port = Number(process.env.PORT) || defaultPort;

  app.set("trust proxy", 1);
  app.disable("x-powered-by");

  const io = createSocketEmitter(
    process.env.GATEWAY_URL || "http://localhost:8000",
  );
  app.set("io", io);

  app.use(securityHeaders());
  app.use(cors(createCorsOptions()));
  app.use(express.json({ limit: jsonLimit }));
  app.use(express.urlencoded({ extended: true, limit: jsonLimit }));
  app.use(cookieParser());

  app.use(
    session({
      secret: getSessionSecret(serviceName),
      resave: false,
      saveUninitialized: false,
      cookie: getAuthCookieOptions(),
    }),
  );

  app.use(passport.initialize());
  app.use(passport.session());

  const authRateLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: Number(process.env.AUTH_RATE_LIMIT_MAX) || 120,
    keyPrefix: `${serviceName}:auth`,
    message: "Too many authentication requests. Please wait a few minutes.",
  });
  app.use("/api/auth", authRateLimiter);

  for (const { path, router } of routes) {
    app.use(path, router);
  }

  app.get("/health", (_req, res) => {
    res.status(200).json({
      status: "ok",
      service: serviceName,
      port,
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  await connectDb(serviceName);

  const server = app.listen(port, () => {
    console.log(
      `${startupLabel || `[${serviceName}]`} Running on http://localhost:${port}`,
    );
  });

  server.requestTimeout = 30000;
  server.headersTimeout = 35000;

  let shuttingDown = false;
  const shutdown = (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[${serviceName}] Received ${signal}; closing server...`);
    server.close(async () => {
      try {
        await mongoose.connection.close();
      } catch (err) {
        console.error(`[${serviceName}] Error closing DB:`, err.message);
      }
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));

  return { app, server };
};
