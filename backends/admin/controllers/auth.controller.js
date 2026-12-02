import { createAuthController } from "../../../shared/controllers/auth.controller.js";

const controller = createAuthController({
  serviceRole: "admin",
  cookieName: "admin_token",
  defaultClientUrl: "http://localhost:5176",
});

export const {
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
} = controller;
