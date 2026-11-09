import User from "./models/user.model.js";
import DeliverAssignment from "./models/deliveryAssignment.model.js";

export const socketHandler = (io) => {
  io.on("connection", (socket) => {
    console.log(`[Socket] Connected: ${socket.id}`);

    // Register user identity
    socket.on("identity", async ({ userId }) => {
      try {
        if (!userId) return;

        // Join individual user room so events can be delivered across multiple tabs/devices
        socket.join(userId.toString());

        const user = await User.findByIdAndUpdate(
          userId,
          {
            socketId: socket.id,
            isOnline: true,
          },
          { new: true }
        );

        if (!user) {
          console.log(`[Socket] User not found for identity: ${userId}`);
          return;
        }

        console.log(`[Socket] Identity confirmed for ${user.fullName} (${user.role}) -> ${socket.id}`);
        socket.emit("identity-confirmed", { userId, socketId: socket.id, role: user.role });
      } catch (error) {
        console.error("[Socket] Identity Error:", error);
      }
    });

    // Real-time Order Tracking Rooms
    socket.on("join-order", ({ orderId }) => {
      if (orderId) {
        socket.join(`order_${orderId}`);
        console.log(`[Socket] ${socket.id} joined room: order_${orderId}`);
      }
    });

    socket.on("leave-order", ({ orderId }) => {
      if (orderId) {
        socket.leave(`order_${orderId}`);
        console.log(`[Socket] ${socket.id} left room: order_${orderId}`);
      }
    });

    // Real-time Delivery Boy Live Location Streaming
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
          { new: true }
        );

        if (user && user.role === "deliveryBoy") {
          // Find any active order assignment assigned to this delivery boy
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

            // Broadcast to customer socket, customer room, and order room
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
        console.log(`[Socket] Disconnected: ${socket.id}`);
        await User.findOneAndUpdate(
          { socketId: socket.id },
          {
            socketId: null,
            isOnline: false,
          },
          { new: true }
        );
      } catch (error) {
        console.error("[Socket] Disconnect Error:", error);
      }
    });
  });
};