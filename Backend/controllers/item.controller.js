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
            gst
        } = req.body;
        if (
            !name ||
            !price ||
            !category ||
            !type
        ) {
            return res.status(400).json({
                success: false,
                message: "Please fill all required fields",
            });
        }

        // Find shop of logged-in owner
        const shop = await Shop.findOne({
            owner: req.userId,
        });
        if (!shop) {
            return res.status(404).json({
                success: false,
                message: "Shop not found",
            });
        }
        let imageUrl = "";
        if (req.file) {
            const uploadedImage =
                await uploadOnCloudinary(req.file.path);

            imageUrl = uploadedImage;
        }
        if (!imageUrl) {
            return res.status(500).json({
                success: false,
                message: "Image upload failed",
            });
        }

        // Create item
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
            gst
        });

        shop.items.push(item._id);

        await shop.save();

        const updatedShop = await Shop.findById(shop._id)
            .populate("items");

        return res.status(201).json({
            success: true,
            message: "Item added successfully",
            shop: updatedShop,
        });
    } catch (error) {
        console.log(error);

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
            gst
        } = req.body;

        const item = await Item.findById(itemId);
        if (!item) {
            return res.status(404).json({
                success: false,
                message: "Item not found",
            });
        }
        const shop = await Shop.findOne({
            owner: req.userId,
        });
        if (!shop) {
            return res.status(404).json({
                success: false,
                message: "Shop not found",
            });
        }

        // Security check
        if (
            item.shop.toString() !==
            shop._id.toString()
        ) {
            return res.status(403).json({
                success: false,
                message:
                    "You are not authorized to edit this item",
            });
        }

        // Existing image
        let imageUrl = item.image;
        // Upload new image
        if (req.file) {
            const uploadedImage =
                await uploadOnCloudinary(req.file.path);

            imageUrl = uploadedImage;
        }
        // Update item
        item.name = name || item.name;
        item.image = imageUrl || item.image;
        item.description = description || item.description;
        item.price = price || item.price;
        item.originalPrice = originalPrice || item.originalPrice;
        item.category = category || item.category;
        item.type = type || item.type;
        item.isAvailable = typeof isAvailable === "boolean" ? isAvailable : item.isAvailable;
        item.isFeatured = typeof isFeatured === "boolean" ? isFeatured : item.isFeatured;
        item.rating = rating || item.rating;
        item.totalReviews = totalReviews || item.totalReviews;
        item.preparationTime = preparationTime || item.preparationTime;
        item.hasPackingFee = hasPackingFee || item.hasPackingFee;
        item.gst = gst || item.gst;

        // Save updated item
        await item.save();
        await item.populate("shop");
        return res.status(200).json({
            success: true,
            message: "Item updated successfully",
            item,
        });
    } catch (error) {
        console.log(error);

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
        console.log(error);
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
            owner: req.userId,
        });
        if (!shop) {
            return res.status(404).json({
                success: false,
                message: "Shop not found",
            });
        }
        shop.items = shop.items.filter(
            (i) => i.toString() !== item._id.toString()
        );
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
        console.log(error);
        return res.status(500).json({
            success: false,
            message: `Delete item error: ${error.message}`,
        });
    }
};

export const getItemByCity = async (req, res) => {
    try {
        const items = await Item.find().populate("shop");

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
            error:
                process.env.NODE_ENV === "development"
                    ? error.message
                    : undefined,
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
        if (
            !Number.isFinite(userLat) ||
            !Number.isFinite(userLng)
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid location coordinates are required",
            });
        }
        const regex = new RegExp(q.trim(), "i");
        const calculateDistance = (
            lat1,
            lon1,
            lat2,
            lon2
        ) => {
            const R = 6371;

            const dLat = ((lat2 - lat1) * Math.PI) / 180;
            const dLon = ((lon2 - lon1) * Math.PI) / 180;

            const a =
                Math.sin(dLat / 2) ** 2 +
                Math.cos((lat1 * Math.PI) / 180) *
                Math.cos((lat2 * Math.PI) / 180) *
                Math.sin(dLon / 2) ** 2;

            const c =
                2 * Math.atan2(
                    Math.sqrt(a),
                    Math.sqrt(1 - a)
                );

            return R * c;
        };
        const restaurantMatches = await Shop.find({
            isOpen: true,

            ...(city?.trim()
                ? {
                    city: {
                        $regex: `^${city.trim()}$`,
                        $options: "i",
                    },
                }
                : {}),

            $or: [
                { name: regex },
                { description: regex },
                { category: regex },
            ],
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
                    // fallback for latitude/longitude structure
                    shopLat = Number(
                        shop?.location?.latitude ??
                        shop?.location?.lat
                    );

                    shopLng = Number(
                        shop?.location?.longitude ??
                        shop?.location?.lng
                    );
                }

                if (
                    !Number.isFinite(shopLat) ||
                    !Number.isFinite(shopLng)
                ) {
                    console.log(
                        "Invalid shop coordinates:",
                        shop.name,
                        shop.location
                    );

                    return null;
                }

                const distance = calculateDistance(
                    userLat,
                    userLng,
                    shopLat,
                    shopLng
                );

                console.log(
                    `SEARCH: ${shop.name}`,
                    "User:",
                    userLat,
                    userLng,
                    "Shop:",
                    shopLat,
                    shopLng,
                    "Distance:",
                    distance
                );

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
            $or: [
                { name: regex },
                { description: regex },
                { category: regex },
            ],
        })
            .populate("shop", "name image description location city isOpen")
            .lean();
            
        const items = itemMatches
            .map((item) => {
                const shop = item.shop;

                if (!shop) return null;

                // Don't show food from closed restaurant
                if (shop.isOpen !== true) {
                    return null;
                }

                // Don't show food from another city
                if (
                    city?.trim() &&
                    shop.city?.trim().toLowerCase() !==
                    city.trim().toLowerCase()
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
                    shopLat = Number(
                        shop?.location?.latitude ??
                        shop?.location?.lat
                    );

                    shopLng = Number(
                        shop?.location?.longitude ??
                        shop?.location?.lng
                    );
                }

                if (
                    !Number.isFinite(shopLat) ||
                    !Number.isFinite(shopLng)
                ) {
                    return null;
                }

                const distance = calculateDistance(
                    userLat,
                    userLng,
                    shopLat,
                    shopLng
                );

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
            ...new Set(
                items
                    .map((item) => item.category)
                    .filter(Boolean)
            ),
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