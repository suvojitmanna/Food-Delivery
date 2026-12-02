import User from "../models/user.model.js";
import DeliverAssignment from "../models/deliveryAssignment.model.js";
import { sanitizeUserGold } from "../utils/goldMembership.js";
import { sanitizeUser } from "../utils/sanitize.js";
import { isProduction } from "../config/env.js";

export const createUserController = ({ serviceRole = "user" } = {}) => {
  const includeKyc =
    serviceRole === "deliveryBoy" ||
    serviceRole === "owner" ||
    serviceRole === "admin";

  const getCurrentUser = async (req, res) => {
    try {
      const userId = req.user?._id || req.userId;
      if (!userId) {
        return res.status(404).json({
          success: false,
          message: "UserId not found",
        });
      }

      const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      if (
        user.goldMembership?.isActive &&
        user.goldMembership?.expiresAt &&
        new Date(user.goldMembership.expiresAt) <= new Date()
      ) {
        user.goldMembership.isActive = false;
        user.goldMembership.status = "expired";
        await user.save();

        const io = req.app.get("io");
        if (io) {
          const uid = user._id.toString();
          const membership = sanitizeUserGold(user);
          const payload = {
            userId: uid,
            goldMembership: user.goldMembership,
            membership,
            action: "expired",
            reason: "expired",
          };
          io.to(uid).emit("gold-membership-updated", payload);
          io.to(`user_${uid}`).emit("gold-membership-updated", payload);
          io.to("admin").emit("gold-admin-updated", {
            userId: uid,
            action: "expired",
            membership,
          });
        }
      }

      return res.status(200).json({
        success: true,
        user: sanitizeUser(user, { includeKyc }),
      });
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: isProduction()
          ? "Failed to load current user"
          : `get current user error ${error.message}`,
      });
    }
  };

  const updateRole = async (req, res) => {
    try {
      const { role, mobile } = req.body || {};

      const user = await User.findById(req.userId);
      if (!user) {
        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      if (role && role !== user.role) {
        return res.status(403).json({
          success: false,
          message: "Role elevation is not permitted.",
        });
      }

      if (mobile) {
        const cleanMobile = String(mobile).trim();
        if (!/^\d{10}$/.test(cleanMobile)) {
          return res.status(400).json({
            success: false,
            message: "Please enter a valid 10-digit mobile number.",
          });
        }

        const exists = await User.findOne({
          mobile: cleanMobile,
          _id: { $ne: user._id },
        }).select("_id");

        if (exists) {
          return res.status(400).json({
            success: false,
            message: "Mobile number already exists",
          });
        }

        user.mobile = cleanMobile;
      }

      if (user.authType === "google") {
        if (user.mobile) {
          user.isProfileComplete = true;
        }
      } else {
        user.isProfileComplete = true;
      }

      await user.save();

      return res.status(200).json({
        success: true,
        user: sanitizeUser(user, { includeKyc }),
      });
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: isProduction() ? "Failed to update profile" : error.message,
      });
    }
  };

  const updateUserLocation = async (req, res) => {
    try {
      const { lat, lon } = req.body || {};
      const nLat = Number(lat);
      const nLon = Number(lon);

      if (
        lat == null ||
        lon == null ||
        !Number.isFinite(nLat) ||
        !Number.isFinite(nLon) ||
        nLat < -90 ||
        nLat > 90 ||
        nLon < -180 ||
        nLon > 180
      ) {
        return res.status(400).json({
          success: false,
          message: "Valid latitude and longitude are required.",
        });
      }

      const user = await User.findByIdAndUpdate(
        req.user._id,
        {
          location: {
            type: "Point",
            coordinates: [nLon, nLat],
          },
        },
        {
          returnDocument: "after",
          runValidators: true,
        },
      );

      if (!user) {
        return res.status(404).json({
          success: false,
          message: "User not found.",
        });
      }

      const io = req.app.get("io");
      if (io && user.role === "deliveryBoy") {
        try {
          const activeAssignment = await DeliverAssignment.findOne({
            assignedTo: user._id,
            status: "assigned",
          }).populate({
            path: "order",
            populate: { path: "user", select: "socketId _id" },
          });

          if (activeAssignment?.order) {
            const customerSocketId = activeAssignment.order.user?.socketId;
            const customerUserId = activeAssignment.order.user?._id?.toString();
            const locationPayload = {
              orderId: activeAssignment.order._id.toString(),
              shopOrderId: activeAssignment.shopOrderId.toString(),
              deliveryBoyId: user._id.toString(),
              location: {
                lat: nLat,
                lon: nLon,
              },
              timestamp: new Date(),
            };

            if (customerSocketId) {
              io.to(customerSocketId).emit(
                "delivery-boy-location",
                locationPayload,
              );
            }
            if (customerUserId) {
              io.to(customerUserId).emit(
                "delivery-boy-location",
                locationPayload,
              );
            }
            io.to(`order_${activeAssignment.order._id}`).emit(
              "delivery-boy-location",
              locationPayload,
            );
          }
        } catch (broadcastErr) {
          console.error("Live location broadcast error:", broadcastErr.message);
        }
      }

      return res.status(200).json({
        success: true,
        message: "Location updated successfully.",
        location: user.location,
      });
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: isProduction() ? "Failed to update location" : error.message,
      });
    }
  };

  return {
    getCurrentUser,
    updateRole,
    updateUserLocation,
  };
};
