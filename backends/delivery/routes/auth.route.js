import express from "express";
import passport from "passport";

import {
    completeProfile,
    googleAuthSuccess,
    resetPassword,
    sendOtp,
    signin,
    signOut,
    signup,
    verifyOtp,
    verifySigninOtp,
    verifySignupOtp,
    resendAuthOtp,
} from "../controllers/auth.controller.js";
import { isAuth } from "../middleware/isAuth.js";

const authRouter = express.Router();

authRouter.post("/signup", signup);
authRouter.post("/verify-signup-otp", verifySignupOtp);
authRouter.post("/signin", signin);
authRouter.post("/verify-signin-otp", verifySigninOtp);
authRouter.post("/resend-auth-otp", resendAuthOtp);
authRouter.get("/signout", signOut);

authRouter.post("/send-otp", sendOtp);
authRouter.post("/verify-otp", verifyOtp);
authRouter.post("/reset-password", resetPassword);

authRouter.get("/google", passport.authenticate("google", { scope: ["profile", "email"] }));
authRouter.get("/google/callback", (req, res, next) => {
  const clientUrl =
    process.env.VITE_CLIENT_URL ||
    process.env.CLIENT_URL ||
    "http://localhost:5175";
  passport.authenticate("google", { session: false }, (err, user) => {
    if (err || !user) {
      const msg = err?.message || "Google authentication was cancelled or failed.";
      return res.redirect(
        `${clientUrl}/auth-error?type=oauth-failed&message=${encodeURIComponent(msg)}`
      );
    }
    req.user = user;
    return googleAuthSuccess(req, res, next);
  })(req, res, next);
});
authRouter.put("/select-role", isAuth, completeProfile);
authRouter.put("/complete-profile", isAuth, completeProfile);

export default authRouter;
