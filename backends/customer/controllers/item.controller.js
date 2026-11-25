import Item from "../models/item.model.js";
import Shop from "../models/shop.model.js";
import uploadOnCloudinary from "../utils/cloudinary.js";

export const addItem = async (req, res) => {
  try {
    const {
      name,
      description,
      price,
      originalPrice,
      category,
      type,
      isAvailable,
      isFeatured,
      rating,
      totalReviews,
      preparationTime,
      hasPackingFee,
      gst,
    } = req.body;
    if (!name || !price || !category || !type) {
      return res.status(400).json({
        success: false,
        message: "Please fill all required fields",
      });
    }

    const targetShopId = req.body.shop || req.body.shopId;
    let shop = null;
    if (targetShopId) {
      shop = await Shop.findOne({
        _id: targetShopId,
        owner: req.userId,
      });
    }
    if (!shop) {
      shop = await Shop.findOne({
        owner: req.userId,
      });
    }
    if (!shop) {
      return res.status(404).json({
        success: false,
        message: "Shop not found",
      });
    }
    let imageUrl = "";
    if (req.file) {
      const uploadedImage = await uploadOnCloudinary(req.file.path);

      imageUrl = uploadedImage;
    }
    if (!imageUrl) {
      return res.status(500).json({
        success: false,
        message: "Image upload failed",
      });
    }
    const item = await Item.create({
      name,
      image: imageUrl,
      description,
      price,
      originalPrice,
      category,
      shop: shop._id,
      type,
      isAvailable,
      isFeatured,
      rating,
      totalReviews,
      preparationTime,
      hasPackingFee,
      gst,
    });

    shop.items.push(item._id);
    await shop.save();
    const updatedShop = await Shop.findById(shop._id).populate("items");

    return res.status(201).json({
      success: true,
      message: "Item added successfully",
      shop: updatedShop,
    });
  } catch (error) {
    console.error("Add item error:", error);

    return res.status(500).json({
      success: false,
      message: "Server Error",
    });
  }
};

export const editItem = async (req, res) => {
  try {
    const { itemId } = req.params;
    const {
      name,
      description,
      price,
      originalPrice,
      category,
      type,
      isAvailable,
      isFeatured,
      rating,
      totalReviews,
      preparationTime,
      hasPackingFee,
      gst,
    } = req.body;

    const item = await Item.findById(itemId);
    if (!item) {
      return res.status(404).json({
        success: false,
        message: "Item not found",
      });
    }
    const shop = await Shop.findOne({
      _id: item.shop,
      owner: req.userId,
    });
    if (!shop) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to edit this item",
      });
    }
    let imageUrl = item.image;
    if (req.file) {
      const uploadedImage = await uploadOnCloudinary(req.file.path);

      imageUrl = uploadedImage;
    }
    item.name = name || item.name;
    item.image = imageUrl || item.image;
    item.description = description || item.description;
    item.price = price || item.price;
    item.originalPrice = originalPrice || item.originalPrice;
    item.category = category || item.category;
    item.type = type || item.type;
    item.isAvailable =
      typeof isAvailable === "boolean" ? isAvailable : item.isAvailable;
    item.isFeatured =
      typeof isFeatured === "boolean" ? isFeatured : item.isFeatured;
    item.rating = rating || item.rating;
    item.totalReviews = totalReviews || item.totalReviews;
    item.preparationTime = preparationTime || item.preparationTime;
    item.hasPackingFee = hasPackingFee || item.hasPackingFee;
    item.gst = gst || item.gst;
    await item.save();
    await item.populate("shop");
    return res.status(200).json({
      success: true,
      message: "Item updated successfully",
      item,
    });
  } catch (error) {
    console.error("Add item error:", error);

    return res.status(500).json({
      success: false,
      message: "Server Error",
    });
  }
};

export const getSingleItem = async (req, res) => {
  try {
    const item = await Item.findById(req.params.itemId);
    if (!item) {
      return res.status(404).json({
        success: false,
        message: "Item not found",
      });
    }
    res.status(200).json({
      success: true,
      item,
    });
  } catch (error) {
    console.error("Add item error:", error);
    res.status(500).json({
      success: false,
      message: "Server Error",
    });
  }
};

export const deleteItem = async (req, res) => {
  try {
    const itemId = req.params.itemId;
    const item = await Item.findByIdAndDelete(itemId);
    if (!item) {
      return res.status(404).json({
        success: false,
        message: "Item not found",
      });
    }
    const shop = await Shop.findOne({
      _id: item.shop,
      owner: req.userId,
    });
    if (!shop) {
      return res.status(404).json({
        success: false,
        message: "Shop not found or unauthorized",
      });
    }
    shop.items = shop.items.filter((i) => i.toString() !== item._id.toString());
    await shop.save();
    await shop.populate({
      path: "items",
      options: {
        sort: { createdAt: -1 },
      },
    });
    return res.status(200).json({
      success: true,
      message: "Item deleted successfully",
      shop,
    });
  } catch (error) {
    console.error("Add item error:", error);
    return res.status(500).json({
      success: false,
      message: `Delete item error: ${error.message}`,
    });
  }
};

export const getItemByCity = async (req, res) => {
  try {
    const allItems = await Item.find().populate("shop");
    const items = allItems.filter(
      (item) =>
        item.shop &&
        !["draft", "under_review", "rejected"].includes(item.shop.onboardingStatus)
    );

    return res.status(200).json({
      success: true,
      message: "Items fetched successfully.",
      total: items.length,
      items,
    });
  } catch (error) {
    console.error("Get Item Error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error.",
      total: 0,
      items: [],
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

export const globalSearch = async (req, res) => {
  try {
    const { q, city, lat, lng } = req.query;
    if (!q?.trim()) {
      return res.json({
        success: true,
        restaurants: [],
        items: [],
        categories: [],
      });
    }
    const userLat = Number(lat);
    const userLng = Number(lng);
    if (!Number.isFinite(userLat) || !Number.isFinite(userLng)) {
      return res.status(400).json({
        success: false,
        message: "Valid location coordinates are required",
      });
    }
    const regex = new RegExp(q.trim(), "i");
    const parseTimeToMinutes = (timeStr = "09:00") => {
      if (!timeStr) return 540;
      const isPM = /pm/i.test(timeStr);
      const isAM = /am/i.test(timeStr);
      const clean = timeStr.replace(/(am|pm)/i, "").trim();
      const parts = clean.split(":").map(Number);
      let h = parts[0] || 0;
      const m = parts[1] || 0;
      if (isPM && h < 12) h += 12;
      if (isAM && h === 12) h = 0;
      return h * 60 + m;
    };

    const isShopCurrentlyOpen = (shop) => {
      if (!shop || shop.isOpen === false) return false;
      const openMins = parseTimeToMinutes(shop.openTime || "09:00");
      const closeMins = parseTimeToMinutes(shop.closeTime || "22:00");
      const now = new Date();
      const currentMins = now.getHours() * 60 + now.getMinutes();
      if (openMins < closeMins) {
        return currentMins >= openMins && currentMins < closeMins;
      } else {
        return currentMins >= openMins || currentMins < closeMins;
      }
    };

    const calculateDistance = (lat1, lon1, lat2, lon2) => {
      const R = 6371;
      const dLat = ((lat2 - lat1) * Math.PI) / 180;
      const dLon = ((lon2 - lon1) * Math.PI) / 180;
      const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos((lat1 * Math.PI) / 180) *
          Math.cos((lat2 * Math.PI) / 180) *
          Math.sin(dLon / 2) ** 2;
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      return R * c;
    };
    const restaurantMatches = await Shop.find({
      onboardingStatus: { $nin: ["draft", "under_review", "rejected"] },
      ...(city?.trim()
        ? {
            city: {
              $regex: `^${city.trim()}$`,
              $options: "i",
            },
          }
        : {}),

      $or: [{ name: regex }, { description: regex }, { category: regex }],
    }).lean();

    const restaurants = restaurantMatches
      .map((shop) => {
        let shopLat;
        let shopLng;
        if (
          Array.isArray(shop?.location?.coordinates) &&
          shop.location.coordinates.length >= 2
        ) {
          shopLng = Number(shop.location.coordinates[0]);
          shopLat = Number(shop.location.coordinates[1]);
        } else {
          shopLat = Number(shop?.location?.latitude ?? shop?.location?.lat);

          shopLng = Number(shop?.location?.longitude ?? shop?.location?.lng);
        }

        if (!Number.isFinite(shopLat) || !Number.isFinite(shopLng)) {
          return null;
        }

        const distance = calculateDistance(userLat, userLng, shopLat, shopLng);

        return {
          ...shop,
          distance: Number(distance.toFixed(1)),
        };
      })
      .filter(Boolean)
      .filter((shop) => shop.distance <= 7)
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 8);
    const itemMatches = await Item.find({
      $or: [{ name: regex }, { description: regex }, { category: regex }],
    })
      .populate("shop", "name image description location city isOpen openTime closeTime onboardingStatus")
      .lean();

    const items = itemMatches
      .map((item) => {
        const shop = item.shop;
        if (!shop) return null;
        if (["draft", "under_review", "rejected"].includes(shop.onboardingStatus)) {
          return null;
        }
        if (!isShopCurrentlyOpen(shop)) {
          return null;
        }
        if (
          city?.trim() &&
          shop.city?.trim().toLowerCase() !== city.trim().toLowerCase()
        ) {
          return null;
        }
        let shopLat;
        let shopLng;
        if (
          Array.isArray(shop?.location?.coordinates) &&
          shop.location.coordinates.length >= 2
        ) {
          shopLng = Number(shop.location.coordinates[0]);
          shopLat = Number(shop.location.coordinates[1]);
        } else {
          shopLat = Number(shop?.location?.latitude ?? shop?.location?.lat);
          shopLng = Number(shop?.location?.longitude ?? shop?.location?.lng);
        }

        if (!Number.isFinite(shopLat) || !Number.isFinite(shopLng)) {
          return null;
        }

        const distance = calculateDistance(userLat, userLng, shopLat, shopLng);

        return {
          ...item,
          distance: Number(distance.toFixed(1)),
        };
      })
      .filter(Boolean)
      .filter((item) => item.distance <= 7)
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 15);
    const categories = [
      ...new Set(items.map((item) => item.category).filter(Boolean)),
    ];

    return res.status(200).json({
      success: true,
      restaurants,
      items,
      categories,
    });
  } catch (error) {
    console.error("Global search error:", error);

    return res.status(500).json({
      success: false,
      message: "Search failed",
    });
  }
};

export const toggleItemAvailability = async (req, res) => {
  try {
    const { itemId } = req.params;
    const { isAvailable } = req.body;

    const item = await Item.findById(itemId);
    if (!item) {
      return res.status(404).json({
        success: false,
        message: "Item not found",
      });
    }

    const shop = await Shop.findOne({
      _id: item.shop,
      owner: req.userId || req.user?._id,
    });

    if (!shop) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to update this item",
      });
    }

    item.isAvailable =
      typeof isAvailable === "boolean" ? isAvailable : !item.isAvailable;
    await item.save();

    const updatedShop = await Shop.findById(shop._id).populate("items");

    const io = req.app.get("io");
    if (io) {
      io.emit("item-availability-updated", {
        itemId: item._id,
        shopId: shop._id,
        isAvailable: item.isAvailable,
      });
    }

    return res.status(200).json({
      success: true,
      message: `${item.name} is now ${item.isAvailable ? "In Stock (Available)" : "Out of Stock (Sold Out)"}`,
      item,
      shop: updatedShop,
    });
  } catch (error) {
    console.error("Toggle item availability error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to update item availability",
    });
  }
};
