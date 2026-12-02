import { createAuthController } from "../../../shared/controllers/auth.controller.js";

const controller = createAuthController({
  serviceRole: "owner",
  cookieName: "owner_token",
  defaultClientUrl: "http://localhost:5174",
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
