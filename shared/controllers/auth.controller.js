import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/user.model.js";
import genToken from "../utils/token.js";
import {
  sendAuthOtpEmail,
  sendCongratulationsEmail,
  sendOtpEmail,
} from "../utils/mail.js";
import { isAdminOnboardingAllowed, isProduction } from "../config/env.js";
import {
  generateNumericOtp,
  timingSafeEqualStr,
} from "../utils/cryptoUtils.js";
import { getAuthCookieOptions } from "../middleware/security.js";
import { sanitizeUser } from "../utils/sanitize.js";

const ROLE_LABELS = {
  user: "Customer",
  owner: "Restaurant Owner",
  deliveryBoy: "Delivery Partner",
  admin: "Platform Admin",
};

const COOKIE_BY_ROLE = {
  user: "customer_token",
  owner: "owner_token",
  deliveryBoy: "delivery_token",
  admin: "admin_token",
};

const CLIENT_URL_BY_ROLE = {
  user: "http://localhost:5173",
  owner: "http://localhost:5174",
  deliveryBoy: "http://localhost:5175",
  admin: "http://localhost:5176",
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const getRoleLabel = (role) => ROLE_LABELS[role] || role || "User";

export const createAuthController = ({
  serviceRole = "user",
  cookieName = COOKIE_BY_ROLE[serviceRole] || "customer_token",
  defaultClientUrl = CLIENT_URL_BY_ROLE[serviceRole] || "http://localhost:5173",
} = {}) => {
  const portalLabel = getRoleLabel(serviceRole);
  const includeKyc =
    serviceRole === "deliveryBoy" ||
    serviceRole === "owner" ||
    serviceRole === "admin";

  const formatUser = (user) => sanitizeUser(user, { includeKyc });

  const resolveClientUrl = () =>
    process.env.VITE_CLIENT_URL || process.env.CLIENT_URL || defaultClientUrl;

  const signup = async (req, res) => {
    try {
      const { fullName, email, password, mobile, otp } = req.body || {};
      if (!email || !EMAIL_REGEX.test(String(email).trim())) {
        return res
          .status(400)
          .json({ success: false, message: "A valid email is required." });
      }
      const cleanEmail = String(email).trim().toLowerCase();

      if (otp) {
        const user = await User.findOne({ email: cleanEmail }).select(
          "+signupOtp +signupOtpExpires",
        );
        if (!user) {
          return res.status(404).json({
            success: false,
            message: "Registration session not found. Please sign up again.",
          });
        }

        if (!user.role || user.role !== serviceRole) {
          return res.status(403).json({
            success: false,
            message: `Access denied: This email is registered as a ${getRoleLabel(user.role)}.`,
          });
        }

        if (
          !user.signupOtp ||
          !timingSafeEqualStr(String(user.signupOtp), String(otp).trim())
        ) {
          return res.status(400).json({
            success: false,
            message: "Invalid verification code. Please check your email.",
          });
        }

        if (
          !user.signupOtpExpires ||
          new Date(user.signupOtpExpires).getTime() < Date.now()
        ) {
          return res.status(400).json({
            success: false,
            message: "Verification code has expired. Please request a new one.",
          });
        }

        user.isEmailVerified = true;
        user.isProfileComplete = true;
        user.signupOtp = undefined;
        user.signupOtpExpires = undefined;
        await user.save();

        const token = await genToken(user._id);
        res.cookie(cookieName, token, getAuthCookieOptions());

        sendCongratulationsEmail({
          email: user.email,
          fullName: user.fullName,
          role: user.role,
          type: "signup",
        }).catch((err) => console.error("Welcome email error:", err.message));

        return res.status(201).json({
          success: true,
          user: formatUser(user),
          message: "Account verified and registered successfully!",
        });
      }

      if (!fullName || !String(fullName).trim()) {
        return res
          .status(400)
          .json({ success: false, message: "Full name is required." });
      }
      if (!password || String(password).length < 6) {
        return res.status(400).json({
          success: false,
          message: "Password must be at least 6 characters.",
        });
      }
      const cleanMobile = String(mobile || "").trim();
      if (!/^\d{10}$/.test(cleanMobile)) {
        return res.status(400).json({
          success: false,
          message: "Please enter a valid 10-digit mobile number.",
        });
      }

      const existingUser = await User.findOne({ email: cleanEmail }).select(
        "+password",
      );

      if (serviceRole === "admin") {
        const existingAdminCount = existingUser
          ? 1
          : await User.countDocuments({ role: "admin" });
        const adminAllowed = isAdminOnboardingAllowed({
          email: cleanEmail,
          existingUser,
          existingAdminCount,
        });
        if (!adminAllowed) {
          return res.status(403).json({
            success: false,
            message:
              "Access denied: This email is not authorized for Platform Admin registration.",
          });
        }
      }

      if (existingUser) {
        if (existingUser.authType === "google" || existingUser.googleId) {
          return res.status(400).json({
            success: false,
            message:
              "This email is registered with Google. You cannot sign up with email OTP. Please sign in with Google.",
          });
        }

        if (existingUser.role && existingUser.role !== serviceRole) {
          return res.status(400).json({
            success: false,
            message: `This email is already registered as a ${getRoleLabel(existingUser.role)}. An email cannot be used across different roles.`,
          });
        }

        if (existingUser.isEmailVerified && existingUser.password) {
          return res.status(400).json({
            success: false,
            message:
              "User already exists with this email. Please sign in instead.",
          });
        }
      }

      const mobileExists = await User.findOne({
        mobile: cleanMobile,
        email: { $ne: cleanEmail },
        isEmailVerified: true,
      }).select("_id");
      if (mobileExists) {
        return res.status(400).json({
          success: false,
          message: "Mobile number is already registered by another account.",
        });
      }

      const hashedPassword = await bcrypt.hash(String(password), 10);
      const generatedOtp = generateNumericOtp(6);
      const otpExpiry = new Date(Date.now() + 10 * 60 * 1000);

      if (existingUser) {
        existingUser.fullName = String(fullName).trim();
        existingUser.password = hashedPassword;
        existingUser.mobile = cleanMobile;
        existingUser.role = serviceRole;
        existingUser.signupOtp = generatedOtp;
        existingUser.signupOtpExpires = otpExpiry;
        existingUser.isProfileComplete = true;
        await existingUser.save();
      } else {
        await User.create({
          fullName: String(fullName).trim(),
          email: cleanEmail,
          role: serviceRole,
          mobile: cleanMobile,
          password: hashedPassword,
          signupOtp: generatedOtp,
          signupOtpExpires: otpExpiry,
          isEmailVerified: false,
          isProfileComplete: true,
        });
      }

      const emailSent = await sendAuthOtpEmail({
        email: cleanEmail,
        otp: generatedOtp,
        fullName: String(fullName).trim(),
        type: "signup",
        role: serviceRole,
      });

      return res.status(200).json({
        success: true,
        requiresOtp: true,
        email: cleanEmail,
        message: emailSent
          ? "Verification code sent to your email! Please verify to complete registration."
          : "Verification code generated. Please check your email.",
      });
    } catch (error) {
      console.error("Signup Error:", error.message);
      return res.status(500).json({
        success: false,
        message: isProduction()
          ? "Signup failed"
          : error.message || "Signup failed",
      });
    }
  };

  const verifySignupOtp = async (req, res) => {
    try {
      const { email, otp } = req.body || {};
      if (!email || !otp) {
        return res
          .status(400)
          .json({ success: false, message: "Email and OTP are required." });
      }

      const cleanEmail = String(email).trim().toLowerCase();
      const user = await User.findOne({ email: cleanEmail }).select(
        "+signupOtp +signupOtpExpires",
      );

      if (!user) {
        return res
          .status(404)
          .json({ success: false, message: "Account not found." });
      }

      if (user.authType === "google" || user.googleId) {
        return res.status(400).json({
          success: false,
          message:
            "This email is registered with Google. Please sign in with Google.",
        });
      }

      if (!user.role || user.role !== serviceRole) {
        return res.status(403).json({
          success: false,
          message: `Access denied: This email is registered as a ${getRoleLabel(user.role)}.`,
        });
      }

      if (
        !user.signupOtp ||
        !timingSafeEqualStr(String(user.signupOtp), String(otp).trim())
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid verification code. Please check your email.",
        });
      }

      if (
        !user.signupOtpExpires ||
        new Date(user.signupOtpExpires).getTime() < Date.now()
      ) {
        return res.status(400).json({
          success: false,
          message: "Verification code has expired. Please request a new one.",
        });
      }

      user.isEmailVerified = true;
      user.isProfileComplete = true;
      user.signupOtp = undefined;
      user.signupOtpExpires = undefined;
      await user.save();

      const token = await genToken(user._id);
      res.cookie(cookieName, token, getAuthCookieOptions());

      sendCongratulationsEmail({
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        type: "signup",
      }).catch((err) => console.error("Welcome email error:", err.message));

      return res.status(200).json({
        success: true,
        user: formatUser(user),
        message: "Account verified and registered successfully!",
      });
    } catch (error) {
      console.error("Verify Signup OTP Error:", error.message);
      return res.status(500).json({
        success: false,
        message: isProduction()
          ? "Verification failed"
          : error.message || "Verification failed",
      });
    }
  };

  const signin = async (req, res) => {
    try {
      const { email, password, otp } = req.body || {};

      if (!email || !EMAIL_REGEX.test(String(email).trim())) {
        return res
          .status(400)
          .json({ success: false, message: "Valid email is required." });
      }

      const cleanEmail = String(email).trim().toLowerCase();
      const user = await User.findOne({ email: cleanEmail }).select(
        "+password +loginOtp +loginOtpExpires",
      );
      if (!user) {
        return res.status(400).json({
          success: false,
          message: "No account found with this email.",
        });
      }

      if (user.authType === "google" || (!user.password && user.googleId)) {
        return res.status(400).json({
          success: false,
          message:
            "This account was registered with Google. Please use Google Sign-In.",
        });
      }

      if (!user.role || user.role !== serviceRole) {
        return res.status(403).json({
          success: false,
          message: `Access denied: This account is registered as a ${getRoleLabel(user.role)}, not ${portalLabel}.`,
        });
      }

      if (otp) {
        if (
          !user.loginOtp ||
          !timingSafeEqualStr(String(user.loginOtp), String(otp).trim())
        ) {
          return res.status(400).json({
            success: false,
            message: "Invalid verification code. Please check your email.",
          });
        }

        if (
          !user.loginOtpExpires ||
          new Date(user.loginOtpExpires).getTime() < Date.now()
        ) {
          return res.status(400).json({
            success: false,
            message:
              "Verification code has expired. Please request a new code.",
          });
        }

        user.loginOtp = undefined;
        user.loginOtpExpires = undefined;
        await user.save();

        const token = await genToken(user._id);
        res.cookie(cookieName, token, getAuthCookieOptions());

        sendCongratulationsEmail({
          email: user.email,
          fullName: user.fullName,
          role: user.role,
          type: "signin",
        }).catch((err) =>
          console.error("Login alert email error:", err.message),
        );

        return res.status(200).json({
          success: true,
          user: formatUser(user),
          message: "Sign in successful!",
        });
      }

      if (!password) {
        return res
          .status(400)
          .json({ success: false, message: "Password is required." });
      }

      const isMatch = await bcrypt.compare(
        String(password),
        user.password || "",
      );
      if (!isMatch) {
        return res
          .status(401)
          .json({ success: false, message: "Incorrect Password." });
      }

      const generatedOtp = generateNumericOtp(6);
      user.loginOtp = generatedOtp;
      user.loginOtpExpires = new Date(Date.now() + 5 * 60 * 1000);
      await user.save();

      const emailSent = await sendAuthOtpEmail({
        email: cleanEmail,
        otp: generatedOtp,
        fullName: user.fullName,
        type: "signin",
        role: user.role,
      });

      return res.status(200).json({
        success: true,
        requiresOtp: true,
        email: cleanEmail,
        fullName: user.fullName,
        role: user.role,
        message: emailSent
          ? "Security code sent to your email! Please enter it to sign in."
          : "Security code generated. Please check your email.",
      });
    } catch (error) {
      console.error("Signin Error:", error.message);
      return res.status(500).json({
        success: false,
        message: isProduction()
          ? "Signin failed"
          : error.message || "Signin failed",
      });
    }
  };

  const verifySigninOtp = async (req, res) => {
    try {
      const { email, otp } = req.body || {};
      if (!email || !otp) {
        return res
          .status(400)
          .json({ success: false, message: "Email and OTP are required." });
      }

      const cleanEmail = String(email).trim().toLowerCase();
      const user = await User.findOne({ email: cleanEmail }).select(
        "+password +loginOtp +loginOtpExpires",
      );
      if (!user) {
        return res
          .status(404)
          .json({ success: false, message: "User not found." });
      }

      if (user.authType === "google" || (!user.password && user.googleId)) {
        return res.status(400).json({
          success: false,
          message:
            "This account was registered with Google. Please use Google Sign-In.",
        });
      }

      if (!user.role || user.role !== serviceRole) {
        return res.status(403).json({
          success: false,
          message: `Access denied: This account is registered as a ${getRoleLabel(user.role)}, not ${portalLabel}.`,
        });
      }

      if (
        !user.loginOtp ||
        !timingSafeEqualStr(String(user.loginOtp), String(otp).trim())
      ) {
        return res
          .status(400)
          .json({ success: false, message: "Invalid verification code." });
      }

      if (
        !user.loginOtpExpires ||
        new Date(user.loginOtpExpires).getTime() < Date.now()
      ) {
        return res.status(400).json({
          success: false,
          message: "Verification code has expired. Please request a new code.",
        });
      }

      user.loginOtp = undefined;
      user.loginOtpExpires = undefined;
      await user.save();

      const token = await genToken(user._id);
      res.cookie(cookieName, token, getAuthCookieOptions());

      sendCongratulationsEmail({
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        type: "signin",
      }).catch((err) => console.error("Login email error:", err.message));

      return res.status(200).json({
        success: true,
        user: formatUser(user),
        message: "Sign in successful!",
      });
    } catch (error) {
      console.error("Verify Signin OTP Error:", error.message);
      return res.status(500).json({
        success: false,
        message: isProduction()
          ? "Verification failed"
          : error.message || "Verification failed",
      });
    }
  };

  const resendAuthOtp = async (req, res) => {
    try {
      const { email, type = "signin" } = req.body || {};
      if (!email || !EMAIL_REGEX.test(String(email).trim())) {
        return res
          .status(400)
          .json({ success: false, message: "Valid email is required." });
      }

      const cleanEmail = String(email).trim().toLowerCase();
      const user = await User.findOne({ email: cleanEmail }).select(
        "+password",
      );
      if (!user) {
        return res
          .status(404)
          .json({ success: false, message: "User not found." });
      }

      if (user.authType === "google" || (!user.password && user.googleId)) {
        return res.status(400).json({
          success: false,
          message:
            "This account was registered with Google. Please use Google Sign-In.",
        });
      }

      if (!user.role || user.role !== serviceRole) {
        return res.status(403).json({
          success: false,
          message: `Access denied: This account is registered as a ${getRoleLabel(user.role)}, not ${portalLabel}.`,
        });
      }

      const safeType = type === "signup" ? "signup" : "signin";
      const generatedOtp = generateNumericOtp(6);
      const expiry = new Date(
        Date.now() + (safeType === "signup" ? 10 : 5) * 60 * 1000,
      );

      if (safeType === "signup") {
        user.signupOtp = generatedOtp;
        user.signupOtpExpires = expiry;
      } else {
        user.loginOtp = generatedOtp;
        user.loginOtpExpires = expiry;
      }

      await user.save();

      await sendAuthOtpEmail({
        email: cleanEmail,
        otp: generatedOtp,
        fullName: user.fullName,
        type: safeType,
        role: user.role,
      });

      return res.status(200).json({
        success: true,
        message: "New verification code has been sent to your email.",
      });
    } catch (error) {
      console.error("Resend Auth OTP Error:", error.message);
      return res.status(500).json({
        success: false,
        message: isProduction()
          ? "Failed to resend code"
          : error.message || "Failed to resend code",
      });
    }
  };

  const signOut = async (_req, res) => {
    try {
      const clearOpts = {
        httpOnly: true,
        secure: isProduction(),
        sameSite: isProduction() ? "none" : "lax",
      };
      res.clearCookie(cookieName, clearOpts);
      res.clearCookie("token", clearOpts);

      return res.status(200).json({
        success: true,
        message: "Signout Successfully",
      });
    } catch (error) {
      console.error("Signout Error:", error.message);
      return res.status(500).json({
        success: false,
        message: "Signout failed",
      });
    }
  };

  const sendOtp = async (req, res) => {
    try {
      const { email } = req.body || {};
      if (!email || !EMAIL_REGEX.test(String(email).trim())) {
        return res.status(400).json({
          success: false,
          message: "Valid email is required",
        });
      }

      const cleanEmail = String(email).trim().toLowerCase();
      const user = await User.findOne({ email: cleanEmail });

      if (!user) {
        return res.status(404).json({
          success: false,
          message: "No account found with this email",
        });
      }

      if (!user.role || user.role !== serviceRole) {
        return res.status(403).json({
          success: false,
          message: `Access denied: Please reset password from the ${getRoleLabel(user.role)} portal.`,
        });
      }

      const otp = generateNumericOtp(6);
      const otpExpire = Date.now() + 5 * 60 * 1000;
      user.resetOtp = otp;
      user.resetOtpExpire = new Date(otpExpire);
      user.otpExpires = new Date(otpExpire);
      user.isOtpVerified = false;

      await user.save();
      const isSent = await sendOtpEmail(cleanEmail, otp);

      if (!isSent) {
        return res.status(500).json({
          success: false,
          message: "Failed to send OTP",
        });
      }

      return res.status(200).json({
        success: true,
        message: "OTP sent successfully",
      });
    } catch (error) {
      console.error("Send OTP Error:", error.message);
      return res.status(500).json({
        success: false,
        message: "Internal Server Error",
      });
    }
  };

  const verifyOtp = async (req, res) => {
    try {
      const { email, otp } = req.body || {};
      if (!email || !otp) {
        return res.status(400).json({
          success: false,
          message: "Email and OTP are required",
        });
      }

      const cleanEmail = String(email).trim().toLowerCase();
      const user = await User.findOne({ email: cleanEmail }).select(
        "+resetOtp +resetOtpExpire +otpExpires",
      );

      if (!user) {
        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      if (!user.role || user.role !== serviceRole) {
        return res.status(403).json({
          success: false,
          message: "Access denied for this portal",
        });
      }

      if (
        !user.resetOtp ||
        !timingSafeEqualStr(String(user.resetOtp), String(otp).trim())
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid OTP",
        });
      }

      const expiry = user.resetOtpExpire || user.otpExpires;
      if (!expiry || new Date(expiry).getTime() < Date.now()) {
        return res.status(400).json({
          success: false,
          message: "OTP expired",
        });
      }

      user.isOtpVerified = true;
      user.resetOtp = undefined;
      user.resetOtpExpire = undefined;
      user.otpExpires = undefined;
      await user.save();

      return res.status(200).json({
        success: true,
        message: "OTP verified successfully",
      });
    } catch (error) {
      console.error("Verify OTP Error:", error.message);
      return res.status(500).json({
        success: false,
        message: "Internal Server Error",
      });
    }
  };

  const resetPassword = async (req, res) => {
    try {
      const { email, newPassword, confirmPassword } = req.body || {};
      if (!email || !newPassword || !confirmPassword) {
        return res.status(400).json({
          success: false,
          message: "All fields are required",
        });
      }
      if (newPassword !== confirmPassword) {
        return res.status(400).json({
          success: false,
          message: "Passwords do not match",
        });
      }
      if (String(newPassword).length < 6) {
        return res.status(400).json({
          success: false,
          message: "Password must be at least 6 characters",
        });
      }

      const cleanEmail = String(email).trim().toLowerCase();
      const user = await User.findOne({ email: cleanEmail });

      if (!user) {
        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      if (!user.role || user.role !== serviceRole) {
        return res.status(403).json({
          success: false,
          message: "Access denied for this portal",
        });
      }

      if (!user.isOtpVerified) {
        return res.status(400).json({
          success: false,
          message: "OTP verification required",
        });
      }

      user.password = await bcrypt.hash(String(newPassword), 10);
      user.isOtpVerified = false;
      await user.save();

      return res.status(200).json({
        success: true,
        message: "Password reset successful",
      });
    } catch (error) {
      console.error("Reset Password Error:", error.message);
      return res.status(500).json({
        success: false,
        message: "Internal Server Error",
      });
    }
  };

  const googleAuthSuccess = async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: "Authentication Failed",
        });
      }

      const clientUrl = resolveClientUrl();

      if (!req.user.role || req.user.role !== serviceRole) {
        const userRoleLabel = getRoleLabel(req.user.role);
        const errorMsg = `Access denied: This email is registered as a ${userRoleLabel}. You cannot use it on the ${portalLabel} portal.`;
        return res.redirect(
          `${clientUrl}/auth-error?type=role-mismatch&email=${encodeURIComponent(
            req.user.email || "",
          )}&registeredRole=${encodeURIComponent(
            req.user.role || "",
          )}&message=${encodeURIComponent(errorMsg)}`,
        );
      }

      if (
        req.user.authType === "local" ||
        (req.user.authType !== "google" && req.user.password)
      ) {
        const errorMsg =
          "This email was registered using Email & Password OTP. Please sign in with your password and OTP instead of Google.";
        return res.redirect(
          `${clientUrl}/auth-error?type=otp-account&email=${encodeURIComponent(
            req.user.email || "",
          )}&message=${encodeURIComponent(errorMsg)}`,
        );
      }

      const secret = process.env.JWT_SECRET_KEY?.trim();
      if (!secret) {
        throw new Error("JWT_SECRET_KEY is not configured");
      }

      const token = jwt.sign({ id: req.user._id.toString() }, secret, {
        expiresIn: "7d",
      });

      res.cookie(cookieName, token, getAuthCookieOptions());

      sendCongratulationsEmail({
        email: req.user.email,
        fullName: req.user.fullName || "User",
        role: req.user.role || serviceRole,
        type: req.user.isProfileComplete ? "signin" : "signup",
        method: "google",
      }).catch((err) =>
        console.error("Google login email error:", err.message),
      );

      if (!req.user.mobile) {
        return res.redirect(`${clientUrl}/select-role`);
      }

      return res.redirect(clientUrl);
    } catch (error) {
      console.error("Google auth callback error:", error.message);
      return res.status(500).json({
        success: false,
        message: "Internal Server Error",
      });
    }
  };

  const completeProfile = async (req, res) => {
    try {
      const cleanMobile = String(req.body?.mobile || "").trim();
      if (!cleanMobile) {
        return res.status(400).json({
          success: false,
          message: "Mobile number is required",
        });
      }

      if (!/^\d{10}$/.test(cleanMobile)) {
        return res.status(400).json({
          success: false,
          message: "Please enter a valid 10-digit mobile number",
        });
      }

      const user = await User.findById(req.userId);
      if (!user) {
        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      const alreadyExists = await User.findOne({
        mobile: cleanMobile,
        _id: { $ne: user._id },
      }).select("_id");

      if (alreadyExists) {
        return res.status(400).json({
          success: false,
          message: "Mobile number already exists",
        });
      }

      user.mobile = cleanMobile;
      user.isProfileComplete = true;
      await user.save();

      return res.status(200).json({
        success: true,
        user: formatUser(user),
        message: "Mobile number saved successfully!",
      });
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: isProduction() ? "Internal Server Error" : error.message,
      });
    }
  };

  return {
    signup,
    verifySignupOtp,
    signin,
    verifySigninOtp,
    resendAuthOtp,
    signOut,
    sendOtp,
    verifyOtp,
    resetPassword,
    googleAuthSuccess,
    completeProfile,
  };
};
