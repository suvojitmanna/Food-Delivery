import jwt from "jsonwebtoken";

const AUTH_SECRET_SELECT =
  "-password -loginOtp -loginOtpExpires -signupOtp -signupOtpExpires -resetOtp -otpExpires -resetOtpExpire -businessEmailOtp.otp";

const PORTAL_TOKEN_COOKIE_BY_ROLE = {
  user: "customer_token",
  owner: "owner_token",
  deliveryBoy: "delivery_token",
  admin: "admin_token",
};

const extractTokenFromRequest = (req, cookieName) => {
  const cookieToken = req.cookies?.[cookieName];
  if (cookieToken) return cookieToken;

  const authHeader = req.headers?.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  return null;
};

export const createIsAuth = ({
  UserModel,
  cookieName,
  allowedRole,
  portalLabel = allowedRole,
}) => {
  const targetCookie =
    cookieName || PORTAL_TOKEN_COOKIE_BY_ROLE[allowedRole] || "customer_token";

  return async (req, res, next) => {
    try {
      const secret = process.env.JWT_SECRET_KEY?.trim();
      if (!secret) {
        console.error("[isAuth] JWT_SECRET_KEY is not configured.");
        return res.status(500).json({
          success: false,
          message: "Authentication configuration error.",
        });
      }

      const token = extractTokenFromRequest(req, targetCookie);
      if (!token) {
        return res.status(401).json({
          success: false,
          message: `Unauthorized: No ${portalLabel} authentication token provided.`,
        });
      }

      const decoded = jwt.verify(token, secret);
      if (!decoded?.id) {
        return res.status(401).json({
          success: false,
          message: "Unauthorized: Invalid token payload.",
        });
      }

      const user = await UserModel.findById(decoded.id).select(
        AUTH_SECRET_SELECT,
      );
      if (!user) {
        return res.status(401).json({
          success: false,
          message: "User not found.",
        });
      }

      if (!user.role || user.role !== allowedRole) {
        return res.status(403).json({
          success: false,
          message: `Access denied: Account does not belong to the ${portalLabel} portal.`,
        });
      }

      req.userId = user._id;
      req.user = user;
      return next();
    } catch (error) {
      if (error?.name === "TokenExpiredError") {
        return res.status(401).json({
          success: false,
          message: "Session expired. Please sign in again.",
        });
      }
      if (error?.name === "JsonWebTokenError") {
        return res.status(401).json({
          success: false,
          message: "Invalid authentication token.",
        });
      }
      console.error("[isAuth] Middleware Error:", error.message);
      return res.status(500).json({
        success: false,
        message: "Internal Server Error",
      });
    }
  };
};

export const createOptionalAuth = ({ UserModel, cookieNames = [] }) => {
  const cookiesToCheck =
    Array.isArray(cookieNames) && cookieNames.length > 0
      ? cookieNames
      : ["customer_token", "owner_token", "admin_token", "delivery_token"];

  return async (req, _res, next) => {
    try {
      const secret = process.env.JWT_SECRET_KEY?.trim();
      if (!secret) return next();

      let token = null;
      for (const name of cookiesToCheck) {
        if (req.cookies?.[name]) {
          token = req.cookies[name];
          break;
        }
      }
      if (!token && req.headers?.authorization?.startsWith("Bearer ")) {
        token = req.headers.authorization.slice(7).trim();
      }
      if (!token) return next();

      const decoded = jwt.verify(token, secret);
      if (decoded?.id) {
        const user = await UserModel.findById(decoded.id).select(
          AUTH_SECRET_SELECT,
        );
        if (user) {
          req.user = user;
          req.userId = user._id;
        }
      }
    } catch (e){
      console.log(e);
    }
    return next();
  };
};
