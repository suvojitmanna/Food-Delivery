import { createAuthController } from "../../../shared/controllers/auth.controller.js";

const controller = createAuthController({
  serviceRole: "deliveryBoy",
  cookieName: "delivery_token",
  defaultClientUrl: "http://localhost:5175",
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
