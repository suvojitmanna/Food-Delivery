import crypto from "crypto";

const DEFAULT_DEV_CLIENT_ORIGINS = [
  "http://localhost:5173",
  "http://localhost:5174",
  "http://localhost:5175",
  "http://localhost:5176",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:5174",
  "http://127.0.0.1:5175",
  "http://127.0.0.1:5176",
];

let fallbackSessionSecret = null;

export const isProduction = () => process.env.NODE_ENV === "production";
export const parseCsvEnv = (value) => {
  if (!value || typeof value !== "string") return [];
  return value
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
};

export const getAllowedOrigins = () => {
  const configured = [
    ...parseCsvEnv(process.env.CORS_ORIGINS),
    process.env.CLIENT_URL,
    process.env.VITE_CLIENT_URL,
    process.env.CUSTOMER_CLIENT_URL,
    process.env.OWNER_CLIENT_URL,
    process.env.DELIVERY_CLIENT_URL,
    process.env.ADMIN_CLIENT_URL,
  ]
    .filter(Boolean)
    .map((origin) => origin.trim().replace(/\/+$/, ""));

  if (!isProduction()) {
    return new Set([...DEFAULT_DEV_CLIENT_ORIGINS, ...configured]);
  }

  return new Set(configured);
};

export const getSessionSecret = (serviceName = "service") => {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured) return configured;

  if (isProduction()) {
    throw new Error(
      `[${serviceName}] SESSION_SECRET is required in production.`,
    );
  }

  if (!fallbackSessionSecret) {
    fallbackSessionSecret = crypto.randomBytes(32).toString("hex");
    console.warn(
      `[${serviceName}] SESSION_SECRET not set; using ephemeral per-process dev secret.`,
    );
  }
  return fallbackSessionSecret;
};

export const getInternalSocketSecret = () => {
  const explicit = process.env.INTERNAL_SOCKET_SECRET?.trim();
  if (explicit) return explicit;

  const jwtKey = process.env.JWT_SECRET_KEY?.trim();
  if (jwtKey) {
    return crypto
      .createHmac("sha256", jwtKey)
      .update("vingo-internal-socket-v1")
      .digest("hex");
  }

  if (isProduction()) {
    throw new Error(
      "INTERNAL_SOCKET_SECRET or JWT_SECRET_KEY is required in production.",
    );
  }
  return "";
};

const getAdminAllowlist = () =>
  parseCsvEnv(process.env.ADMIN_EMAILS).map((email) => email.toLowerCase());

export const isAdminOnboardingAllowed = ({
  email,
  existingUser = null,
  existingAdminCount = 0,
}) => {
  if (existingUser?.role === "admin") return true;
  if (existingUser && existingUser.role && existingUser.role !== "admin") {
    return false;
  }

  const cleanEmail = String(email || "")
    .trim()
    .toLowerCase();
  if (!cleanEmail) return false;

  const allowlist = getAdminAllowlist();
  if (allowlist.length > 0) {
    return allowlist.includes(cleanEmail);
  }

  return Number(existingAdminCount) === 0;
};

export const validateServiceEnv = ({
  serviceName = "backend-service",
  requireMongo = true,
  requireJwt = true,
  requireSession = false,
} = {}) => {
  const missing = [];
  if (requireMongo && !process.env.MONGODB_URL?.trim()) {
    missing.push("MONGODB_URL");
  }
  if (requireJwt && !process.env.JWT_SECRET_KEY?.trim()) {
    missing.push("JWT_SECRET_KEY");
  }
  if (requireSession && isProduction() && !process.env.SESSION_SECRET?.trim()) {
    missing.push("SESSION_SECRET");
  }

  if (missing.length > 0) {
    throw new Error(
      `[${serviceName}] Missing required environment variables: ${missing.join(", ")}`,
    );
  }

  if (isProduction() && getAllowedOrigins().size === 0) {
    console.warn(
      `[${serviceName}] Warning: CORS_ORIGINS / CLIENT_URL not configured in production; browser CORS requests will be denied.`,
    );
  }
};
