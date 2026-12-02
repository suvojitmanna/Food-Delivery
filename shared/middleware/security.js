import { getAllowedOrigins, isProduction } from "../config/env.js";

export const securityHeaders = () => (req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("X-DNS-Prefetch-Control", "off");
  res.setHeader("X-XSS-Protection", "0");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(self)",
  );
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");

  if (isProduction() || req.secure) {
    res.setHeader(
      "Strict-Transport-Security",
      "max-age=31536000; includeSubDomains",
    );
  }
  next();
};

export const getAuthCookieOptions = () => ({
  secure: isProduction(),
  sameSite: isProduction() ? "none" : "lax",
  maxAge: 7 * 24 * 60 * 60 * 1000,
  httpOnly: true,
});

export const createCorsOptions = () => {
  const allowedOrigins = getAllowedOrigins();

  return {
    origin: (origin, callback) => {
      if (!origin) {
        return callback(null, true);
      }
      const normalized = origin.trim().replace(/\/+$/, "");
      if (allowedOrigins.has(normalized)) {
        return callback(null, true);
      }
      if (!isProduction()) {
        if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(normalized)) {
          return callback(null, true);
        }
      }
      return callback(null, false);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-Vingo-Portal",
      "X-Requested-With",
    ],
  };
};

export const createRateLimiter = ({
  windowMs = 15 * 60 * 1000,
  max = 60,
  message = "Too many requests. Please try again later.",
  keyPrefix = "rl",
  keyGenerator = (req) =>
    `${keyPrefix}:${req.ip || req.socket?.remoteAddress || "unknown"}`,
  maxEntries = 10000,
} = {}) => {
  const store = new Map();

  const cleanupTimer = setInterval(
    () => {
      const now = Date.now();
      for (const [key, entry] of store.entries()) {
        if (entry.resetAt <= now) {
          store.delete(key);
        }
      }
    },
    Math.min(windowMs, 60 * 1000),
  );
  if (typeof cleanupTimer.unref === "function") {
    cleanupTimer.unref();
  }

  return (req, res, next) => {
    const now = Date.now();
    const key = keyGenerator(req);

    let entry = store.get(key);
    if (!entry || entry.resetAt <= now) {
      if (store.size >= maxEntries) {
        const firstKey = store.keys().next().value;
        if (firstKey !== undefined) store.delete(firstKey);
      }
      entry = { count: 0, resetAt: now + windowMs };
      store.set(key, entry);
    }

    entry.count += 1;
    const remaining = Math.max(0, max - entry.count);
    const resetSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));

    res.setHeader("RateLimit-Limit", String(max));
    res.setHeader("RateLimit-Remaining", String(remaining));
    res.setHeader("RateLimit-Reset", String(resetSeconds));

    if (entry.count > max) {
      res.setHeader("Retry-After", String(resetSeconds));
      return res.status(429).json({
        success: false,
        message,
      });
    }

    return next();
  };
};

export const notFoundHandler = (req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
};

export const errorHandler = (err, req, res, _next) => {
  if (res.headersSent) {
    return;
  }

  let statusCode = Number(err?.statusCode || err?.status) || 500;
  let message = err?.message || "Internal Server Error";

  if (err?.name === "MulterError") {
    statusCode = 400;
    if (err.code === "LIMIT_FILE_SIZE") {
      message = "Uploaded file is too large. Maximum allowed size is exceeded.";
    }
  } else if (
    err?.type === "entity.parse.failed" ||
    err instanceof SyntaxError
  ) {
    statusCode = 400;
    message = "Invalid JSON request payload.";
  } else if (err?.name === "CastError") {
    statusCode = 400;
    message = `Invalid ${err.path || "identifier"} format.`;
  } else if (err?.name === "ValidationError") {
    statusCode = 400;
    message =
      Object.values(err.errors || {})
        .map((e) => e.message)
        .join(", ") || "Validation failed.";
  } else if (err?.code === 11000) {
    statusCode = 409;
    const dupFields = Object.keys(err.keyPattern || {});
    message = dupFields.length
      ? `Duplicate value for ${dupFields.join(", ")}.`
      : "Resource already exists.";
  } else if (statusCode >= 500) {
    console.error(`[Error] ${req.method} ${req.originalUrl}:`, err);
    if (isProduction()) {
      message = "Internal Server Error";
    }
  }

  res.status(statusCode).json({
    success: false,
    message,
  });
};
