import User from "./models/user.model.js";
import Shop from "./models/shop.model.js";
import DeliverAssignment from "./models/deliveryAssignment.model.js";
import "./models/order.model.js";

export const socketHandler = (io) => {
  io.on("connection", (socket) => {
    socket.on("identity", async ({ userId }) => {
      try {
        if (!userId) return;

        socket.join(userId.toString());
        socket.join(`user_${userId.toString()}`);

        const user = await User.findByIdAndUpdate(
          userId,
          {
            socketId: socket.id,
            isOnline: true,
          },
          { returnDocument: "after" }
        );

        if (!user) return;

        if (user.role === "owner") {
          const ownerShops = await Shop.find({ owner: user._id }).select("_id");
          ownerShops.forEach((s) => {
            socket.join(`shop_${s._id.toString()}`);
          });
        }

        socket.emit("identity-confirmed", { userId, socketId: socket.id, role: user.role });
      } catch (error) {
        console.error("[Socket] Identity Error:", error);
      }
    });

    socket.on("join-order", ({ orderId }) => {
      if (orderId) {
        socket.join(`order_${orderId}`);
      }
    });

    socket.on("leave-order", ({ orderId }) => {
      if (orderId) {
        socket.leave(`order_${orderId}`);
      }
    });

    socket.on("update-shop-status", ({ shopId, isOpen, rushMode, isCodEnabled, name }) => {
      io.emit("shop-status-updated", {
        shopId,
        isOpen,
        rushMode,
        isCodEnabled,
        name,
      });
    });

    socket.on("update-location", async ({ lat, lon }) => {
      try {
        if (lat == null || lon == null) return;

        const user = await User.findOneAndUpdate(
          { socketId: socket.id },
          {
            location: {
              type: "Point",
              coordinates: [Number(lon), Number(lat)],
            },
          },
          { returnDocument: "after" }
        );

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
                lat: Number(lat),
                lon: Number(lon),
              },
              timestamp: new Date(),
            };

            if (customerSocketId) {
              io.to(customerSocketId).emit("delivery-boy-location", locationPayload);
            }
            if (customerUserId) {
              io.to(customerUserId).emit("delivery-boy-location", locationPayload);
            }
            io.to(`order_${activeAssignment.order._id}`).emit("delivery-boy-location", locationPayload);
          }
        }
      } catch (err) {
        console.error("[Socket] update-location error:", err);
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
          { returnDocument: "after" }
        );
      } catch (error) {
        console.error("[Socket] Disconnect Error:", error);
      }
    });
  });
};
