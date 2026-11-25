import User from "../models/user.model.js";
import bcrypt from "bcryptjs";
import genToken from "../utils/token.js";
import crypto from "crypto";
import {
  sendOtpEmail,
  sendAuthOtpEmail,
  sendCongratulationsEmail,
} from "../utils/mail.js";
import jwt from "jsonwebtoken";

const getCookieOptions = () => ({
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  maxAge: 7 * 24 * 60 * 60 * 1000,
  httpOnly: true,
});

export const signup = async (req, res) => {
  try {
    const { fullName, email, password, mobile, role, otp } = req.body;

    if (!email) {
      return res
        .status(400)
        .json({ success: false, message: "Email is required." });
    }
    const cleanEmail = email.trim().toLowerCase();

    if (otp) {
      const user = await User.findOne({ email: cleanEmail });
      if (!user) {
        return res.status(404).json({
          success: false,
          message: "Registration session not found. Please sign up again.",
        });
      }

      if (!user.signupOtp || user.signupOtp !== otp.toString().trim()) {
        return res.status(400).json({
          success: false,
          message: "Invalid verification code. Please check your email.",
        });
      }

      if (
        user.signupOtpExpires &&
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
      res.cookie("delivery_token", token, getCookieOptions());
      sendCongratulationsEmail({
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        type: "signup",
      }).catch((err) => console.error("Welcome email error:", err.message));

      return res.status(201).json({
        success: true,
        user,
        message: "Account verified and registered successfully!",
      });
    }

    if (!fullName || !fullName.trim()) {
      return res
        .status(400)
        .json({ success: false, message: "Full name is required." });
    }
    if (!password || password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters.",
      });
    }
    if (!mobile || mobile.trim().length !== 10) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid 10-digit mobile number.",
      });
    }
    const cleanMobile = mobile.trim();

    let existingUser = await User.findOne({ email: cleanEmail });
    if (existingUser) {
      if (existingUser.authType === "google" || existingUser.googleId) {
        return res.status(400).json({
          success: false,
          message: "This email is registered with Google. You cannot sign up with email OTP. Please sign in with Google.",
        });
      }

      if (existingUser.role && existingUser.role !== "deliveryBoy") {
        const roleNames = { user: "Customer", owner: "Restaurant Owner", deliveryBoy: "Delivery Partner", admin: "Platform Admin" };
        const roleLabel = roleNames[existingUser.role] || existingUser.role;
        return res.status(400).json({
          success: false,
          message: `This email is already registered as a ${roleLabel}. An email cannot be used across different roles.`,
        });
      }

      if (existingUser.isEmailVerified && existingUser.password) {
        return res.status(400).json({
          success: false,
          message: "User already exists with this email. Please sign in instead.",
        });
      }
    }

    const mobileExists = await User.findOne({
      mobile: cleanMobile,
      email: { $ne: cleanEmail },
      isEmailVerified: true,
    });
    if (mobileExists) {
      return res.status(400).json({
        success: false,
        message: "Mobile number is already registered by another account.",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const generatedOtp = crypto.randomInt(100000, 999999).toString();
    const otpExpiry = new Date(Date.now() + 10 * 60 * 1000);

    let user;
    if (existingUser) {
      existingUser.fullName = fullName.trim();
      existingUser.password = hashedPassword;
      existingUser.mobile = cleanMobile;
      existingUser.role = role || "user";
      existingUser.signupOtp = generatedOtp;
      existingUser.signupOtpExpires = otpExpiry;
      existingUser.isProfileComplete = true;
      user = await existingUser.save();
    } else {
      user = await User.create({
        fullName: fullName.trim(),
        email: cleanEmail,
        role: role || "user",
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
      fullName: fullName.trim(),
      type: "signup",
      role: role || "user",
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
    console.error("Signup Error:", error);
    return res
      .status(500)
      .json({ success: false, message: error.message || "Signup failed" });
  }
};

export const verifySignupOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) {
      return res
        .status(400)
        .json({ success: false, message: "Email and OTP are required." });
    }

    const cleanEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: cleanEmail });

    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "Account not found." });
    }

    if (user.authType === "google" || user.googleId) {
      return res.status(400).json({
        success: false,
        message: "This email is registered with Google. Please sign in with Google.",
      });
    }

    if (user.role && user.role !== "deliveryBoy") {
      const roleNames = { user: "Customer", owner: "Restaurant Owner", deliveryBoy: "Delivery Partner", admin: "Platform Admin" };
      const roleLabel = roleNames[user.role] || user.role;
      return res.status(403).json({
        success: false,
        message: `Access denied: This email is registered as a ${roleLabel}.`,
      });
    }

    if (!user.signupOtp || user.signupOtp !== otp.toString().trim()) {
      return res.status(400).json({
        success: false,
        message: "Invalid verification code. Please check your email.",
      });
    }

    if (
      user.signupOtpExpires &&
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
    res.cookie("delivery_token", token, getCookieOptions());

    sendCongratulationsEmail({
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      type: "signup",
    }).catch((err) => console.error("Welcome email error:", err.message));

    return res.status(200).json({
      success: true,
      user,
      message: "Account verified and registered successfully!",
    });
  } catch (error) {
    console.error("Verify Signup OTP Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Verification failed",
    });
  }
};

export const signin = async (req, res) => {
  try {
    const { email, password, otp } = req.body;

    if (!email) {
      return res
        .status(400)
        .json({ success: false, message: "Email is required." });
    }

    const cleanEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: cleanEmail });
    if (!user) {
      return res
        .status(400)
        .json({ success: false, message: "No account found with this email." });
    }

    if (user.authType === "google" || (!user.password && user.googleId)) {
      return res.status(400).json({
        success: false,
        message: "This account was registered with Google. Please use Google Sign-In.",
      });
    }

    if (user.role && user.role !== "deliveryBoy") {
      const roleNames = { user: "Customer", owner: "Restaurant Owner", deliveryBoy: "Delivery Partner", admin: "Platform Admin" };
      const roleLabel = roleNames[user.role] || user.role;
      return res.status(403).json({
        success: false,
        message: `Access denied: This account is registered as a ${roleLabel}, not Delivery Partner.`,
      });
    }

    if (otp) {
      if (!user.loginOtp || user.loginOtp !== otp.toString().trim()) {
        return res.status(400).json({
          success: false,
          message: "Invalid verification code. Please check your email.",
        });
      }

      if (
        user.loginOtpExpires &&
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
      res.cookie("delivery_token", token, getCookieOptions());

      sendCongratulationsEmail({
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        type: "signin",
      }).catch((err) => console.error("Login alert email error:", err.message));

      return res.status(200).json({
        success: true,
        user,
        message: "Sign in successful!",
      });
    }

    if (!password) {
      return res
        .status(400)
        .json({ success: false, message: "Password is required." });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res
        .status(401)
        .json({ success: false, message: "Incorrect Password." });
    }

    const generatedOtp = crypto.randomInt(100000, 999999).toString();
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
    console.error("Signin Error:", error);
    return res
      .status(500)
      .json({ success: false, message: error.message || "Signin failed" });
  }
};

export const verifySigninOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) {
      return res
        .status(400)
        .json({ success: false, message: "Email and OTP are required." });
    }

    const cleanEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: cleanEmail });
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "User not found." });
    }

    if (user.authType === "google" || (!user.password && user.googleId)) {
      return res.status(400).json({
        success: false,
        message: "This account was registered with Google. Please use Google Sign-In.",
      });
    }

    if (user.role && user.role !== "deliveryBoy") {
      const roleNames = { user: "Customer", owner: "Restaurant Owner", deliveryBoy: "Delivery Partner", admin: "Platform Admin" };
      const roleLabel = roleNames[user.role] || user.role;
      return res.status(403).json({
        success: false,
        message: `Access denied: This account is registered as a ${roleLabel}, not Delivery Partner.`,
      });
    }

    if (!user.loginOtp || user.loginOtp !== otp.toString().trim()) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid verification code." });
    }

    if (
      user.loginOtpExpires &&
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
    res.cookie("delivery_token", token, getCookieOptions());

    sendCongratulationsEmail({
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      type: "signin",
    }).catch((err) => console.error("Login email error:", err.message));

    return res.status(200).json({
      success: true,
      user,
      message: "Sign in successful!",
    });
  } catch (error) {
    console.error("Verify Signin OTP Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Verification failed",
    });
  }
};

export const resendAuthOtp = async (req, res) => {
  try {
    const { email, type = "signin" } = req.body;
    if (!email) {
      return res
        .status(400)
        .json({ success: false, message: "Email is required." });
    }

    const cleanEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: cleanEmail });
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "User not found." });
    }

    if (user.authType === "google" || (!user.password && user.googleId)) {
      return res.status(400).json({
        success: false,
        message: "This account was registered with Google. Please use Google Sign-In.",
      });
    }

    if (user.role && user.role !== "deliveryBoy") {
      const roleNames = { user: "Customer", owner: "Restaurant Owner", deliveryBoy: "Delivery Partner", admin: "Platform Admin" };
      const roleLabel = roleNames[user.role] || user.role;
      return res.status(403).json({
        success: false,
        message: `Access denied: This account is registered as a ${roleLabel}, not Delivery Partner.`,
      });
    }

    const generatedOtp = crypto.randomInt(100000, 999999).toString();
    const expiry = new Date(
      Date.now() + (type === "signup" ? 10 : 5) * 60 * 1000,
    );

    if (type === "signup") {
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
      type,
      role: user.role,
    });

    return res.status(200).json({
      success: true,
      message: "New verification code has been sent to your email.",
    });
  } catch (error) {
    console.error("Resend Auth OTP Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to resend code",
    });
  }
};

export const signOut = async (req, res) => {
  try {
    res.clearCookie("delivery_token", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    });
    res.clearCookie("token", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    });

    return res.status(200).json({
      success: true,
      message: "Signout Successfully",
    });
  } catch (error) {
    console.error("Signout Error:", error);
    return res
      .status(500)
      .json({ success: false, message: error.message || "Signout failed" });
  }
};

export const sendOtp = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Email is required",
      });
    }
    const user = await User.findOne({ email });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "No account found with this email",
      });
    }
    const otp = crypto.randomInt(100000, 999999).toString();
    const otpExpire = Date.now() + 5 * 60 * 1000;
    user.resetOtp = otp;
    user.resetOtpExpire = new Date(otpExpire);
    user.otpExpires = new Date(otpExpire);
    user.isOtpVerified = false;

    await user.save();
    const isSent = await sendOtpEmail(email, otp);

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

export const verifyOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) {
      return res.status(400).json({
        success: false,
        message: "Email and OTP are required",
      });
    }
    const user = await User.findOne({ email });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }
    if (user.resetOtp !== otp) {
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

export const resetPassword = async (req, res) => {
  try {
    const { email, newPassword, confirmPassword } = req.body;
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
    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters",
      });
    }
    const user = await User.findOne({ email });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }
    if (!user.isOtpVerified) {
      return res.status(400).json({
        success: false,
        message: "OTP verification required",
      });
    }
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    user.password = hashedPassword;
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

export const googleAuthSuccess = async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication Failed",
      });
    }

    const clientUrl =
      process.env.VITE_CLIENT_URL ||
      process.env.CLIENT_URL ||
      "http://localhost:5175";

    if (req.user.role && req.user.role !== "deliveryBoy") {
      const roleNames = { user: "Customer", owner: "Restaurant Owner", deliveryBoy: "Delivery Partner", admin: "Platform Admin" };
      const userRoleLabel = roleNames[req.user.role] || req.user.role;
      const errorMsg = `Access denied: This email is registered as a ${userRoleLabel}. You cannot use it on the Delivery Partner portal.`;
      return res.redirect(
        `${clientUrl}/auth-error?type=role-mismatch&email=${encodeURIComponent(
          req.user.email || ""
        )}&registeredRole=${encodeURIComponent(
          req.user.role
        )}&message=${encodeURIComponent(errorMsg)}`
      );
    }

    if (req.user.authType === "local" || (req.user.authType !== "google" && req.user.password)) {
      const errorMsg =
        "This email was registered using Email & Password OTP. Please sign in with your password and OTP instead of Google.";
      return res.redirect(
        `${clientUrl}/auth-error?type=otp-account&email=${encodeURIComponent(
          req.user.email || ""
        )}&message=${encodeURIComponent(errorMsg)}`
      );
    }

    const token = jwt.sign({ id: req.user._id }, process.env.JWT_SECRET_KEY, {
      expiresIn: "7d",
    });

    res.cookie("delivery_token", token, getCookieOptions());

    sendCongratulationsEmail({
      email: req.user.email,
      fullName: req.user.fullName || "User",
      role: req.user.role || "deliveryBoy",
      type: req.user.isProfileComplete ? "signin" : "signup",
      method: "google",
    }).catch((err) => console.error("Google login email error:", err.message));

    if (!req.user.mobile) {
      return res.redirect(`${clientUrl}/select-role`);
    }

    return res.redirect(clientUrl);
  } catch (error) {
    console.error("Google auth callback error:", error.message);

    res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};

export const completeProfile = async (req, res) => {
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

    const user = await User.findById(req.userId).select("-password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const alreadyExists = await User.findOne({
      mobile: cleanMobile,
      _id: { $ne: user._id },
    });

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
      user,
      message: "Mobile number saved successfully!",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
