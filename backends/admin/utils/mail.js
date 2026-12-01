import nodemailer from "nodemailer";
import dotenv from "dotenv";

dotenv.config();

const transporter = nodemailer.createTransport({
    service: "Gmail",
    port: 465,
    secure: true,
    auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
    },
});

const getRoleDisplay = (role) => {
    switch (role) {
        case "owner":
            return { label: "Restaurant Owner", icon: "🏪", color: "#F59E0B" };
        case "deliveryBoy":
            return { label: "Delivery Partner", icon: "🛵", color: "#10B981" };
        case "admin":
            return { label: "Platform Admin", icon: "👑", color: "#8B5CF6" };
        case "user":
        default:
            return { label: "Customer", icon: "🛍️", color: "#E23744" };
    }
};

export const sendAuthOtpEmail = async ({ email, otp, fullName = "User", type = "signin", role = "user" }) => {
    try {
        const isSignup = type === "signup";
        const roleInfo = getRoleDisplay(role);
        const subject = isSignup
            ? "🔐 Verify your email to complete registration — Vingo"
            : "🔐 Your Vingo Sign-in Verification Code — Vingo";

        const info = await transporter.sendMail({
            from: `"Vingo Security" <${process.env.SMTP_USER}>`,
            to: email,
            subject,
            html: `
                <!DOCTYPE html>
                <html>
                    <head>
                        <meta charset="utf-8">
                        <meta name="viewport" content="width=device-width, initial-scale=1.0">
                        <title>${subject}</title>
                    </head>
                    <body style="margin: 0; padding: 0; background-color: #09090b; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
                    <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #09090b; padding: 40px 20px;">
                        <tr>
                            <td align="center">
                                <table width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width: 480px; background-color: #18181b; border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 20px; padding: 36px 28px; box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.7);">
                                    <tr>
                                        <td align="center" style="padding-bottom: 20px;">
                                            <h1 style="margin: 0; font-size: 32px; font-weight: 900; color: #ff4d2d; letter-spacing: -0.5px;">Vingo</h1>
                                            <div style="margin-top: 8px;">
                                                <span style="display: inline-block; padding: 4px 12px; border-radius: 999px; background-color: ${roleInfo.color}15; border: 1px solid ${roleInfo.color}40; color: ${roleInfo.color}; font-size: 12px; font-weight: 700;">
                                                    ${roleInfo.icon} ${roleInfo.label} Portal
                                                </span>
                                            </div>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td align="center" style="padding-bottom: 16px;">
                                            <h2 style="margin: 0; font-size: 20px; font-weight: 700; color: #ffffff;">
                                                ${isSignup ? "Verify Your Email Address" : "Sign-in Verification Code"}
                                            </h2>
                                            <p style="margin: 8px 0 0 0; font-size: 14px; color: #a1a1aa; line-height: 1.5;">
                                                Hello <strong style="color: #ffffff;">${fullName}</strong>, please use the following 6-digit verification code to ${isSignup ? "complete your account registration" : "securely sign into your account"}.
                                            </p>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td align="center" style="padding: 20px 0;">
                                            <div style="background: rgba(255, 77, 45, 0.07); border: 2px dashed rgba(255, 77, 45, 0.4); display: inline-block; padding: 14px 36px; border-radius: 14px;">
                                                <span style="font-family: 'Courier New', Courier, monospace; font-size: 36px; font-weight: 800; color: #ff4d2d; letter-spacing: 8px; padding-left: 8px;">
                                                    ${otp}
                                                </span>
                                            </div>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td align="center" style="padding-bottom: 24px; border-bottom: 1px solid rgba(255, 255, 255, 0.08);">
                                            <span style="font-size: 12px; color: #f87171; font-weight: 600; background-color: rgba(239, 68, 68, 0.08); padding: 5px 14px; border-radius: 8px;">
                                                ⏱️ Code expires in 5 minutes
                                            </span>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td style="padding-top: 24px;">
                                            <p style="margin: 0; font-size: 12px; color: #71717a; line-height: 1.6; text-align: center;">
                                                🔒 For your protection, never share this code with anyone. Vingo employees will never call, text, or email requesting your OTP or password.
                                            </p>
                                        </td>
                                    </tr>
                                </table>
                                <table width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width: 480px; margin-top: 16px;">
                                    <tr>
                                        <td align="center">
                                            <p style="margin: 0; font-size: 11px; color: #52525b; line-height: 1.5;">
                                                © ${new Date().getFullYear()} Vingo Food Delivery Platform. All rights reserved. Automated security notification.
                                            </p>
                                        </td>
                                    </tr>
                                </table>
                            </td>
                        </tr>
                    </table>
                    </body>
                </html>
            `,
        });

        return true;
    } catch (error) {
        console.error("sendAuthOtpEmail Error:", error.message);
        return false;
    }
};

export const sendCongratulationsEmail = async ({ email, fullName = "User", role = "user", type = "signup", method = "otp" }) => {
    try {
        const isSignup = type === "signup";
        const isGoogle = method === "google";
        const roleInfo = getRoleDisplay(role);

        let greetingTitle = "";
        if (role === "owner") {
            greetingTitle = "Welcome back, Vingo Restaurant Owner!";
        } else if (role === "deliveryBoy") {
            greetingTitle = "Welcome back, Vingo Delivery Partner!";
        } else if (role === "admin") {
            greetingTitle = "Welcome back, Vingo Platform Admin!";
        } else {
            greetingTitle = "Welcome back, Vingo Expensive Customer!";
        }

        let subject = "";
        if (isGoogle) {
            subject = isSignup
                ? "🎉 Welcome to Vingo! Successful Google Registration"
                : `🎉 ${greetingTitle} — Google Login Successful`;
        } else {
            subject = isSignup
                ? "🎉 Welcome to Vingo! Congratulations on joining us"
                : `🎉 ${greetingTitle} — Login Successful`;
        }

        const nowFormatted = new Date().toLocaleString("en-IN", {
            timeZone: "Asia/Kolkata",
            dateStyle: "medium",
            timeStyle: "short",
        });

        let roleMessage = "";
        if (role === "owner") {
            roleMessage = "Your Restaurant Owner dashboard is ready! You can now add menu items, set pricing, open your store, and accept incoming orders.";
        } else if (role === "deliveryBoy") {
            roleMessage = "Your Delivery Partner account is ready! Turn your online status ON to begin receiving live nearby delivery assignments and earn money.";
        } else if (role === "admin") {
            roleMessage = "Platform Administrator access is activated. You now have full visibility into live orders, revenue metrics, and ecosystem telemetry.";
        } else {
            roleMessage = "Your Customer account is active! You can now explore top-rated restaurants, track deliveries live, and enjoy delicious meals delivered fast.";
        }

        const methodBadge = isGoogle
            ? '<span style="color: #4285F4; font-weight: 700;">🌐 Google OAuth 2.0</span>'
            : '<span style="color: #10B981; font-weight: 700;">✅ OTP Verified</span>';

        const loginDescription = isGoogle
            ? (isSignup
                ? `Welcome to Vingo! You have successfully registered using your Google account (${email}).`
                : `Welcome back! You have successfully signed in using your Google account (${email}).`)
            : (isSignup
                ? "Welcome to the Vingo platform! We are thrilled to have you with us."
                : "You have successfully signed in to your Vingo account.");

        const info = await transporter.sendMail({
            from: `"Vingo Team" <${process.env.SMTP_USER}>`,
            to: email,
            subject,
            html: `
                <!DOCTYPE html>
                <html>
                    <head>
                        <meta charset="utf-8">
                        <meta name="viewport" content="width=device-width, initial-scale=1.0">
                        <title>${subject}</title>
                    </head>
                    <body style="margin: 0; padding: 0; background-color: #09090b; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
                    <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #09090b; padding: 40px 20px;">
                        <tr>
                            <td align="center">
                                <table width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width: 500px; background-color: #18181b; border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 20px; padding: 36px 28px; box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.7);">
                                    <tr>
                                        <td align="center" style="padding-bottom: 20px;">
                                            <div style="font-size: 40px; margin-bottom: 8px;">${isGoogle ? "✨" : "🎉"}</div>
                                            <h1 style="margin: 0; font-size: 26px; font-weight: 900; color: #ffffff; letter-spacing: -0.5px;">
                                                ${greetingTitle}
                                            </h1>
                                            <p style="margin: 8px 0 0 0; font-size: 16px; color: #ff4d2d; font-weight: 700;">
                                                Hello, ${fullName}!
                                            </p>
                                            <div style="margin-top: 10px;">
                                                <span style="display: inline-block; padding: 5px 14px; border-radius: 999px; background-color: ${roleInfo.color}15; border: 1px solid ${roleInfo.color}40; color: ${roleInfo.color}; font-size: 13px; font-weight: 700;">
                                                    ${roleInfo.icon} ${roleInfo.label} Account Active
                                                </span>
                                            </div>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td style="padding-bottom: 24px; text-align: center;">
                                            <p style="margin: 0; font-size: 15px; color: #e4e4e7; line-height: 1.6;">
                                                ${loginDescription}
                                            </p>
                                            <p style="margin: 12px 0 0 0; font-size: 13px; color: #a1a1aa; line-height: 1.6;">
                                                ${roleMessage}
                                            </p>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 18px 20px; background-color: rgba(255, 255, 255, 0.03); border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 14px; margin-bottom: 24px;">
                                            <table width="100%" border="0" cellspacing="0" cellpadding="6">
                                                <tr>
                                                    <td style="font-size: 12px; color: #71717a; font-weight: 600;">Account Email:</td>
                                                    <td align="right" style="font-size: 12px; color: #ffffff; font-weight: 700;">${email}</td>
                                                </tr>
                                                <tr>
                                                    <td style="font-size: 12px; color: #71717a; font-weight: 600;">Account Role:</td>
                                                    <td align="right" style="font-size: 12px; color: ${roleInfo.color}; font-weight: 700;">${roleInfo.icon} ${roleInfo.label}</td>
                                                </tr>
                                                <tr>
                                                    <td style="font-size: 12px; color: #71717a; font-weight: 600;">Authentication:</td>
                                                    <td align="right" style="font-size: 12px;">${methodBadge}</td>
                                                </tr>
                                                <tr>
                                                    <td style="font-size: 12px; color: #71717a; font-weight: 600;">Timestamp:</td>
                                                    <td align="right" style="font-size: 12px; color: #d4d4d8; font-weight: 600;">${nowFormatted}</td>
                                                </tr>
                                            </table>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td style="padding-top: 24px; border-top: 1px solid rgba(255, 255, 255, 0.08); text-align: center;">
                                            <p style="margin: 0; font-size: 12px; color: #71717a; line-height: 1.6;">
                                                If you did not initiate this activity, please contact support or secure your account immediately.
                                            </p>
                                        </td>
                                    </tr>
                                </table>
                                <table width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width: 500px; margin-top: 16px;">
                                    <tr>
                                        <td align="center">
                                            <p style="margin: 0; font-size: 11px; color: #52525b; line-height: 1.5;">
                                                © ${new Date().getFullYear()} Vingo Food Delivery Platform. All rights reserved.
                                            </p>
                                        </td>
                                    </tr>
                                </table>
                            </td>
                        </tr>
                    </table>
                    </body>
                </html>
            `,
        });

        return true;
    } catch (error) {
        console.error("sendCongratulationsEmail Error:", error.message);
        return false;
    }
};

export const sendOtpEmail = async (email, otp) => {
    try {
        const info = await transporter.sendMail({
            from: `"Vingo Support" <${process.env.SMTP_USER}>`,
            to: email,
            subject: "🔒 Reset your password — Vingo",
            html: `
                <html>
                    <head>
                        <meta charset="utf-8">
                        <meta name="viewport" content="width=device-width, initial-scale=1.0">
                        <title>Your OTP Code</title>
                    </head>
                    <body style="margin: 0; padding: 0; background-color: #09090b; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
                    <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #09090b; padding: 40px 20px;">
                        <tr>
                            <td align="center">
                                <table width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width: 460px; background-color: #18181b; border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 16px; padding: 32px; box-shadow: 0 20px 40px rgba(0, 0, 0, 0.5);">
                                    <tr>
                                        <td align="center" style="padding-bottom: 24px;">
                                            <h1 style="margin: 0; font-size: 28px; font-weight: 800; color: #ff4d2d; letter-spacing: -0.5px;">Vingo</h1>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td align="center" style="padding-bottom: 12px;">
                                            <h2 style="margin: 0; font-size: 20px; font-weight: 600; color: #ffffff;">Verification Code</h2>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td align="center" style="padding-bottom: 28px;">
                                            <p style="margin: 0; font-size: 14px; color: #a1a1aa; line-height: 1.5;">
                                                Please use the following single-use One-Time Password (OTP) to complete your password reset request.
                                            </p>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td align="center" style="padding-bottom: 24px;">
                                            <div style="background: rgba(255, 77, 45, 0.06); border: 1px solid rgba(255, 77, 45, 0.25); display: inline-block; padding: 14px 32px; border-radius: 12px;">
                                                <span style="font-family: 'Courier New', Courier, monospace; font-size: 32px; font-weight: 700; color: #ff4d2d; letter-spacing: 6px; padding-left: 6px;">
                                                    ${otp}
                                                </span>
                                            </div>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td align="center" style="padding-bottom: 24px; border-bottom: 1px solid rgba(255, 255, 255, 0.06);">
                                            <p style="margin: 0; font-size: 13px; color: #f87171; font-weight: 500; background-color: rgba(239, 68, 68, 0.06); display: inline-block; padding: 4px 12px; border-radius: 6px">
                                                ⏱️ Expires in 5 minutes
                                            </p>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td align="center" style="padding-top: 24px;">
                                            <p style="margin: 0; font-size: 12px; color: #71717a; line-height: 1.6;">
                                                If you did not request this modification, you can safely ignore this security notice.
                                            </p>
                                        </td>
                                    </tr>
                                </table>
                            </td>
                        </tr>
                    </table>
                    </body>
                </html>
            `
        });

        return true;
    } catch (error) {
        console.error("Email Error:", error.message);
        return false;
    }
};

export const sendDeliveryOtpMail = async (user, otp) => {
    try {
        const userEmail = typeof user === "string" ? user : user.email;

        const info = await transporter.sendMail({
            from: `"Vingo Orders" <${process.env.SMTP_USER}>`,
            to: userEmail,
            subject: "📦 Your Delivery Verification Code — Vingo",
            html: `
                <html>
                    <head>
                        <meta charset="utf-8">
                        <meta name="viewport" content="width=device-width, initial-scale=1.0">
                        <title>Your Delivery Verification Code</title>
                    </head>
                    <body style="margin: 0; padding: 0; background-color: #09090b; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
                    <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #09090b; padding: 40px 20px;">
                        <tr>
                            <td align="center">
                                <table width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width: 460px; background-color: #18181b; border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 16px; padding: 32px; box-shadow: 0 20px 40px rgba(0, 0, 0, 0.5);">
                                    <tr>
                                        <td align="center" style="padding-bottom: 24px;">
                                            <h1 style="margin: 0; font-size: 28px; font-weight: 800; color: #ff4d2d; letter-spacing: -0.5px;">Vingo</h1>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td align="center" style="padding-bottom: 12px;">
                                            <h2 style="margin: 0; font-size: 20px; font-weight: 600; color: #ffffff;">Delivery Verification</h2>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td align="center" style="padding-bottom: 28px;">
                                            <p style="margin: 0; font-size: 14px; color: #a1a1aa; line-height: 1.5;">
                                                Please share the following One-Time Password (OTP) with your delivery partner to safely receive your order.
                                            </p>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td align="center" style="padding-bottom: 24px;">
                                            <div style="background: rgba(255, 77, 45, 0.06); border: 1px solid rgba(255, 77, 45, 0.25); display: inline-block; padding: 14px 32px; border-radius: 12px;">
                                                <span style="font-family: 'Courier New', Courier, monospace; font-size: 32px; font-weight: 700; color: #ff4d2d; letter-spacing: 6px; padding-left: 6px;">
                                                    ${otp}
                                                </span>
                                            </div>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td align="center" style="padding-bottom: 24px; border-bottom: 1px solid rgba(255, 255, 255, 0.06);">
                                            <p style="margin: 0; font-size: 13px; color: #4ade80; font-weight: 500; background-color: rgba(74, 222, 128, 0.06); display: inline-block; padding: 4px 12px; border-radius: 6px">
                                                🛵 Arriving Soon
                                            </p>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td align="center" style="padding-top: 24px;">
                                            <p style="margin: 0; font-size: 12px; color: #71717a; line-height: 1.6;">
                                                Only share this code in-person when your delivery partner physically arrives with your food.
                                            </p>
                                        </td>
                                    </tr>
                                </table>
                            </td>
                        </tr>
                    </table>
                    </body>
                </html>
            `
        });

        return true;
    } catch (error) {
        console.error("Delivery Email Error:", error.message);
        return false;
    }
};

export const sendDeliveryVerificationEmail = async ({
    email,
    fullName = "Partner",
    action = "verify",
    note = "",
}) => {
    try {
        if (!email) return false;
        const isVerified = action === "verify";
        const isRejected = action === "reject";
        const statusTitle = isVerified
            ? "Delivery Partner Account Verified!"
            : isRejected
                ? "Action Required: KYC Verification Rejected"
                : "Delivery Partner Account Paused for Review";
        const accentColor = isVerified ? "#10B981" : isRejected ? "#E23744" : "#F59E0B";
        const bodyText = isVerified
            ? "Congratulations! Vingo Admin has verified your KYC, vehicle, and bank payout documents. You are now LIVE and can turn on your duty status to receive and deliver orders."
            : isRejected
                ? "Your delivery partner application requires updates before activation. Please open the Vingo Delivery Partner portal, review the admin feedback below, and resubmit your details."
                : "Your delivery partner account has been temporarily placed under review by Vingo Admin.";

        await transporter.sendMail({
            from: `"Vingo Fleet Operations" <${process.env.SMTP_USER}>`,
            to: email,
            subject: isVerified
                ? "✅ You are Verified! Start Delivering on Vingo"
                : isRejected
                    ? "⚠️ Action Required on Your Vingo Rider KYC"
                    : "⏸️ Vingo Rider Account Placed Under Review",
            html: `
                <!DOCTYPE html>
                <html>
                    <body style="margin:0;padding:0;background-color:#09090b;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
                        <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color:#09090b;padding:40px 20px;">
                            <tr>
                                <td align="center">
                                    <table width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width:480px;background-color:#18181b;border:1px solid rgba(255,255,255,0.08);border-radius:20px;padding:34px 28px;">
                                        <tr>
                                            <td align="center" style="padding-bottom:18px;">
                                                <h1 style="margin:0;font-size:30px;font-weight:900;color:#E23744;">Vingo</h1>
                                                <span style="display:inline-block;margin-top:8px;padding:4px 12px;border-radius:999px;background-color:${accentColor}20;border:1px solid ${accentColor}50;color:${accentColor};font-size:11px;font-weight:800;text-transform:uppercase;">
                                                    🛵 Delivery Fleet Verification
                                                </span>
                                            </td>
                                        </tr>
                                        <tr>
                                            <td align="center" style="padding-bottom:16px;">
                                                <h2 style="margin:0;font-size:20px;font-weight:800;color:#ffffff;">${statusTitle}</h2>
                                                <p style="margin:10px 0 0 0;font-size:14px;color:#d4d4d8;line-height:1.6;">
                                                    Hello <strong style="color:#ffffff;">${fullName}</strong>, ${bodyText}
                                                </p>
                                            </td>
                                        </tr>
                                        ${note ? `
                                        <tr>
                                            <td style="padding:14px 16px;background-color:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.1);border-radius:12px;">
                                                <p style="margin:0;font-size:12px;color:#a1a1aa;font-weight:700;text-transform:uppercase;">Admin Note</p>
                                                <p style="margin:6px 0 0 0;font-size:13px;color:#ffffff;line-height:1.5;">${note}</p>
                                            </td>
                                        </tr>` : ""}
                                    </table>
                                </td>
                            </tr>
                        </table>
                    </body>
                </html>
            `,
        });
        return true;
    } catch (error) {
        console.error("sendDeliveryVerificationEmail Error:", error.message);
        return false;
    }
};
