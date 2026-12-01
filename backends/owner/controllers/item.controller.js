import Item from "../models/item.model.js";
import Shop from "../models/shop.model.js";
import uploadOnCloudinary from "../utils/cloudinary.js";
import {
  emitItemStockUpdates,
  formatItemStockPayload,
  getTodayISTDateStr,
  parseDailyQuantityInput,
  syncDailyStockForItems,
} from "../../../shared/utils/itemStock.js";

const parsePackingChargeFields = (body = {}, existingItem = null) => {
  const rawHas = body.hasPackingFee;
  let hasPackingFee = existingItem ? Boolean(existingItem.hasPackingFee) : false;
  if (rawHas !== undefined) {
    hasPackingFee = rawHas === true || rawHas === "true" || rawHas === 1 || rawHas === "1";
  }

  if (!hasPackingFee) {
    return { hasPackingFee: false, packingFee: 0 };
  }

  const rawFee = body.packingFee;
  if (rawFee !== undefined && String(rawFee).trim() !== "") {
    const num = Number(rawFee);
    if (!Number.isFinite(num) || num < 0) {
      return { error: "Packaging charge amount must be a valid non-negative number." };
    }
    if (num === 0) {
      return { hasPackingFee: false, packingFee: 0 };
    }
    return { hasPackingFee: true, packingFee: Math.round(num * 100) / 100 };
  }

  const fallbackFee =
    existingItem && Number(existingItem.packingFee) > 0
      ? Number(existingItem.packingFee)
      : 10;
  return { hasPackingFee: true, packingFee: fallbackFee };
};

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
      gst,
      dailyQuantity,
    } = req.body;
    if (!name || !price || !category || !type) {
      return res.status(400).json({
        success: false,
        message: "Please fill all required fields",
      });
    }

    const packing = parsePackingChargeFields(req.body);
    if (packing.error) {
      return res.status(400).json({
        success: false,
        message: packing.error,
      });
    }

    const parsedDaily = parseDailyQuantityInput(dailyQuantity);
    if (parsedDaily.error) {
      return res.status(400).json({
        success: false,
        message: parsedDaily.error,
      });
    }
    const resolvedDailyQty =
      parsedDaily.provided && parsedDaily.value !== undefined
        ? parsedDaily.value
        : null;
    const resolvedRemainingQty = resolvedDailyQty;
    const resolvedResetDate =
      resolvedDailyQty !== null ? getTodayISTDateStr() : "";
    const resolvedAutoOutOfStock = resolvedDailyQty === 0;
    const resolvedIsAvailable = resolvedDailyQty === 0 ? false : isAvailable;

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
      isAvailable: resolvedIsAvailable,
      isFeatured,
      rating,
      totalReviews,
      preparationTime,
      hasPackingFee: packing.hasPackingFee,
      packingFee: packing.packingFee,
      gst: gst !== undefined && gst !== "" ? Math.max(0, Number(gst) || 0) : 0,
      dailyQuantity: resolvedDailyQty,
      remainingQuantity: resolvedRemainingQty,
      lastQuantityResetDate: resolvedResetDate,
      autoOutOfStock: resolvedAutoOutOfStock,
    });

    shop.items.push(item._id);
    await shop.save();
    const updatedShop = await Shop.findById(shop._id).populate("items");
    await syncDailyStockForItems(Item, updatedShop?.items || []);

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
      dailyQuantity,
      remainingQuantity,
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

    const packing = parsePackingChargeFields(req.body, item);
    if (packing.error) {
      return res.status(400).json({
        success: false,
        message: packing.error,
      });
    }

    await syncDailyStockForItems(Item, [item]);
    const prevAvailable = item.isAvailable !== false;

    const parsedDaily = parseDailyQuantityInput(dailyQuantity);
    if (parsedDaily.error) {
      return res.status(400).json({
        success: false,
        message: parsedDaily.error,
      });
    }

    const parsedRemaining = parseDailyQuantityInput(remainingQuantity);
    if (parsedRemaining.error) {
      return res.status(400).json({
        success: false,
        message: parsedRemaining.error,
      });
    }

    let imageUrl = item.image;
    if (req.file) {
      const uploadedImage = await uploadOnCloudinary(req.file.path);

      imageUrl = uploadedImage;
    }
    item.name = name || item.name;
    item.image = imageUrl || item.image;
    item.description = description !== undefined ? description : item.description;
    item.price = price || item.price;
    item.originalPrice = originalPrice !== undefined && originalPrice !== "" ? originalPrice : item.originalPrice;
    item.category = category || item.category;
    item.type = type || item.type;
    item.isAvailable =
      typeof isAvailable === "boolean" ? isAvailable : item.isAvailable;
    item.isFeatured =
      typeof isFeatured === "boolean" ? isFeatured : item.isFeatured;
    item.rating = rating || item.rating;
    item.totalReviews = totalReviews || item.totalReviews;
    item.preparationTime = preparationTime || item.preparationTime;
    item.hasPackingFee = packing.hasPackingFee;
    item.packingFee = packing.packingFee;
    if (gst !== undefined) {
      item.gst = gst === "" ? 0 : Math.max(0, Number(gst) || 0);
    }

    if (parsedDaily.provided) {
      if (parsedDaily.value === null) {
        item.dailyQuantity = null;
        item.remainingQuantity = null;
        item.lastQuantityResetDate = "";
        if (item.autoOutOfStock) {
          item.isAvailable = true;
          item.autoOutOfStock = false;
        }
      } else {
        const prevDaily = item.dailyQuantity;
        const newDaily = parsedDaily.value;
        item.dailyQuantity = newDaily;
        item.lastQuantityResetDate = getTodayISTDateStr();

        if (parsedRemaining.provided && parsedRemaining.value !== null) {
          item.remainingQuantity = Math.min(newDaily, parsedRemaining.value);
        } else if (prevDaily === null || prevDaily === undefined) {
          item.remainingQuantity = newDaily;
        } else {
          const delta = newDaily - Number(prevDaily);
          const currentRem = Number(item.remainingQuantity ?? newDaily);
          item.remainingQuantity = Math.max(
            0,
            Math.min(newDaily, currentRem + delta),
          );
        }

        if (item.remainingQuantity <= 0) {
          item.remainingQuantity = 0;
          item.isAvailable = false;
          item.autoOutOfStock = true;
        } else if (item.autoOutOfStock) {
          item.isAvailable = true;
          item.autoOutOfStock = false;
        }
      }
    } else if (
      parsedRemaining.provided &&
      parsedRemaining.value !== null &&
      item.dailyQuantity !== null &&
      item.dailyQuantity !== undefined
    ) {
      item.remainingQuantity = Math.min(
        item.dailyQuantity,
        parsedRemaining.value,
      );
      item.lastQuantityResetDate = getTodayISTDateStr();
      if (item.remainingQuantity <= 0) {
        item.remainingQuantity = 0;
        item.isAvailable = false;
        item.autoOutOfStock = true;
      } else if (item.autoOutOfStock) {
        item.isAvailable = true;
        item.autoOutOfStock = false;
      }
    }

    await item.save();
    await item.populate("shop");

    const io = req.app.get("io");
    emitItemStockUpdates(io, [
      formatItemStockPayload(
        item,
        prevAvailable !== (item.isAvailable !== false),
      ),
    ]);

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
    await syncDailyStockForItems(Item, [item]);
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
        !["draft", "under_review", "rejected"].includes(
          item.shop.onboardingStatus,
        ),
    );
    await syncDailyStockForItems(Item, items);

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
      .populate(
        "shop",
        "name image description location city isOpen openTime closeTime onboardingStatus",
      )
      .lean();

    const items = itemMatches
      .map((item) => {
        const shop = item.shop;
        if (!shop) return null;
        if (
          ["draft", "under_review", "rejected"].includes(shop.onboardingStatus)
        ) {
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

    await syncDailyStockForItems(Item, items);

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

    await syncDailyStockForItems(Item, [item]);

    const nextAvailable =
      typeof isAvailable === "boolean" ? isAvailable : !item.isAvailable;
    item.isAvailable = nextAvailable;
    item.autoOutOfStock = false;

    if (
      nextAvailable === true &&
      item.dailyQuantity !== null &&
      item.dailyQuantity !== undefined &&
      item.dailyQuantity > 0 &&
      (item.remainingQuantity === null ||
        item.remainingQuantity === undefined ||
        item.remainingQuantity <= 0)
    ) {
      item.remainingQuantity = item.dailyQuantity;
      item.lastQuantityResetDate = getTodayISTDateStr();
    }

    await item.save();

    const updatedShop = await Shop.findById(shop._id).populate("items");
    await syncDailyStockForItems(Item, updatedShop?.items || []);

    const io = req.app.get("io");
    if (io) {
      const payload = formatItemStockPayload(item, true);
      io.emit("item-stock-updated", payload);
      io.emit("item-availability-updated", payload);
    }

    return res.status(200).json({
      success: true,
      message: `${item.name} is now ${item.isAvailable ? "In Stock (Available)" : "Out of Stock (Out of Stock)"}`,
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
