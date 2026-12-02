import express from "express";
import passport from "passport";

export const createAuthRouter = ({
  authController,
  isAuth,
  defaultClientUrl = "http://localhost:5173",
} = {}) => {
  const router = express.Router();

  router.post("/signup", authController.signup);
  router.post("/verify-signup-otp", authController.verifySignupOtp);
  router.post("/signin", authController.signin);
  router.post("/verify-signin-otp", authController.verifySigninOtp);
  router.post("/resend-auth-otp", authController.resendAuthOtp);
  router.get("/signout", authController.signOut);

  router.post("/send-otp", authController.sendOtp);
  router.post("/verify-otp", authController.verifyOtp);
  router.post("/reset-password", authController.resetPassword);

  router.get(
    "/google",
    passport.authenticate("google", { scope: ["profile", "email"] }),
  );
  router.get("/google/callback", (req, res, next) => {
    const clientUrl =
      process.env.VITE_CLIENT_URL || process.env.CLIENT_URL || defaultClientUrl;
    passport.authenticate("google", { session: false }, (err, user) => {
      if (err || !user) {
        const msg =
          err?.message || "Google authentication was cancelled or failed.";
        return res.redirect(
          `${clientUrl}/auth-error?type=oauth-failed&message=${encodeURIComponent(msg)}`,
        );
      }
      req.user = user;
      return authController.googleAuthSuccess(req, res, next);
    })(req, res, next);
  });

  router.put("/select-role", isAuth, authController.completeProfile);
  router.put("/complete-profile", isAuth, authController.completeProfile);

  return router;
};
