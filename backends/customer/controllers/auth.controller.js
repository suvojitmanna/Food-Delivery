import { createAuthController } from "../../../shared/controllers/auth.controller.js";

const controller = createAuthController({
  serviceRole: "user",
  cookieName: "customer_token",
  defaultClientUrl: "http://localhost:5173",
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
