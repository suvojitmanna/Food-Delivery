import Shop from "../models/shop.model.js";
import Order from "../models/order.model.js";
import Item from "../models/item.model.js";
import Brand from "../models/brand.model.js";
import uploadOnCloudinary from "../utils/cloudinary.js";

export const getBrands = async (req, res) => {
  try {
    let brands = await Brand.find({ verified: true }).sort({ name: 1 });
    if (!brands || brands.length === 0) {
      const seedBrands = [
        {
          name: "KFC",
          logo: "https://images.unsplash.com/photo-1513639776629-7b61b0ac49cb?w=500&auto=format&fit=crop&q=60",
          description: "Kentucky Fried Chicken - Finger Lickin' Good",
          category: "Fast Food",
          franchiseKey: "KFC-FRANCHISE-2026",
          verified: true,
          defaultItems: [
            {
              name: "Hot & Crispy Chicken (4 Pcs)",
              price: 399,
              category: "Fast Food",
              type: "Non-Veg",
              description: "Signature crispy bone-in fried chicken with secret 11 herbs & spices",
              image: "https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?w=500&auto=format&fit=crop&q=60",
            },
            {
              name: "Zinger Burger",
              price: 189,
              category: "Burger",
              type: "Non-Veg",
              description: "Crispy chicken fillet with creamy mayonnaise and fresh lettuce",
              image: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=500&auto=format&fit=crop&q=60",
            },
            {
              name: "Popcorn Chicken (Large)",
              price: 229,
              category: "Fast Food",
              type: "Non-Veg",
              description: "Bite-sized pieces of real, tender chicken, breaded and fried to perfection",
              image: "https://images.unsplash.com/photo-1562967914-608f82629710?w=500&auto=format&fit=crop&q=60",
            },
            {
              name: "Veg Zinger Burger",
              price: 169,
              category: "Burger",
              type: "Veg",
              description: "Crunchy veg patty with fresh lettuce and special dressing",
              image: "https://images.unsplash.com/photo-1586190848861-99aa4a171e90?w=500&auto=format&fit=crop&q=60",
            },
          ],
        },
        {
          name: "Domino's Pizza",
          logo: "https://images.unsplash.com/photo-1590947132387-155cc02f3212?w=500&auto=format&fit=crop&q=60",
          description: "World famous hot & fresh pizza delivered in 30 minutes",
          category: "Pizza",
          franchiseKey: "DOMINOS-2026",
          verified: true,
          defaultItems: [
            {
              name: "Farmhouse Pizza",
              price: 399,
              category: "Pizza",
              type: "Veg",
              description: "Delightful combination of onion, capsicum, tomato & grilled mushroom",
              image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=60",
            },
            {
              name: "Pepper Barbecue Chicken Pizza",
              price: 449,
              category: "Pizza",
              type: "Non-Veg",
              description: "Pepper barbecue chicken for that smoky, spicy kick",
              image: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=500&auto=format&fit=crop&q=60",
            },
            {
              name: "Garlic Breadsticks",
              price: 129,
              category: "Fast Food",
              type: "Veg",
              description: "Baked to perfection with garlic butter and herbs",
              image: "https://images.unsplash.com/photo-1619535860434-ba1d8fa12536?w=500&auto=format&fit=crop&q=60",
            },
          ],
        },
        {
          name: "Burger King",
          logo: "https://images.unsplash.com/photo-1571091718767-18b5b1457add?w=500&auto=format&fit=crop&q=60",
          description: "Home of the flame-grilled Whopper",
          category: "Burger",
          franchiseKey: "BURGERKING-2026",
          verified: true,
          defaultItems: [
            {
              name: "Whopper",
              price: 219,
              category: "Burger",
              type: "Non-Veg",
              description: "Flame-grilled patty with fresh juicy tomatoes, lettuce and pickles",
              image: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=500&auto=format&fit=crop&q=60",
            },
            {
              name: "Crispy Veg Burger",
              price: 99,
              category: "Burger",
              type: "Veg",
              description: "Crispy vegetable patty with creamy mayo in a toasted sesame bun",
              image: "https://images.unsplash.com/photo-1550547660-d9450f859349?w=500&auto=format&fit=crop&q=60",
            },
          ],
        },
        {
          name: "Subway",
          logo: "https://images.unsplash.com/photo-1509722747041-616f39b57569?w=500&auto=format&fit=crop&q=60",
          description: "Eat Fresh - Custom made sub sandwiches and salads",
          category: "Fast Food",
          franchiseKey: "SUBWAY-2026",
          verified: true,
          defaultItems: [
            {
              name: "Chicken Teriyaki Sub",
              price: 269,
              category: "Fast Food",
              type: "Non-Veg",
              description: "Teriyaki glazed tender chicken strips with choice of crisp veggies",
              image: "https://images.unsplash.com/photo-1509722747041-616f39b57569?w=500&auto=format&fit=crop&q=60",
            },
            {
              name: "Paneer Tikka Sub",
              price: 239,
              category: "Fast Food",
              type: "Veg",
              description: "Marinated tandoori paneer slices with mint mayo and crunchy veggies",
              image: "https://images.unsplash.com/photo-1554998171-89445e31c52b?w=500&auto=format&fit=crop&q=60",
            },
          ],
        },
      ];
      brands = await Brand.insertMany(seedBrands);
    }
    return res.status(200).json({ success: true, brands });
  } catch (error) {
    console.error("Get brands error:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch brands" });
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
      categories,
      items,
    } = req.body;

    const franchiseRequested = isFranchise === true || isFranchise === "true";
    let masterBrand = null;

    if (franchiseRequested) {
      if (!brandId) {
        return res.status(400).json({
          success: false,
          message: "Please select a Brand to register as a franchise outlet",
        });
      }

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
    }

    const shopFinalName = masterBrand ? masterBrand.name : name;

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
    }

    const parsedScheduleForLater =
      typeof scheduleForLater === "boolean"
        ? scheduleForLater
        : scheduleForLater === "true";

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
        brand: masterBrand ? masterBrand._id : null,
        isFranchise: Boolean(masterBrand),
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
          description || masterBrand?.description || sourceShop?.description || "",
        rating: Number(rating) || 4.8,
        totalReviews: Number(totalReviews) || (masterBrand ? 250 : 0),
        deliveryTime: Number(deliveryTime) || sourceShop?.deliveryTime || 30,
        deliveryFee: Number(deliveryFee) || sourceShop?.deliveryFee || 0,
        isOpen: typeof isOpen === "boolean" ? isOpen : isOpen !== "false",
        openTime: openTime || sourceShop?.openTime || "09:00",
        closeTime: closeTime || sourceShop?.closeTime || "22:00",
        scheduleForLater: parsedScheduleForLater,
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
            : sourceShop?.categories?.length && (!categories || categories.length === 0)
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
          rating: 4.8,
          totalReviews: 120,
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

    let currentShop = null;
    if (shopId) {
      currentShop = shops.find((s) => s._id.toString() === shopId.toString());
    }
    if (!currentShop && shops.length > 0) {
      currentShop = shops[0];
    }

    return res.status(200).json({
      success: true,
      shop: currentShop || null,
      shops: shops || [],
      totalShops: shops.length,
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
    })
      .populate("owner")
      .populate("brand")
      .populate("items");

    return res.status(200).json({
      success: true,
      shops,
    });
  } catch (error) {
    console.error("Create/edit shop error:", error);

    return res.status(500).json({
      success: false,
      message: "Server Error",
    });
  }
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

    const orders = await Order.find({
      "shopOrders.shop": shop._id,
    })
      .populate("user", "fullName email mobile")
      .sort({ createdAt: -1 });

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    let grossRevenue = 0;
    let netEarnings = 0;
    let totalCommission = 0;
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
      const shopOrder = order.shopOrders.find(
        (so) => so.shop?.toString() === shop._id.toString()
      );
      if (!shopOrder) return;

      const subtotal = Number(shopOrder.subtotal || 0);
      const isDelivered = shopOrder.status === "delivered";
      const isPending = ["pending", "accepted", "preparing", "processing", "out for delivery"].includes(shopOrder.status);

      const commission = Math.round(subtotal * 0.10);
      const orderNet = subtotal - commission;
      const orderDate = new Date(shopOrder.deliveredAt || shopOrder.updatedAt || order.createdAt);

      if (isDelivered) {
        deliveredOrdersCount++;
        grossRevenue += subtotal;
        netEarnings += orderNet;
        totalCommission += commission;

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
          dailyMap[dateKey].revenue += subtotal;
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
          grossAmount: subtotal,
          subtotal: subtotal,
          platformFee: commission,
          commission: commission,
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

    const topSellingDishes = Object.values(dishSalesMap)
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5);

    const last7Days = Object.values(dailyMap);
    const aov = deliveredOrdersCount > 0 ? Math.round(grossRevenue / deliveredOrdersCount) : 0;

    const summary = {
      grossRevenue,
      netEarnings,
      totalCommission,
      todayEarnings,
      todayOrdersCount,
      weekEarnings,
      monthEarnings,
      deliveredOrdersCount,
      pendingEarnings,
      onlineEarnings,
      codEarnings,
      aov,
    };

    return res.status(200).json({
      success: true,
      shop: {
        _id: shop._id,
        name: shop.name,
        city: shop.city,
        address: shop.address,
        image: shop.image,
        openTime: shop.openTime,
        closeTime: shop.closeTime,
        scheduleForLater: shop.scheduleForLater,
      },
      summary,
      earnings: summary,
      last7Days,
      dailyBreakdown: last7Days,
      topSellingDishes,
      topDishes: topSellingDishes,
      recentOrders: fulfilledOrdersList.slice(0, 15),
    });
  } catch (error) {
    console.error("Get Shop Earnings Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to calculate earnings: " + error.message,
    });
  }
};

export const toggleShopStatus = async (req, res) => {
  try {
    const { shopId, isOpen, rushMode, deliveryTime } = req.body;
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
    if (deliveryTime != null) {
      shop.deliveryTime = Number(deliveryTime);
    }

    await shop.save();

    const io = req.app.get("io");
    if (io) {
      io.emit("shop-status-updated", {
        shopId: shop._id.toString(),
        isOpen: shop.isOpen,
        rushMode: shop.rushMode,
        name: shop.name,
      });
    }

    return res.status(200).json({
      success: true,
      message: `Restaurant is now ${shop.isOpen ? "ONLINE (Accepting Orders)" : "OFFLINE (Store Closed)"}`,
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
