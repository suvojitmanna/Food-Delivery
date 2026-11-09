import User from "../models/user.model.js";
import Shop from "../models/shop.model.js";
import Item from "../models/item.model.js";
import Order from "../models/order.model.js";
import DeliverAssignment from "../models/deliveryAssignment.model.js";

// 1. Get Platform-wide Overview / Analytics
export const getAdminOverview = async (req, res) => {
  try {
    const [
      totalUsers,
      totalOwners,
      totalDeliveryBoys,
      onlineDeliveryBoys,
      totalShops,
      openShops,
      totalMenuItems,
      totalOrders,
      activeOrders,
      deliveredOrders,
      cancelledOrders,
      revenueResult,
    ] = await Promise.all([
      User.countDocuments({ role: "user" }),
      User.countDocuments({ role: "owner" }),
      User.countDocuments({ role: "deliveryBoy" }),
      User.countDocuments({ role: "deliveryBoy", isOnline: true }),
      Shop.countDocuments(),
      Shop.countDocuments({ isOpen: true }),
      Item.countDocuments(),
      Order.countDocuments(),
      Order.countDocuments({
        orderStatus: {
          $in: ["pending", "accepted", "preparing", "processing", "out for delivery"],
        },
      }),
      Order.countDocuments({ orderStatus: "delivered" }),
      Order.countDocuments({ orderStatus: "cancelled" }),
      Order.aggregate([
        {
          $match: {
            $or: [{ paymentStatus: "paid" }, { orderStatus: "delivered" }],
          },
        },
        {
          $group: {
            _id: null,
            total: { $sum: "$totalAmount" },
          },
        },
      ]),
    ]);

    const totalRevenue = revenueResult[0]?.total || 0;
    const platformCommission = Math.round(totalRevenue * 0.15); // 15% platform commission

    // Fetch recent 10 orders
    const recentOrders = await Order.find()
      .populate("user", "fullName email mobile profilePic")
      .populate("shopOrders.shop", "name image city")
      .populate("shopOrders.assignDeliveryBoy", "fullName mobile vehicleNumber")
      .sort({ createdAt: -1 })
      .limit(10);

    // Fetch recent 5 shops
    const recentShops = await Shop.find()
      .populate("owner", "fullName email mobile")
      .sort({ createdAt: -1 })
      .limit(5);

    // Fetch recent 5 delivery boys
    const recentDeliveryBoys = await User.find({ role: "deliveryBoy" })
      .select("-password")
      .sort({ createdAt: -1 })
      .limit(5);

    return res.status(200).json({
      success: true,
      stats: {
        totalUsers,
        totalOwners,
        totalDeliveryBoys,
        onlineDeliveryBoys,
        totalShops,
        openShops,
        totalMenuItems,
        totalOrders,
        activeOrders,
        deliveredOrders,
        cancelledOrders,
        totalRevenue,
        platformCommission,
      },
      recentOrders,
      recentShops,
      recentDeliveryBoys,
    });
  } catch (error) {
    console.error("Admin Overview Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load admin overview: " + error.message,
    });
  }
};

// 2. Shops Management
export const getAllShops = async (req, res) => {
  try {
    const shops = await Shop.find()
      .populate("owner", "fullName email mobile profilePic")
      .populate("items", "name price isAvailable image")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: shops.length,
      shops,
    });
  } catch (error) {
    console.error("Admin Get Shops Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch shops: " + error.message,
    });
  }
};

export const updateShopStatus = async (req, res) => {
  try {
    const { shopId } = req.params;
    const { isOpen, name, city, address, deliveryFee, deliveryTime } = req.body;

    const shop = await Shop.findById(shopId);
    if (!shop) {
      return res.status(404).json({ success: false, message: "Shop not found" });
    }

    if (isOpen !== undefined) shop.isOpen = isOpen;
    if (name) shop.name = name;
    if (city) shop.city = city;
    if (address) shop.address = address;
    if (deliveryFee !== undefined) shop.deliveryFee = deliveryFee;
    if (deliveryTime !== undefined) shop.deliveryTime = deliveryTime;

    await shop.save();

    return res.status(200).json({
      success: true,
      message: "Shop updated successfully",
      shop,
    });
  } catch (error) {
    console.error("Admin Update Shop Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update shop: " + error.message,
    });
  }
};

export const deleteShop = async (req, res) => {
  try {
    const { shopId } = req.params;
    const shop = await Shop.findById(shopId);
    if (!shop) {
      return res.status(404).json({ success: false, message: "Shop not found" });
    }

    // Delete all items of this shop
    await Item.deleteMany({ shop: shopId });
    await Shop.findByIdAndDelete(shopId);

    return res.status(200).json({
      success: true,
      message: "Shop and all its menu items deleted successfully",
    });
  } catch (error) {
    console.error("Admin Delete Shop Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to delete shop: " + error.message,
    });
  }
};

// 3. Delivery Partners Management
export const getAllDeliveryBoys = async (req, res) => {
  try {
    const boys = await User.find({ role: "deliveryBoy" })
      .select("-password")
      .sort({ createdAt: -1 });

    // Attach active assignment or order stats
    const enrichedBoys = await Promise.all(
      boys.map(async (boy) => {
        const activeAssignment = await DeliverAssignment.findOne({
          assignedTo: boy._id,
          status: "assigned",
        }).populate("shop", "name address");

        const completedOrdersCount = await Order.countDocuments({
          "shopOrders.assignDeliveryBoy": boy._id,
          "shopOrders.status": "delivered",
        });

        return {
          ...boy.toObject(),
          activeAssignment,
          completedOrdersCount,
        };
      })
    );

    return res.status(200).json({
      success: true,
      count: enrichedBoys.length,
      deliveryBoys: enrichedBoys,
    });
  } catch (error) {
    console.error("Admin Get Delivery Boys Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch delivery partners: " + error.message,
    });
  }
};

export const updateDeliveryBoy = async (req, res) => {
  try {
    const { boyId } = req.params;
    const { fullName, mobile, vehicleNumber, isOnline } = req.body;

    const boy = await User.findOne({ _id: boyId, role: "deliveryBoy" });
    if (!boy) {
      return res.status(404).json({ success: false, message: "Delivery partner not found" });
    }

    if (fullName) boy.fullName = fullName;
    if (mobile) boy.mobile = mobile;
    if (vehicleNumber !== undefined) boy.vehicleNumber = vehicleNumber;
    if (isOnline !== undefined) boy.isOnline = isOnline;

    await boy.save();

    return res.status(200).json({
      success: true,
      message: "Delivery partner updated successfully",
      deliveryBoy: boy,
    });
  } catch (error) {
    console.error("Admin Update Delivery Boy Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update delivery partner: " + error.message,
    });
  }
};

export const deleteDeliveryBoy = async (req, res) => {
  try {
    const { boyId } = req.params;
    await User.findByIdAndDelete(boyId);

    return res.status(200).json({
      success: true,
      message: "Delivery partner removed successfully",
    });
  } catch (error) {
    console.error("Admin Delete Delivery Boy Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to delete delivery partner: " + error.message,
    });
  }
};

// 4. Users / Customers Management
export const getAllUsers = async (req, res) => {
  try {
    const users = await User.find()
      .select("-password")
      .sort({ createdAt: -1 });

    const enrichedUsers = await Promise.all(
      users.map(async (u) => {
        const orderCount = await Order.countDocuments({ user: u._id });
        return {
          ...u.toObject(),
          orderCount,
        };
      })
    );

    return res.status(200).json({
      success: true,
      count: enrichedUsers.length,
      users: enrichedUsers,
    });
  } catch (error) {
    console.error("Admin Get Users Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch users: " + error.message,
    });
  }
};

export const updateUserRole = async (req, res) => {
  try {
    const { userId } = req.params;
    const { role } = req.body;

    if (!["user", "owner", "deliveryBoy", "admin"].includes(role)) {
      return res.status(400).json({ success: false, message: "Invalid role specified" });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    user.role = role;
    await user.save();

    return res.status(200).json({
      success: true,
      message: `User role updated to ${role} successfully`,
      user: {
        _id: user._id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Admin Update Role Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update role: " + error.message,
    });
  }
};

export const deleteUser = async (req, res) => {
  try {
    const { userId } = req.params;
    await User.findByIdAndDelete(userId);

    return res.status(200).json({
      success: true,
      message: "User deleted successfully",
    });
  } catch (error) {
    console.error("Admin Delete User Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to delete user: " + error.message,
    });
  }
};

// 5. Orders Platform Control
export const getAllOrders = async (req, res) => {
  try {
    const { status, search } = req.query;

    let filter = {};
    if (status && status !== "all") {
      filter.$or = [
        { orderStatus: status },
        { "shopOrders.status": status },
      ];
    }

    const orders = await Order.find(filter)
      .populate("user", "fullName email mobile profilePic")
      .populate("shopOrders.shop", "name image city address location")
      .populate("shopOrders.owner", "fullName email mobile")
      .populate("shopOrders.assignDeliveryBoy", "fullName mobile vehicleNumber profilePic location")
      .sort({ createdAt: -1 });

    let filtered = orders;
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      filtered = orders.filter((o) => {
        const orderId = o._id.toString().toLowerCase();
        const customerName = o.user?.fullName?.toLowerCase() || "";
        const shopName = o.shopOrders?.[0]?.shop?.name?.toLowerCase() || "";
        return orderId.includes(q) || customerName.includes(q) || shopName.includes(q);
      });
    }

    return res.status(200).json({
      success: true,
      count: filtered.length,
      orders: filtered,
    });
  } catch (error) {
    console.error("Admin Get Orders Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch orders: " + error.message,
    });
  }
};

export const updateOrderStatusByAdmin = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { status, shopId } = req.body;

    const order = await Order.findById(orderId)
      .populate("user", "socketId _id")
      .populate("shopOrders.shop", "name")
      .populate("shopOrders.owner", "socketId _id")
      .populate("shopOrders.assignDeliveryBoy", "socketId _id");

    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    order.orderStatus = status;

    order.shopOrders.forEach((so) => {
      const curShopId = (so.shop?._id || so.shop)?.toString();
      if (!shopId || curShopId === shopId.toString()) {
        so.status = status;
        if (status === "delivered") {
          so.deliveredAt = new Date();
        }
      }
    });

    if (status === "delivered" && order.paymentMethod?.toLowerCase() === "cod") {
      order.paymentStatus = "paid";
    }

    await order.save();

    // Broadcast real-time socket events so all parties see update immediately
    const io = req.app.get("io");
    if (io) {
      const payload = {
        orderId: order._id.toString(),
        shopId: shopId || order.shopOrders?.[0]?.shop?._id?.toString(),
        status,
        orderStatus: status,
        userId: order.user?._id?.toString(),
      };

      if (order.user?._id) io.to(order.user._id.toString()).emit("update-status", payload);
      if (order.user?.socketId) io.to(order.user.socketId).emit("update-status", payload);
      io.to(`order_${order._id}`).emit("update-status", payload);

      order.shopOrders.forEach((so) => {
        if (so.owner?._id) io.to(so.owner._id.toString()).emit("update-status", payload);
        if (so.owner?.socketId) io.to(so.owner.socketId).emit("update-status", payload);
        if (so.assignDeliveryBoy?._id) io.to(so.assignDeliveryBoy._id.toString()).emit("update-status", payload);
        if (so.assignDeliveryBoy?.socketId) io.to(so.assignDeliveryBoy.socketId).emit("update-status", payload);
      });

      if (status === "cancelled") {
        io.to(`order_${order._id}`).emit("order-cancelled", payload);
      }
    }

    return res.status(200).json({
      success: true,
      message: `Order status updated to ${status} by Vingo Owner`,
      order,
    });
  } catch (error) {
    console.error("Admin Update Order Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update order: " + error.message,
    });
  }
};

// 6. Menu Items Platform Control
export const getAllItems = async (req, res) => {
  try {
    const items = await Item.find()
      .populate("shop", "name city address isOpen")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: items.length,
      items,
    });
  } catch (error) {
    console.error("Admin Get Items Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch menu items: " + error.message,
    });
  }
};

export const updateItemByAdmin = async (req, res) => {
  try {
    const { itemId } = req.params;
    const { name, price, originalPrice, category, type, isAvailable, description } = req.body;

    const item = await Item.findById(itemId);
    if (!item) {
      return res.status(404).json({ success: false, message: "Item not found" });
    }

    if (name) item.name = name;
    if (price !== undefined) item.price = price;
    if (originalPrice !== undefined) item.originalPrice = originalPrice;
    if (category) item.category = category;
    if (type) item.type = type;
    if (isAvailable !== undefined) item.isAvailable = isAvailable;
    if (description !== undefined) item.description = description;

    await item.save();

    return res.status(200).json({
      success: true,
      message: "Menu item updated successfully",
      item,
    });
  } catch (error) {
    console.error("Admin Update Item Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update item: " + error.message,
    });
  }
};

export const deleteItemByAdmin = async (req, res) => {
  try {
    const { itemId } = req.params;
    const item = await Item.findById(itemId);
    if (!item) {
      return res.status(404).json({ success: false, message: "Item not found" });
    }

    await Shop.findByIdAndUpdate(item.shop, {
      $pull: { items: itemId },
    });

    await Item.findByIdAndDelete(itemId);

    return res.status(200).json({
      success: true,
      message: "Item deleted from shop menu successfully",
    });
  } catch (error) {
    console.error("Admin Delete Item Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to delete item: " + error.message,
    });
  }
};

export const addItemByAdmin = async (req, res) => {
  try {
    const { shopId, name, price, originalPrice, category, type, description, image } = req.body;

    if (!shopId || !name || !price || !category || !image) {
      return res.status(400).json({
        success: false,
        message: "shopId, name, price, category, and image are required",
      });
    }

    const shop = await Shop.findById(shopId);
    if (!shop) {
      return res.status(404).json({ success: false, message: "Shop not found" });
    }

    const newItem = await Item.create({
      shop: shopId,
      name,
      price,
      originalPrice: originalPrice || 0,
      category,
      type: type || "Veg",
      description: description || "",
      image,
      isAvailable: true,
    });

    shop.items.push(newItem._id);
    await shop.save();

    return res.status(201).json({
      success: true,
      message: "Item added to shop menu successfully",
      item: newItem,
    });
  } catch (error) {
    console.error("Admin Add Item Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to add item: " + error.message,
    });
  }
};

// 7. Make Current User Admin (Convenience endpoint for platform owner access)
export const claimAdminRole = async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    user.role = "admin";
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Congratulations! You are now the Vingo Platform Owner (Admin)",
      user: {
        _id: user._id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Claim Admin Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to claim admin role: " + error.message,
    });
  }
};
