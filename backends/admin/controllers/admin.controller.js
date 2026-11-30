import User from "../models/user.model.js";
import Shop from "../models/shop.model.js";
import Item from "../models/item.model.js";
import Order from "../models/order.model.js";
import DeliverAssignment from "../models/deliveryAssignment.model.js";
import "../models/brand.model.js";
import "../models/address.model.js";

const parseTimeToMinutes = (timeStr = "09:00") => {
  if (!timeStr) return 540;
  const isPM = /pm/i.test(timeStr);
  const isAM = /am/i.test(timeStr);
  const clean = String(timeStr).replace(/(am|pm)/i, "").trim();
  const parts = clean.split(":").map(Number);
  let h = parts[0] || 0;
  const m = parts[1] || 0;
  if (isPM && h < 12) h += 12;
  if (isAM && h === 12) h = 0;
  return h * 60 + m;
};

const isShopCurrentlyOpenNow = (shop, now = new Date()) => {
  if (!shop) return false;
  if (["draft", "under_review", "rejected"].includes(shop.onboardingStatus)) {
    return false;
  }
  if (shop.isOpen === false) return false;

  const weekdayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const todayShort = weekdayNames[now.getDay()];
  if (
    Array.isArray(shop.openDays) &&
    shop.openDays.length > 0 &&
    !shop.openDays.some(
      (d) => String(d).trim().slice(0, 3).toLowerCase() === todayShort.toLowerCase()
    )
  ) {
    return false;
  }

  const openMins = parseTimeToMinutes(shop.openTime || "09:00");
  const closeMins = parseTimeToMinutes(shop.closeTime || "22:00");
  const currentMins = now.getHours() * 60 + now.getMinutes();

  if (openMins < closeMins) {
    return currentMins >= openMins && currentMins < closeMins;
  }
  return currentMins >= openMins || currentMins < closeMins;
};

export const getAdminOverview = async (req, res) => {
  try {
    const [
      totalUsers,
      totalOwners,
      totalDeliveryBoys,
      onlineDeliveryBoys,
      totalShops,
      candidateOpenShops,
      pendingVerificationShops,
      rejectedShops,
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
      Shop.find({
        isOpen: { $ne: false },
        onboardingStatus: { $nin: ["draft", "under_review", "rejected"] },
      }).select("isOpen onboardingStatus openTime closeTime openDays"),
      Shop.countDocuments({ onboardingStatus: "under_review" }),
      Shop.countDocuments({ onboardingStatus: "rejected" }),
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

    const now = new Date();
    const openShops = candidateOpenShops.filter((s) =>
      isShopCurrentlyOpenNow(s, now)
    ).length;

    const totalRevenue = revenueResult[0]?.total || 0;
    const platformCommission = Math.round(totalRevenue * 0.15);

    const recentOrders = await Order.find()
      .populate("user", "fullName email mobile profilePic")
      .populate("shopOrders.shop", "name image city")
      .populate("shopOrders.assignDeliveryBoy", "fullName mobile vehicleNumber")
      .sort({ createdAt: -1 })
      .limit(10);

    const recentShops = await Shop.find()
      .populate("owner", "fullName email mobile")
      .populate("items", "name price")
      .sort({ createdAt: -1 })
      .limit(6);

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
        pendingVerificationShops,
        rejectedShops,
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

const buildShopOrderStatsMap = async (shopIds = []) => {
  const matchStage =
    Array.isArray(shopIds) && shopIds.length > 0
      ? [{ $match: { "shopOrders.shop": { $in: shopIds } } }]
      : [];

  const agg = await Order.aggregate([
    ...matchStage,
    { $unwind: "$shopOrders" },
    ...(Array.isArray(shopIds) && shopIds.length > 0
      ? [{ $match: { "shopOrders.shop": { $in: shopIds } } }]
      : []),
    {
      $group: {
        _id: "$shopOrders.shop",
        totalOrders: { $sum: 1 },
        deliveredOrders: {
          $sum: { $cond: [{ $eq: ["$shopOrders.status", "delivered"] }, 1, 0] },
        },
        cancelledOrders: {
          $sum: { $cond: [{ $eq: ["$shopOrders.status", "cancelled"] }, 1, 0] },
        },
        grossRevenue: {
          $sum: {
            $cond: [
              { $eq: ["$shopOrders.status", "delivered"] },
              { $ifNull: ["$shopOrders.subtotal", 0] },
              0,
            ],
          },
        },
      },
    },
  ]);

  const map = new Map();
  agg.forEach((row) => {
    const grossRevenue = Number(row.grossRevenue || 0);
    const platformCommission = Math.round(grossRevenue * 0.1);
    const totalOrders = Number(row.totalOrders || 0);
    const deliveredOrders = Number(row.deliveredOrders || 0);
    const cancelledOrders = Number(row.cancelledOrders || 0);
    map.set(row._id?.toString(), {
      totalOrders,
      deliveredOrders,
      cancelledOrders,
      activeOrders: Math.max(0, totalOrders - deliveredOrders - cancelledOrders),
      grossRevenue,
      platformCommission,
      netPayout: grossRevenue - platformCommission,
    });
  });

  return map;
};

const EMPTY_ORDER_STATS = {
  totalOrders: 0,
  deliveredOrders: 0,
  cancelledOrders: 0,
  activeOrders: 0,
  grossRevenue: 0,
  platformCommission: 0,
  netPayout: 0,
};

export const getAllShops = async (req, res) => {
  try {
    const shops = await Shop.find()
      .populate(
        "owner",
        "fullName email mobile profilePic authType createdAt isEmailVerified isProfileComplete"
      )
      .populate("brand", "name logo")
      .populate("verifiedBy", "fullName email")
      .populate(
        "items",
        "name price originalPrice category type image isAvailable preparationTime gst hasPackingFee description rating totalReviews dailyQuantity remainingQuantity lastQuantityResetDate"
      )
      .sort({ createdAt: -1 });

    const orderStatsMap = await buildShopOrderStatsMap();

    const enrichedShops = shops.map((shopDoc) => {
      const obj = shopDoc.toObject();
      const stats = orderStatsMap.get(shopDoc._id.toString()) || EMPTY_ORDER_STATS;
      return {
        ...obj,
        orderStats: stats,
      };
    });

    const pendingCount = enrichedShops.filter(
      (s) => s.onboardingStatus === "under_review"
    ).length;
    const verifiedCount = enrichedShops.filter(
      (s) => !["draft", "under_review", "rejected"].includes(s.onboardingStatus)
    ).length;
    const rejectedCount = enrichedShops.filter(
      (s) => s.onboardingStatus === "rejected"
    ).length;

    return res.status(200).json({
      success: true,
      count: enrichedShops.length,
      pendingCount,
      verifiedCount,
      rejectedCount,
      shops: enrichedShops,
    });
  } catch (error) {
    console.error("Admin Get Shops Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch shops: " + error.message,
    });
  }
};

const fetchShopOrdersSummary = async (shopId) => {
  if (!shopId) return [];
  const orders = await Order.find({ "shopOrders.shop": shopId })
    .populate("user", "fullName email mobile")
    .populate("shopOrders.assignDeliveryBoy", "fullName mobile vehicleNumber")
    .sort({ createdAt: -1 })
    .limit(50);

  return orders.map((order) => {
    const subOrder = order.shopOrders.find(
      (so) => (so.shop?._id || so.shop)?.toString() === shopId.toString()
    );
    return {
      _id: order._id,
      createdAt: order.createdAt,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      customer: order.user,
      deliveryAddress: order.deliveryAddress,
      status: subOrder?.status || order.orderStatus || "pending",
      subtotal: subOrder?.subtotal || 0,
      items: subOrder?.items || [],
      deliveryBoy: subOrder?.assignDeliveryBoy || null,
    };
  });
};

export const getShopFullDetails = async (req, res) => {
  try {
    const { shopId } = req.params;
    const shop = await Shop.findById(shopId)
      .populate(
        "owner",
        "fullName email mobile profilePic authType createdAt isEmailVerified isProfileComplete"
      )
      .populate("brand", "name logo")
      .populate("verifiedBy", "fullName email")
      .populate(
        "items",
        "name price originalPrice category type image isAvailable preparationTime gst hasPackingFee description rating totalReviews dailyQuantity remainingQuantity lastQuantityResetDate"
      );

    if (!shop) {
      return res.status(404).json({ success: false, message: "Shop not found" });
    }

    const ownerId = shop.owner?._id || shop.owner;
    const ownerShopsRaw = ownerId
      ? await Shop.find({ owner: ownerId })
          .populate("items", "name price originalPrice category type image isAvailable")
          .sort({ createdAt: -1 })
      : [shop];

    const ownerShopIds = ownerShopsRaw.map((s) => s._id);
    const statsMap = await buildShopOrderStatsMap(ownerShopIds);

    const ownerShops = ownerShopsRaw.map((s) => ({
      ...s.toObject(),
      orderStats: statsMap.get(s._id.toString()) || EMPTY_ORDER_STATS,
    }));

    const shopOrders = await fetchShopOrdersSummary(shop._id);

    const shopObj = {
      ...shop.toObject(),
      orderStats: statsMap.get(shop._id.toString()) || EMPTY_ORDER_STATS,
    };

    return res.status(200).json({
      success: true,
      shop: shopObj,
      owner: shop.owner,
      ownerShops,
      orders: shopOrders,
    });
  } catch (error) {
    console.error("Admin Get Shop Full Details Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch restaurant details: " + error.message,
    });
  }
};

export const getOwnerFullDetails = async (req, res) => {
  try {
    const { ownerId } = req.params;
    const owner = await User.findById(ownerId).select("-password");
    if (!owner) {
      return res.status(404).json({ success: false, message: "Owner not found" });
    }

    const ownerShopsRaw = await Shop.find({ owner: ownerId })
      .populate("brand", "name logo")
      .populate("verifiedBy", "fullName email")
      .populate(
        "items",
        "name price originalPrice category type image isAvailable preparationTime gst hasPackingFee description rating totalReviews dailyQuantity remainingQuantity lastQuantityResetDate"
      )
      .sort({ createdAt: -1 });

    const ownerShopIds = ownerShopsRaw.map((s) => s._id);
    const statsMap = await buildShopOrderStatsMap(ownerShopIds);

    const ownerShops = ownerShopsRaw.map((s) => ({
      ...s.toObject(),
      orderStats: statsMap.get(s._id.toString()) || EMPTY_ORDER_STATS,
    }));

    const primaryShop = ownerShops[0] || null;
    const shopOrders = primaryShop
      ? await fetchShopOrdersSummary(primaryShop._id)
      : [];

    return res.status(200).json({
      success: true,
      owner,
      shop: primaryShop,
      ownerShops,
      orders: shopOrders,
    });
  } catch (error) {
    console.error("Admin Get Owner Full Details Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch owner details: " + error.message,
    });
  }
};

export const verifyShop = async (req, res) => {
  try {
    const { shopId } = req.params;
    const { action, note } = req.body;

    if (!["verify", "reject", "suspend"].includes(action)) {
      return res.status(400).json({
        success: false,
        message: "Action must be verify, reject, or suspend",
      });
    }

    const shop = await Shop.findById(shopId);
    if (!shop) {
      return res.status(404).json({ success: false, message: "Shop not found" });
    }

    if (action === "verify") {
      shop.onboardingStatus = "verified";
      shop.isOpen = true;
      shop.verifiedAt = new Date();
      shop.verifiedBy = req.user._id;
      shop.verificationNote = (note || "").trim();
    } else if (action === "reject") {
      shop.onboardingStatus = "rejected";
      shop.isOpen = false;
      shop.verificationNote =
        (note || "").trim() || "KYC or restaurant details require correction.";
    } else {
      shop.onboardingStatus = "under_review";
      shop.isOpen = false;
      shop.verificationNote = (note || "").trim();
    }

    await shop.save();
    await shop.populate(
      "owner",
      "fullName email mobile profilePic authType createdAt isEmailVerified isProfileComplete"
    );
    await shop.populate("brand", "name logo");
    await shop.populate("verifiedBy", "fullName email");
    await shop.populate("items");

    const io = req.app.get("io");
    if (io) {
      const payload = {
        shopId: shop._id.toString(),
        onboardingStatus: shop.onboardingStatus,
        verificationNote: shop.verificationNote,
        isOpen: shop.isOpen,
        name: shop.name,
      };
      io.emit("shop-verification-updated", payload);
      io.emit("shop-status-updated", {
        shopId: shop._id.toString(),
        isOpen: shop.isOpen,
        rushMode: shop.rushMode,
        name: shop.name,
      });
      if (shop.owner?._id) {
        io.to(shop.owner._id.toString()).emit("shop-verification-updated", payload);
      }
    }

    const actionLabels = {
      verify: `${shop.name} verified and is now LIVE on Vingo!`,
      reject: `${shop.name} verification rejected and taken offline.`,
      suspend: `${shop.name} moved to Pending Review and taken offline.`,
    };

    return res.status(200).json({
      success: true,
      message: actionLabels[action],
      shop,
    });
  } catch (error) {
    console.error("Admin Verify Shop Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update verification status: " + error.message,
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

    if (
      isOpen === true &&
      ["draft", "under_review", "rejected"].includes(shop.onboardingStatus)
    ) {
      return res.status(400).json({
        success: false,
        message: "Verify this restaurant before opening it to customers.",
      });
    }

    if (isOpen !== undefined) shop.isOpen = isOpen;
    if (name) shop.name = name;
    if (city) shop.city = city;
    if (address) shop.address = address;
    if (deliveryFee !== undefined) shop.deliveryFee = deliveryFee;
    if (deliveryTime !== undefined) shop.deliveryTime = deliveryTime;

    await shop.save();

    const io = req.app.get("io");
    if (io) {
      io.emit("shop-status-updated", {
        shopId: shop._id.toString(),
        isOpen: shop.isOpen,
        name: shop.name,
      });
    }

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

export const getAllDeliveryBoys = async (req, res) => {
  try {
    const boys = await User.find({ role: "deliveryBoy" })
      .select("-password")
      .sort({ createdAt: -1 });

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

export const getAdminEarnings = async (req, res) => {
  try {
    const orders = await Order.find()
      .populate("user", "fullName email mobile profilePic")
      .populate("shopOrders.shop", "name image city address")
      .populate("shopOrders.assignDeliveryBoy", "fullName mobile vehicleNumber")
      .sort({ createdAt: -1 });

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    let totalGMV = 0;
    let totalPlatformRevenue = 0;
    let totalCommission = 0;
    let totalPlatformFees = 0;
    let totalDeliveryFees = 0;
    let totalTips = 0;
    let totalMerchantPayouts = 0;
    let totalDeliveryPayouts = 0;

    let todayGMV = 0;
    let todayPlatformRevenue = 0;
    let todayOrdersCount = 0;

    let weekGMV = 0;
    let weekPlatformRevenue = 0;
    let weekOrdersCount = 0;

    let monthGMV = 0;
    let monthPlatformRevenue = 0;
    let monthOrdersCount = 0;

    let deliveredOrdersCount = 0;
    let pendingGMV = 0;
    let pendingOrdersCount = 0;

    let onlineGMV = 0;
    let codGMV = 0;
    let onlineRevenue = 0;
    let codRevenue = 0;

    const shopRevenueMap = {};
    const deliveryPartnerStatsMap = {};
    const ledger = [];

    const dailyMap = {};
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const dateKey = d.toISOString().split("T")[0];
      const dayName = d.toLocaleDateString("en-US", { weekday: "short" });
      dailyMap[dateKey] = {
        date: dateKey,
        day: dayName,
        gmv: 0,
        platformRevenue: 0,
        merchantPayouts: 0,
        deliveryPayouts: 0,
        orders: 0,
      };
    }

    orders.forEach((order) => {
      const orderDate = new Date(order.createdAt);
      const dateKey = orderDate.toISOString().split("T")[0];
      const isDelivered =
        order.orderStatus === "delivered" ||
        order.shopOrders?.some((so) => so.status === "delivered");
      const isPending =
        ["pending", "placed", "accepted", "preparing", "processing", "out for delivery"].includes(
          order.orderStatus
        );

      const orderTotal = Number(order.totalAmount) || 0;
      const orderItemTotal = Number(order.itemTotal) || 0;
      const orderPlatformFee = Number(order.platformFee) || 5;
      const orderDeliveryFee = Number(order.deliveryFee) || 0;
      const orderTip = Number(order.tipAmount) || 0;

      let orderMerchantSubtotal = 0;
      let primaryShop = null;
      let primaryRider = null;

      order.shopOrders?.forEach((so) => {
        const subtotal = Number(so.subtotal) || 0;
        orderMerchantSubtotal += subtotal;
        if (!primaryShop && so.shop) primaryShop = so.shop;
        if (!primaryRider && so.assignDeliveryBoy) primaryRider = so.assignDeliveryBoy;

        if (so.shop?._id && isDelivered) {
          const sId = so.shop._id.toString();
          if (!shopRevenueMap[sId]) {
            shopRevenueMap[sId] = {
              shopId: sId,
              name: so.shop.name || "Restaurant",
              image: so.shop.image || "",
              city: so.shop.city || "Jamalpur",
              gmv: 0,
              commission: 0,
              ordersCount: 0,
              merchantPayout: 0,
            };
          }
          const sComm = Math.round(subtotal * 0.10);
          shopRevenueMap[sId].gmv += subtotal;
          shopRevenueMap[sId].commission += sComm;
          shopRevenueMap[sId].merchantPayout += subtotal - sComm;
          shopRevenueMap[sId].ordersCount += 1;
        }

        if (so.assignDeliveryBoy?._id && isDelivered) {
          const dId = so.assignDeliveryBoy._id.toString();
          if (!deliveryPartnerStatsMap[dId]) {
            deliveryPartnerStatsMap[dId] = {
              riderId: dId,
              name: so.assignDeliveryBoy.fullName || "Delivery Partner",
              mobile: so.assignDeliveryBoy.mobile || "",
              vehicleNumber: so.assignDeliveryBoy.vehicleNumber || "",
              ordersCompleted: 0,
              totalEarnings: 0,
            };
          }
          deliveryPartnerStatsMap[dId].ordersCompleted += 1;
          deliveryPartnerStatsMap[dId].totalEarnings += orderDeliveryFee + orderTip;
        }
      });

      if (orderMerchantSubtotal === 0) {
        orderMerchantSubtotal = orderItemTotal > 0 ? orderItemTotal : orderTotal;
      }

      const orderCommission = Math.round(orderMerchantSubtotal * 0.10);
      const orderPlatformNet = orderCommission + orderPlatformFee;
      const orderMerchantNet = orderMerchantSubtotal - orderCommission;
      const orderRiderPayout = orderDeliveryFee + orderTip;

      if (isDelivered) {
        deliveredOrdersCount++;
        totalGMV += orderTotal;
        totalPlatformRevenue += orderPlatformNet;
        totalCommission += orderCommission;
        totalPlatformFees += orderPlatformFee;
        totalDeliveryFees += orderDeliveryFee;
        totalTips += orderTip;
        totalMerchantPayouts += orderMerchantNet;
        totalDeliveryPayouts += orderRiderPayout;

        const isOnline = order.paymentMethod?.toLowerCase() === "online";
        if (isOnline) {
          onlineGMV += orderTotal;
          onlineRevenue += orderPlatformNet;
        } else {
          codGMV += orderTotal;
          codRevenue += orderPlatformNet;
        }

        if (orderDate >= startOfToday) {
          todayGMV += orderTotal;
          todayPlatformRevenue += orderPlatformNet;
          todayOrdersCount++;
        }

        if (orderDate >= sevenDaysAgo) {
          weekGMV += orderTotal;
          weekPlatformRevenue += orderPlatformNet;
          weekOrdersCount++;
        }

        if (orderDate >= thirtyDaysAgo) {
          monthGMV += orderTotal;
          monthPlatformRevenue += orderPlatformNet;
          monthOrdersCount++;
        }

        if (dailyMap[dateKey]) {
          dailyMap[dateKey].gmv += orderTotal;
          dailyMap[dateKey].platformRevenue += orderPlatformNet;
          dailyMap[dateKey].merchantPayouts += orderMerchantNet;
          dailyMap[dateKey].deliveryPayouts += orderRiderPayout;
          dailyMap[dateKey].orders += 1;
        }

        ledger.push({
          orderId: order._id,
          date: order.createdAt,
          customer: {
            name: order.user?.fullName || "Guest Customer",
            email: order.user?.email || "",
            mobile: order.user?.mobile || "",
          },
          shop: {
            name: primaryShop?.name || "Vingo Restaurant",
            city: primaryShop?.city || "",
          },
          deliveryBoy: primaryRider
            ? {
                name: primaryRider.fullName,
                mobile: primaryRider.mobile,
              }
            : null,
          totalAmount: orderTotal,
          itemTotal: orderMerchantSubtotal,
          merchantCommission: orderCommission,
          platformFee: orderPlatformFee,
          platformNetEarning: orderPlatformNet,
          merchantPayout: orderMerchantNet,
          deliveryFee: orderDeliveryFee,
          tipAmount: orderTip,
          paymentMethod: order.paymentMethod || "cod",
          paymentStatus: order.paymentStatus || "paid",
          orderStatus: order.orderStatus,
        });
      } else if (isPending) {
        pendingGMV += orderTotal;
        pendingOrdersCount++;
      }
    });

    const averageOrderValue =
      deliveredOrdersCount > 0 ? Math.round(totalGMV / deliveredOrdersCount) : 0;
    const takeRate =
      totalGMV > 0 ? Number(((totalPlatformRevenue / totalGMV) * 100).toFixed(1)) : 10.0;

    const topShops = Object.values(shopRevenueMap)
      .sort((a, b) => b.gmv - a.gmv)
      .slice(0, 10);

    const topDeliveryPartners = Object.values(deliveryPartnerStatsMap)
      .sort((a, b) => b.ordersCompleted - a.ordersCompleted)
      .slice(0, 10);

    const last7Days = Object.values(dailyMap);

    return res.status(200).json({
      success: true,
      summary: {
        totalGMV,
        totalPlatformRevenue,
        totalCommission,
        totalPlatformFees,
        totalDeliveryFees,
        totalTips,
        totalMerchantPayouts,
        totalDeliveryPayouts,
        deliveredOrdersCount,
        pendingGMV,
        pendingOrdersCount,
        averageOrderValue,
        takeRate,
        today: {
          gmv: todayGMV,
          platformRevenue: todayPlatformRevenue,
          orders: todayOrdersCount,
        },
        week: {
          gmv: weekGMV,
          platformRevenue: weekPlatformRevenue,
          orders: weekOrdersCount,
        },
        month: {
          gmv: monthGMV,
          platformRevenue: monthPlatformRevenue,
          orders: monthOrdersCount,
        },
        paymentSplit: {
          onlineGMV,
          codGMV,
          onlineRevenue,
          codRevenue,
          onlinePercent:
            totalGMV > 0 ? Math.round((onlineGMV / totalGMV) * 100) : 50,
          codPercent:
            totalGMV > 0 ? Math.round((codGMV / totalGMV) * 100) : 50,
        },
      },
      last7Days,
      topShops,
      topDeliveryPartners,
      recentLedger: ledger.slice(0, 50),
    });
  } catch (error) {
    console.error("Admin Earnings Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load platform earnings: " + error.message,
    });
  }
};

export const processPlatformPayout = async (req, res) => {
  try {
    const { amount, type, note, accountDetails } = req.body;
    return res.status(200).json({
      success: true,
      message: `Payout settlement of ₹${amount || 0} (${type || "Platform Reserve"}) initiated successfully to ${accountDetails || "Linked Bank/UPI Account"}!`,
      referenceId: "VINGO_PAY_" + Date.now(),
      processedAt: new Date(),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Payout failed: " + error.message,
    });
  }
};
