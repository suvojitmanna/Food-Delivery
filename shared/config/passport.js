import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { isAdminOnboardingAllowed } from "./env.js";

export const configureGooglePassport = ({
  UserModel,
  serviceRole = "user",
  defaultPort = 8001,
} = {}) => {
  const googleClientId = process.env.GOOGLE_CLIENT_ID;
  const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const backendUrl =
    process.env.BASE_URL ||
    process.env.BACKEND_URL ||
    process.env.VITE_BASE_URL ||
    `http://localhost:${process.env.PORT || defaultPort}`;

  if (googleClientId && googleClientSecret) {
    passport.use(
      new GoogleStrategy(
        {
          clientID: googleClientId,
          clientSecret: googleClientSecret,
          callbackURL: `${backendUrl}/api/auth/google/callback`,
        },
        async (_accessToken, _refreshToken, profile, done) => {
          try {
            const email = profile.emails?.[0]?.value?.trim().toLowerCase();
            if (!email) {
              return done(
                new Error("Google account email not available"),
                null,
              );
            }

            const existingUser = await UserModel.findOne({ email }).select(
              "+password",
            );

            if (serviceRole === "admin") {
              const existingAdminCount = existingUser
                ? 1
                : await UserModel.countDocuments({ role: "admin" });
              const allowed = isAdminOnboardingAllowed({
                email,
                existingUser,
                existingAdminCount,
              });
              if (!allowed) {
                return done(
                  new Error(
                    "Access denied: this email is not authorized for Platform Admin access.",
                  ),
                  null,
                );
              }
            }

            if (existingUser) {
              return done(null, existingUser);
            }

            const newUser = await UserModel.create({
              fullName: profile.displayName || email.split("@")[0],
              email,
              googleId: profile.id,
              profilePic: profile.photos?.[0]?.value || "",
              authType: "google",
              role: serviceRole,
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
      `[${serviceRole}] Google OAuth credentials missing; Google OAuth strategy disabled.`,
    );
  }

  passport.serializeUser((user, done) => {
    done(null, user.id);
  });

  passport.deserializeUser(async (id, done) => {
    try {
      const user = await UserModel.findById(id).select(
        "-password -loginOtp -loginOtpExpires -signupOtp -signupOtpExpires -resetOtp -otpExpires -resetOtpExpire",
      );
      done(null, user);
    } catch (error) {
      done(error, null);
    }
  });
};
