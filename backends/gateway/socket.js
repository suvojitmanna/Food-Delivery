import jwt from "jsonwebtoken";
import User from "./models/user.model.js";
import Shop from "./models/shop.model.js";
import Order from "./models/order.model.js";
import DeliverAssignment from "./models/deliveryAssignment.model.js";
import { sanitizeUserGold } from "../../shared/utils/goldMembership.js";
import { isValidObjectId } from "../../shared/utils/cryptoUtils.js";

const PORTAL_COOKIE_NAMES = [
  "customer_token",
  "owner_token",
  "delivery_token",
  "admin_token",
];

const parseCookieHeader = (cookieHeader = "") => {
  const result = {};
  if (!cookieHeader || typeof cookieHeader !== "string") return result;

  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(rawVal);
    } catch {
      result[key] = rawVal;
    }
  }
  return result;
};

const extractVerifiedUserIds = (socket) => {
  const verifiedIds = new Set();
  const secret = process.env.JWT_SECRET_KEY?.trim();
  if (!secret) return verifiedIds;

  const candidateTokens = [];
  if (typeof socket.handshake?.auth?.token === "string") {
    candidateTokens.push(socket.handshake.auth.token);
  }
  const authHeader = socket.handshake?.headers?.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    candidateTokens.push(authHeader.slice(7).trim());
  }

  const cookies = parseCookieHeader(socket.handshake?.headers?.cookie || "");
  for (const name of PORTAL_COOKIE_NAMES) {
    if (cookies[name]) {
      candidateTokens.push(cookies[name]);
    }
  }

  for (const token of candidateTokens) {
    if (!token) continue;
    try {
      const decoded = jwt.verify(token, secret);
      if (decoded?.id) {
        verifiedIds.add(String(decoded.id));
      }
    } catch {
      continue;
    }
  }

  return verifiedIds;
};

export const socketHandler = (io) => {
  io.use((socket, next) => {
    const verifiedIds = extractVerifiedUserIds(socket);
    socket.data.verifiedUserIds = verifiedIds;
    if (verifiedIds.size === 1) {
      socket.data.authenticatedUserId = Array.from(verifiedIds)[0];
    }
    next();
  });

  io.on("connection", (socket) => {
    socket.on("identity", async ({ userId } = {}) => {
      try {
        if (!isValidObjectId(userId)) {
          socket.emit("identity-error", { message: "Invalid user identity." });
          return;
        }

        const uid = String(userId).trim();
        const verifiedIds = socket.data.verifiedUserIds || new Set();
        if (!verifiedIds.has(uid)) {
          socket.emit("identity-error", {
            message: "Unauthorized socket identity handshake.",
          });
          return;
        }

        const user = await User.findByIdAndUpdate(
          uid,
          {
            socketId: socket.id,
            isOnline: true,
          },
          { returnDocument: "after" },
        ).select("role goldMembership");

        if (!user) return;

        socket.data.authenticatedUserId = uid;
        socket.data.role = user.role;

        socket.join(uid);
        socket.join(`user_${uid}`);

        if (user.role === "admin") {
          socket.join("admin");
        } else {
          socket.leave("admin");
        }

        if (user.role === "owner") {
          const ownerShops = await Shop.find({ owner: user._id }).select("_id");
          ownerShops.forEach((s) => {
            socket.join(`shop_${s._id.toString()}`);
          });
        }

        const now = new Date();
        if (
          user.goldMembership?.isActive &&
          user.goldMembership?.expiresAt &&
          new Date(user.goldMembership.expiresAt) <= now
        ) {
          user.goldMembership.isActive = false;
          user.goldMembership.status = "expired";
          await user.save();

          const membership = sanitizeUserGold(user, now);
          const goldPayload = {
            userId: uid,
            goldMembership: user.goldMembership,
            membership,
            action: "expired",
            reason: "expired",
          };
          io.to(uid).emit("gold-membership-updated", goldPayload);
          io.to(`user_${uid}`).emit("gold-membership-updated", goldPayload);
          io.to("admin").emit("gold-admin-updated", {
            userId: uid,
            action: "expired",
            membership,
          });
        }

        socket.emit("identity-confirmed", {
          userId: uid,
          socketId: socket.id,
          role: user.role,
        });
      } catch (error) {
        console.error("[Socket] Identity Error:", error.message);
      }
    });

    socket.on("join-order", async ({ orderId } = {}) => {
      try {
        if (!isValidObjectId(orderId)) return;

        const authUid = socket.data.authenticatedUserId;
        const verifiedIds = socket.data.verifiedUserIds || new Set();
        if (!authUid && verifiedIds.size === 0) return;

        const order = await Order.findById(orderId)
          .select("user shopOrders.owner shopOrders.assignDeliveryBoy")
          .lean();
        if (!order) return;

        const participantIds = new Set(
          [order.user?.toString()].filter(Boolean),
        );
        for (const so of order.shopOrders || []) {
          if (so.owner) participantIds.add(so.owner.toString());
          if (so.assignDeliveryBoy) {
            participantIds.add(so.assignDeliveryBoy.toString());
          }
        }

        const isAdmin = socket.data.role === "admin";
        const isParticipant =
          (authUid && participantIds.has(authUid)) ||
          Array.from(verifiedIds).some((id) => participantIds.has(id));

        if (!isAdmin && !isParticipant) {
          return;
        }

        socket.join(`order_${order._id.toString()}`);
      } catch (err) {
        console.error("[Socket] join-order error:", err.message);
      }
    });

    socket.on("leave-order", ({ orderId } = {}) => {
      if (isValidObjectId(orderId)) {
        socket.leave(`order_${String(orderId).trim()}`);
      }
    });

    socket.on("update-shop-status", async (payload = {}) => {
      try {
        const authUid = socket.data.authenticatedUserId;
        if (!authUid) return;

        const {
          shopId,
          isOpen,
          rushMode,
          isCodEnabled,
          isGoldPartner,
          goldExtraDiscountPercent,
          goldExtraDiscountMaxCap,
          goldMinOrderValue,
          goldDineOutDiscountPercent,
          name,
        } = payload || {};
        if (!isValidObjectId(shopId)) return;

        if (socket.data.role !== "admin") {
          const ownedShop = await Shop.findOne({
            _id: shopId,
            owner: authUid,
          }).select("_id");
          if (!ownedShop) return;
        }

        const updatePayload = {
          shopId,
          ...(name !== undefined ? { name } : {}),
          ...(typeof isOpen === "boolean" ? { isOpen } : {}),
          ...(typeof rushMode === "boolean" ? { rushMode } : {}),
          ...(typeof isCodEnabled === "boolean" ? { isCodEnabled } : {}),
          ...(typeof isGoldPartner === "boolean" ? { isGoldPartner } : {}),
          ...(goldExtraDiscountPercent !== undefined
            ? { goldExtraDiscountPercent }
            : {}),
          ...(goldExtraDiscountMaxCap !== undefined
            ? { goldExtraDiscountMaxCap }
            : {}),
          ...(goldMinOrderValue !== undefined ? { goldMinOrderValue } : {}),
          ...(goldDineOutDiscountPercent !== undefined
            ? { goldDineOutDiscountPercent }
            : {}),
        };

        io.emit("shop-status-updated", updatePayload);
      } catch (err) {
        console.error("[Socket] update-shop-status error:", err.message);
      }
    });

    socket.on("update-location", async ({ lat, lon } = {}) => {
      try {
        const authUid = socket.data.authenticatedUserId;
        if (!authUid) return;

        const nLat = Number(lat);
        const nLon = Number(lon);
        if (
          !Number.isFinite(nLat) ||
          !Number.isFinite(nLon) ||
          nLat < -90 ||
          nLat > 90 ||
          nLon < -180 ||
          nLon > 180
        ) {
          return;
        }

        const user = await User.findByIdAndUpdate(
          authUid,
          {
            location: {
              type: "Point",
              coordinates: [nLon, nLat],
            },
          },
          { returnDocument: "after" },
        ).select("role");

        if (user && user.role === "deliveryBoy") {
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
        }
      } catch (err) {
        console.error("[Socket] update-location error:", err.message);
      }
    });

    socket.on("disconnect", async () => {
      try {
        await User.findOneAndUpdate(
          { socketId: socket.id },
          {
            socketId: null,
            isOnline: false,
          },
          { returnDocument: "after" },
        );
      } catch (error) {
        console.error("[Socket] Disconnect Error:", error.message);
      }
    });
  });
};
