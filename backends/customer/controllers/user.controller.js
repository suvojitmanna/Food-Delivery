import User from "../models/user.model.js";
import DeliverAssignment from "../models/deliveryAssignment.model.js";

export const getCurrentUser = async (req, res) => {
    try {
        const userId = req.user._id;

        if (!userId) {
            return res.status(404).json({
                success: false,
                message: "UserId not found",
            });
        }

        const user = await User.findById(userId).select("-password");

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
        }

        return res.status(200).json({
            success: true,
            user,
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: `get current user error ${error.message}`,
        });
    }
};

export const updateRole = async (req, res) => {
    try {
        const { role, mobile } = req.body;

        const user = await User.findById(req.userId);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found",
            });
        }
        user.role = role;
        if (mobile) {
            const exists = await User.findOne({
                mobile,
                _id: { $ne: user._id },
            });

            if (exists) {
                return res.status(400).json({
                    success: false,
                    message: "Mobile number already exists",
                });
            }

            user.mobile = mobile;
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
            user,
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

export const updateUserLocation = async (req, res) => {
    try {
        const { lat, lon } = req.body;

        if (lat == null || lon == null) {
            return res.status(400).json({
                success: false,
                message: "Latitude and longitude are required.",
            });
        } if (
            lat < -90 || lat > 90 ||
            lon < -180 || lon > 180
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid latitude or longitude.",
            });
        }

        const user = await User.findByIdAndUpdate(
            req.user._id,
            {
                location: {
                    type: "Point",
                    coordinates: [Number(lon), Number(lat)],
                },
            },
            {
                returnDocument: "after",
                runValidators: true,
            }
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
            } catch (broadcastErr) {
                console.error("Live location broadcast error:", broadcastErr);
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
            message: error.message,
        });
    }
};