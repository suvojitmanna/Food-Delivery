import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, "../.env") });
dotenv.config();

import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import User from "../models/user.model.js";

const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;
const backendUrl =
  process.env.BASE_URL ||
  process.env.BACKEND_URL ||
  process.env.VITE_BASE_URL ||
  `http://localhost:${process.env.PORT || 8003}`;

if (googleClientId && googleClientSecret) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: googleClientId,
        clientSecret: googleClientSecret,
        callbackURL: `${backendUrl}/api/auth/google/callback`,
      },

      async (accessToken, refreshToken, profile, done) => {
        try {
          const email = profile.emails?.[0]?.value?.trim().toLowerCase();
          if (!email) {
            return done(new Error("Google account email not available"), null);
          }

          const existingUser = await User.findOne({ email });

          if (existingUser) {
            return done(null, existingUser);
          }

          const newUser = await User.create({
            fullName: profile.displayName || email.split("@")[0],
            email,
            googleId: profile.id,
            profilePic: profile.photos?.[0]?.value || "",
            authType: "google",
            role: "deliveryBoy",
            isEmailVerified: true,
            isProfileComplete: false,
          });

          return done(null, newUser);
        } catch (error) {
          return done(error, null);
        }
      },
    ),
  );
} else {
  console.warn(
    "Google OAuth credentials missing in environment variables. Google OAuth strategy disabled.",
  );
}

passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id);
    done(null, user);
  } catch (error) {
    done(error, null);
  }
});