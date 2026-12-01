import Shop from "../models/shop.model.js";
import Order from "../models/order.model.js";
import Item from "../models/item.model.js";
import Brand from "../models/brand.model.js";
import Payout from "../models/payout.model.js";
import PlatformSettings from "../models/platformSettings.model.js";
import Coupon from "../models/coupon.model.js";
import "../models/address.model.js";
import uploadOnCloudinary from "../utils/cloudinary.js";
import { syncDailyStockForShops } from "../../../shared/utils/itemStock.js";
import { resolveOrderSettlement } from "../../../shared/utils/moneyDistribution.js";
import { getGlobalPlatformSettings } from "../../../shared/utils/platformSettings.js";
import { attachActiveCouponsToShops } from "../../../shared/utils/couponUtils.js";

export const getBrands = async (req, res) => {
  try {
    const brands = await Brand.find({ verified: true }).sort({ name: 1 });
    return res.status(200).json({ success: true, brands });
  } catch (error) {
    console.error("Get brands error:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch brands" });
  }
};

export const getAvailableShops = async (req, res) => {
  try {
    const search = (req.query.q || "").trim();
    const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const conditions = [];

    if (req.user?._id) {
      conditions.push({ owner: { $ne: req.user._id } });
    }
    conditions.push({
      onboardingStatus: { $nin: ["draft", "under_review", "rejected"] },
    });

    if (escapedSearch) {
      conditions.push({
        $or: [
          { name: { $regex: escapedSearch, $options: "i" } },
          { outletName: { $regex: escapedSearch, $options: "i" } },
          { city: { $regex: escapedSearch, $options: "i" } },
        ],
      });
    }

    const query =
      conditions.length > 1
        ? { $and: conditions }
        : conditions.length === 1
          ? conditions[0]
          : {};

    const shops = await Shop.find(query)
      .select("_id name outletName city state image description categories brand isFranchise")
      .sort({ createdAt: -1 })
      .limit(30);

    return res.status(200).json({ success: true, shops });
  } catch (error) {
    console.error("Get available shops error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch available shops",
    });
  }
};

export const createOrEditShop = async (req, res) => {
  try {
    const {
      shopId,
      isNewShop,
      name,
      outletName,
      brandId,
      sourceShopId,
      isFranchise,
      franchiseKey,
      fssaiNumber,
      gstNumber,
      copyMenuFromShopId,
      city,
      state,
      address,
      latitude,
      longitude,
      description,
      rating,
      totalReviews,
      deliveryTime,
      deliveryFee,
      isOpen,
      openTime,
      closeTime,
      scheduleForLater,
      isCodEnabled,
      categories,
      items,
    } = req.body;

    const franchiseRequested = isFranchise === true || isFranchise === "true";
    let masterBrand = null;
    let franchiseSourceShop = null;

    if (franchiseRequested) {
      if (brandId) {
        masterBrand = await Brand.findById(brandId);
        if (!masterBrand) {
          return res.status(404).json({
            success: false,
            message: "Selected Master Brand not found",
          });
        }

        if (
          !franchiseKey ||
          masterBrand.franchiseKey.toUpperCase().trim() !==
            franchiseKey.toUpperCase().trim()
        ) {
          return res.status(400).json({
            success: false,
            message: `Invalid Franchise Authorization Key! You must provide the official NOC/Franchise key for ${masterBrand.name} (e.g. ${masterBrand.franchiseKey})`,
          });
        }
      } else if (sourceShopId) {
        franchiseSourceShop = await Shop.findById(sourceShopId);
        if (!franchiseSourceShop) {
          return res.status(404).json({
            success: false,
            message: "Selected franchise shop not found",
          });
        }
      }
    }

    const shopFinalName = masterBrand
      ? masterBrand.name
      : name?.trim() || franchiseSourceShop?.name;

    if (
      !shopFinalName ||
      !city ||
      !state ||
      !address ||
      latitude == null ||
      longitude == null
    ) {
      return res.status(400).json({
        success: false,
        message: "Please fill all required fields",
      });
    }

    let shop = null;
    const shouldCreateNew = isNewShop === true || isNewShop === "true";

    if (shopId) {
      shop = await Shop.findOne({
        _id: shopId,
        owner: req.user._id,
      });
    } else if (!shouldCreateNew) {
      shop = await Shop.findOne({
        owner: req.user._id,
      });
    }

    let imageUrl = shop?.image || "";
    if (req.file) {
      const uploadedImage = await uploadOnCloudinary(req.file.path);

      if (!uploadedImage) {
        return res.status(400).json({
          success: false,
          message: "Image upload failed",
        });
      }

      imageUrl = uploadedImage;
    } else if (!imageUrl && masterBrand) {
      imageUrl = masterBrand.logo;
    } else if (!imageUrl && franchiseSourceShop?.image) {
      imageUrl = franchiseSourceShop.image;
    }

    const parsedScheduleForLater =
      typeof scheduleForLater === "boolean"
        ? scheduleForLater
        : scheduleForLater === "true";
    const parsedIsCodEnabled =
      typeof isCodEnabled === "boolean"
        ? isCodEnabled
        : isCodEnabled !== undefined
          ? isCodEnabled === "true"
          : shop
            ? shop.isCodEnabled !== false
            : true;

    if (!shop) {
      let sourceShop = null;
      if (copyMenuFromShopId) {
        sourceShop = await Shop.findOne({
          _id: copyMenuFromShopId,
          owner: req.user._id,
        });
        if (sourceShop && !imageUrl) {
          imageUrl = sourceShop.image;
        }
      }

      if (!imageUrl) {
        return res.status(400).json({
          success: false,
          message: "Shop image is required",
        });
      }

      shop = await Shop.create({
        name: shopFinalName,
        outletName: outletName || "",
        brand: masterBrand ? masterBrand._id : franchiseSourceShop?.brand || null,
        isFranchise: franchiseRequested || Boolean(masterBrand),
        fssaiNumber: fssaiNumber || "",
        gstNumber: gstNumber || "",
        image: imageUrl,
        owner: req.user._id,
        city,
        state,
        address,
        location: {
          latitude: Number(latitude),
          longitude: Number(longitude),
        },
        description:
          description ||
          masterBrand?.description ||
          franchiseSourceShop?.description ||
          sourceShop?.description ||
          "",
        rating: rating !== undefined ? Number(rating) : 0,
        totalReviews: totalReviews !== undefined ? Number(totalReviews) : 0,
        deliveryTime: Number(deliveryTime) || sourceShop?.deliveryTime || 30,
        deliveryFee: Number(deliveryFee) || sourceShop?.deliveryFee || 0,
        isOpen: typeof isOpen === "boolean" ? isOpen : isOpen !== "false",
        openTime: openTime || sourceShop?.openTime || "09:00",
        closeTime: closeTime || sourceShop?.closeTime || "22:00",
        scheduleForLater: parsedScheduleForLater,
        isCodEnabled: parsedIsCodEnabled,
        items: items || [],
        categories:
          masterBrand?.defaultItems?.length
            ? [
                ...new Set(
                  masterBrand.defaultItems
                    .map((it) => it.category)
                    .filter(Boolean)
                ),
              ]
            : franchiseSourceShop?.categories?.length &&
                (!categories || categories.length === 0)
              ? franchiseSourceShop.categories
              : sourceShop?.categories?.length &&
                  (!categories || categories.length === 0)
                ? sourceShop.categories
                : typeof categories === "string"
                  ? categories.split(",").map((cat) => cat.trim())
                  : categories || [],
      });

      if (masterBrand && masterBrand.defaultItems?.length > 0) {
        const itemDocs = masterBrand.defaultItems.map((item) => ({
          name: item.name,
          price: item.price,
          category: item.category || "Fast Food",
          type: item.type || "Non-Veg",
          description: item.description || "",
          image: item.image || masterBrand.logo,
          shop: shop._id,
          isAvailable: true,
          rating: 0,
          totalReviews: 0,
        }));
        const createdBrandItems = await Item.insertMany(itemDocs);
        shop.items = createdBrandItems.map((it) => it._id);
        await shop.save();
      } else if (sourceShop) {
        const sourceItems = await Item.find({ shop: sourceShop._id });
        if (sourceItems && sourceItems.length > 0) {
          const clonedDocs = sourceItems.map((item) => {
            const itObj = item.toObject();
            delete itObj._id;
            delete itObj.createdAt;
            delete itObj.updatedAt;
            itObj.shop = shop._id;
            return itObj;
          });
          const insertedItems = await Item.insertMany(clonedDocs);
          shop.items = insertedItems.map((it) => it._id);
          await shop.save();
        }
      }

      await shop.populate("owner brand items");
      const allShops = await Shop.find({ owner: req.user._id })
        .populate("owner items brand")
        .sort({ createdAt: -1 });

      return res.status(201).json({
        success: true,
        message: masterBrand
          ? `Authorized Franchise Outlet for "${masterBrand.name}" registered successfully!`
          : "Shop created successfully",
        shop,
        shops: allShops,
      });
    }

    shop.name = shopFinalName || shop.name;
    if (outletName !== undefined) shop.outletName = outletName;
    if (fssaiNumber !== undefined) shop.fssaiNumber = fssaiNumber;
    if (gstNumber !== undefined) shop.gstNumber = gstNumber;
    shop.image = imageUrl || shop.image;
    shop.city = city || shop.city;
    shop.state = state || shop.state;
    shop.address = address || shop.address;
    shop.location = {
      latitude: Number(latitude),
      longitude: Number(longitude),
    };
    shop.description = description !== undefined ? description : shop.description;
    shop.rating = rating !== undefined ? Number(rating) : shop.rating;
    shop.totalReviews = totalReviews !== undefined ? Number(totalReviews) : shop.totalReviews;
    shop.deliveryTime = deliveryTime !== undefined ? Number(deliveryTime) : shop.deliveryTime;
    shop.deliveryFee = deliveryFee !== undefined ? Number(deliveryFee) : shop.deliveryFee;
    shop.isOpen = typeof isOpen === "boolean" ? isOpen : isOpen !== undefined ? isOpen === "true" : shop.isOpen;
    if (openTime !== undefined) shop.openTime = openTime;
    if (closeTime !== undefined) shop.closeTime = closeTime;
    if (scheduleForLater !== undefined) shop.scheduleForLater = parsedScheduleForLater;
    if (isCodEnabled !== undefined) shop.isCodEnabled = parsedIsCodEnabled;
    shop.items = items || shop.items;
    shop.categories =
      typeof categories === "string"
        ? categories.split(",").map((cat) => cat.trim())
        : categories || shop.categories;

    await shop.save();
    await shop.populate("owner items brand");

    const io = req.app.get("io");
    if (io) {
      io.emit("shop-status-updated", {
        shopId: shop._id.toString(),
        isOpen: shop.isOpen,
        rushMode: shop.rushMode,
        isCodEnabled: shop.isCodEnabled !== false,
        name: shop.name,
      });
    }

    const allShops = await Shop.find({ owner: req.user._id })
      .populate("owner items brand")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      message: "Shop updated successfully",
      shop,
      shops: allShops,
    });
  } catch (error) {
    console.error("Create/edit shop error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Server Error",
    });
  }
};

export const getMyShop = async (req, res) => {
  try {
    const userId = req.user._id;
    const { shopId } = req.query;

    const shops = await Shop.find({
      owner: userId,
    })
      .populate("owner")
      .populate("brand")
      .populate("items")
      .sort({ createdAt: -1 });

    await syncDailyStockForShops(Item, shops);

    let currentShop = null;
    if (shopId) {
      currentShop = shops.find((s) => s._id.toString() === shopId.toString());
    }
    if (!currentShop && shops.length > 0) {
      currentShop = shops[0];
    }

    const platformSettings = await getGlobalPlatformSettings(PlatformSettings);

    return res.status(200).json({
      success: true,
      shop: currentShop || null,
      shops: shops || [],
      totalShops: shops.length,
      platformSettings,
    });
  } catch (error) {
    console.error("Get My Shop Error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};

export const deleteShop = async (req, res) => {
  try {
    const { shopId } = req.params;
    const shop = await Shop.findOneAndDelete({
      _id: shopId,
      owner: req.user._id,
    });

    if (!shop) {
      return res.status(404).json({
        success: false,
        message: "Shop not found or unauthorized",
      });
    }

    const remainingShops = await Shop.find({ owner: req.user._id })
      .populate("owner items")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      message: "Shop deleted successfully",
      shop: remainingShops[0] || null,
      shops: remainingShops,
    });
  } catch (error) {
    console.error("Delete Shop Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to delete shop",
    });
  }
};

export const getShopByCity = async (req, res) => {
  try {
    const { city } = req.params;

    const shops = await Shop.find({
      city: { $regex: new RegExp(`^${city}$`, "i") },
      onboardingStatus: { $nin: ["draft", "under_review", "rejected"] },
    })
      .populate("owner")
      .populate("brand")
      .populate("items");

    await syncDailyStockForShops(Item, shops);
    const [shopsWithCoupons, platformSettings] = await Promise.all([
      attachActiveCouponsToShops(Coupon, shops),
      getGlobalPlatformSettings(PlatformSettings),
    ]);

    return res.status(200).json({
      success: true,
      shops: shopsWithCoupons,
      platformSettings,
    });
  } catch (error) {
    console.error("Create/edit shop error:", error);

    return res.status(500).json({
      success: false,
      message: "Server Error",
    });
  }
};

const computeShopFinancials = async (shop) => {
  const [orders, payouts] = await Promise.all([
    Order.find({ "shopOrders.shop": shop._id })
      .populate("user", "fullName email mobile")
      .populate("deliveryAddress")
      .populate("shopOrders.shop", "name city location commissionRate")
      .sort({ createdAt: -1 }),
    Payout.find({
      recipientRole: "owner",
      shop: shop._id,
      status: "processed",
    }).sort({ createdAt: -1 }),
  ]);

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  let grossItemSales = 0;
  let totalPackingFees = 0;
  let grossRevenue = 0;
  let netEarnings = 0;
  let totalCommission = 0;
  let totalCommissionGst = 0;
  let totalPgFees = 0;
  let totalOwnerDiscounts = 0;
  let totalFoodGstCollected = 0;
  let todayEarnings = 0;
  let todayOrdersCount = 0;
  let weekEarnings = 0;
  let monthEarnings = 0;
  let deliveredOrdersCount = 0;
  let pendingEarnings = 0;
  let onlineEarnings = 0;
  let codEarnings = 0;

  const dishSalesMap = {};
  const fulfilledOrdersList = [];

  const dailyMap = {};
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().split("T")[0];
    const dayName = d.toLocaleDateString("en-US", { weekday: "short" });
    dailyMap[key] = { date: key, day: dayName, revenue: 0, earnings: 0, orders: 0 };
  }

  orders.forEach((order) => {
    const shopOrderIndex = order.shopOrders.findIndex(
      (so) => (so.shop?._id || so.shop)?.toString() === shop._id.toString()
    );
    if (shopOrderIndex === -1) return;

    const shopOrder = order.shopOrders[shopOrderIndex];
    const { shopBreakdowns } = resolveOrderSettlement(order, {
      commissionRate: shop.commissionRate,
    });
    const split = shopBreakdowns[shopOrderIndex] || {};

    const subtotal = Number(split.itemTotal ?? shopOrder.subtotal ?? 0);
    const packingFee = Number(split.packingFee ?? shopOrder.packingFee ?? 0);
    const ownerGross = Number(split.ownerGross ?? (subtotal + packingFee));
    const commission = Number(split.platformCommission ?? 0);
    const commissionGst = Number(split.commissionGst ?? 0);
    const pgFee = Number(split.pgFee ?? 0);
    const ownerCouponDiscount = Number(split.ownerCouponDiscount ?? 0);
    const foodGst = Number(split.foodGst ?? shopOrder.gst ?? 0);
    const orderNet = Number(split.ownerNetPayout ?? (ownerGross - commission - commissionGst - pgFee));

    const isDelivered = shopOrder.status === "delivered";
    const isPending = ["pending", "placed", "accepted", "confirmed", "preparing", "processing", "ready", "picked", "out for delivery"].includes(shopOrder.status);
    const orderDate = new Date(shopOrder.deliveredAt || shopOrder.updatedAt || order.createdAt);

    if (isDelivered) {
      deliveredOrdersCount++;
      grossItemSales += subtotal;
      totalPackingFees += packingFee;
      grossRevenue += ownerGross;
      netEarnings += orderNet;
      totalCommission += commission;
      totalCommissionGst += commissionGst;
      totalPgFees += pgFee;
      totalOwnerDiscounts += ownerCouponDiscount;
      totalFoodGstCollected += foodGst;

      if (order.paymentMethod?.toLowerCase() === "cod") {
        codEarnings += orderNet;
      } else {
        onlineEarnings += orderNet;
      }

      if (orderDate >= startOfToday) {
        todayEarnings += orderNet;
        todayOrdersCount++;
      }
      if (orderDate >= sevenDaysAgo) {
        weekEarnings += orderNet;
      }
      if (orderDate >= thirtyDaysAgo) {
        monthEarnings += orderNet;
      }

      const dateKey = orderDate.toISOString().split("T")[0];
      if (dailyMap[dateKey]) {
        dailyMap[dateKey].revenue += ownerGross;
        dailyMap[dateKey].earnings += orderNet;
        dailyMap[dateKey].orders += 1;
      }

      if (Array.isArray(shopOrder.items)) {
        shopOrder.items.forEach((item) => {
          const name = item.name || "Item";
          const qty = Number(item.quantity || 1);
          const price = Number(item.price || 0);
          if (!dishSalesMap[name]) {
            dishSalesMap[name] = {
              name,
              image: item.image,
              quantity: 0,
              totalRevenue: 0,
            };
          }
          dishSalesMap[name].quantity += qty;
          dishSalesMap[name].totalRevenue += price * qty;
        });
      }

      fulfilledOrdersList.push({
        orderId: order._id,
        date: orderDate,
        customerName: order.user?.fullName || "Guest Customer",
        customerPhone: order.user?.mobile || "N/A",
        itemCount: shopOrder.items?.length || 0,
        itemsCount: shopOrder.items?.length || 0,
        items: shopOrder.items || [],
        grossAmount: ownerGross,
        subtotal,
        packingFee,
        ownerCouponDiscount,
        commissionRate: split.commissionRate ?? shop.commissionRate ?? 20,
        platformFee: commission + commissionGst + pgFee,
        commission,
        commissionGst,
        pgFee,
        foodGst,
        netAmount: orderNet,
        netEarnings: orderNet,
        paymentMethod: order.paymentMethod?.toUpperCase() || "ONLINE",
        paymentStatus: order.paymentStatus || "paid",
        createdAt: order.createdAt,
        deliveredAt: shopOrder.deliveredAt || shopOrder.updatedAt || order.createdAt,
      });
    } else if (isPending) {
      pendingEarnings += orderNet;
    }
  });

  const totalPaidOut = payouts.reduce(
    (sum, p) => sum + (Number(p.amount) || 0),
    0
  );
  const availableBalance = Math.max(0, netEarnings - totalPaidOut);

  const topSellingDishes = Object.values(dishSalesMap)
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 5);

  const last7Days = Object.values(dailyMap);
  const aov = deliveredOrdersCount > 0 ? Math.round(grossRevenue / deliveredOrdersCount) : 0;

  return {
    summary: {
      commissionRate: shop.commissionRate ?? 20,
      grossItemSales,
      totalPackingFees,
      grossRevenue,
      totalOwnerDiscounts,
      netEarnings,
      totalCommission,
      totalCommissionGst,
      totalPgFees,
      totalDeductions: totalCommission + totalCommissionGst + totalPgFees,
      totalFoodGstCollected,
      totalPaidOut,
      availableBalance,
      todayEarnings,
      todayOrdersCount,
      weekEarnings,
      monthEarnings,
      deliveredOrdersCount,
      pendingEarnings,
      onlineEarnings,
      codEarnings,
      aov,
    },
    last7Days,
    topSellingDishes,
    fulfilledOrdersList,
    payoutHistory: payouts.slice(0, 20),
  };
};

export const getShopEarnings = async (req, res) => {
  try {
    const { shopId } = req.query;
    let shop = null;

    if (shopId) {
      shop = await Shop.findOne({ _id: shopId, owner: req.user._id });
    } else {
      shop = await Shop.findOne({ owner: req.user._id });
    }

    if (!shop) {
      return res.status(404).json({
        success: false,
        message: "No restaurant found for this owner",
      });
    }

    const financials = await computeShopFinancials(shop);

    return res.status(200).json({
      success: true,
      shop: {
        _id: shop._id,
        name: shop.name,
        city: shop.city,
        address: shop.address,
        image: shop.image,
        commissionRate: shop.commissionRate ?? 20,
        openTime: shop.openTime,
        closeTime: shop.closeTime,
        scheduleForLater: shop.scheduleForLater,
      },
      summary: financials.summary,
      earnings: financials.summary,
      last7Days: financials.last7Days,
      dailyBreakdown: financials.last7Days,
      topSellingDishes: financials.topSellingDishes,
      topDishes: financials.topSellingDishes,
      recentOrders: financials.fulfilledOrdersList.slice(0, 20),
      payoutHistory: financials.payoutHistory,
    });
  } catch (error) {
    console.error("Get Shop Earnings Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to calculate earnings: " + error.message,
    });
  }
};

export const requestShopPayout = async (req, res) => {
  try {
    const { shopId, amount, accountDetails, note } = req.body;
    const shop = shopId
      ? await Shop.findOne({ _id: shopId, owner: req.user._id })
      : await Shop.findOne({ owner: req.user._id });

    if (!shop) {
      return res.status(404).json({
        success: false,
        message: "No restaurant found for this owner",
      });
    }

    const financials = await computeShopFinancials(shop);
    const available = financials.summary.availableBalance;
    const reqAmount =
      amount !== undefined && amount !== "" ? Math.round(Number(amount)) : available;

    if (!Number.isFinite(reqAmount) || reqAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid settlement amount.",
      });
    }
    if (reqAmount > available) {
      return res.status(400).json({
        success: false,
        message: `Insufficient settled balance. Available: ₹${available}`,
      });
    }
    if (!String(accountDetails || "").trim()) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid UPI ID or bank account.",
      });
    }

    const payout = await Payout.create({
      recipientRole: "owner",
      recipientUser: req.user._id,
      shop: shop._id,
      type: "merchant_settlement",
      amount: reqAmount,
      accountDetails: String(accountDetails).trim(),
      note: String(note || `Merchant settlement for ${shop.name}`).trim(),
      status: "processed",
      referenceId: `VINGO_SHOP_${Date.now()}`,
      createdBy: req.user._id,
      processedAt: new Date(),
    });

    return res.status(201).json({
      success: true,
      message: `Settlement of ₹${reqAmount.toLocaleString("en-IN")} initiated to ${accountDetails}!`,
      payout,
      availableBalance: Math.max(0, available - reqAmount),
    });
  } catch (error) {
    console.error("Shop Payout Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to initiate merchant settlement: " + error.message,
    });
  }
};

export const getPlatformSettings = async (req, res) => {
  try {
    const platformSettings = await getGlobalPlatformSettings(PlatformSettings);
    return res.status(200).json({
      success: true,
      platformSettings,
    });
  } catch (error) {
    console.error("Get Platform Settings Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch platform settings",
    });
  }
};

export const toggleShopStatus = async (req, res) => {
  try {
    const { shopId, isOpen, rushMode, deliveryTime, isCodEnabled } = req.body;
    const targetShopId = shopId || req.body._id;
    const query = targetShopId
      ? { _id: targetShopId, owner: req.user._id }
      : { owner: req.user._id };

    const shop = await Shop.findOne(query).populate("items");
    if (!shop) {
      return res.status(404).json({
        success: false,
        message: "Restaurant not found",
      });
    }

    if (typeof isOpen === "boolean") {
      shop.isOpen = isOpen;
    }
    if (typeof rushMode === "boolean") {
      shop.rushMode = rushMode;
    }
    if (typeof isCodEnabled === "boolean") {
      shop.isCodEnabled = isCodEnabled;
    }
    if (deliveryTime != null) {
      shop.deliveryTime = Number(deliveryTime);
    }

    await shop.save();

    const io = req.app.get("io");
    if (io) {
      io.emit("shop-status-updated", {
        shopId: shop._id.toString(),
        ...(typeof isOpen === "boolean" ? { isOpen: shop.isOpen } : {}),
        ...(typeof rushMode === "boolean" ? { rushMode: shop.rushMode } : {}),
        ...(typeof isCodEnabled === "boolean"
          ? { isCodEnabled: shop.isCodEnabled !== false }
          : {}),
        name: shop.name,
      });
    }

    const message =
      typeof isCodEnabled === "boolean" && typeof isOpen !== "boolean" && typeof rushMode !== "boolean"
        ? `Cash on Delivery is now ${shop.isCodEnabled ? "ON" : "OFF"} for ${shop.name}`
        : `Restaurant is now ${shop.isOpen ? "ONLINE (Accepting Orders)" : "OFFLINE (Store Closed)"}`;

    return res.status(200).json({
      success: true,
      message,
      shop,
    });
  } catch (error) {
    console.error("Toggle Shop Status Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to toggle shop status",
    });
  }
};
