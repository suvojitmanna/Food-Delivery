import Shop from "../models/shop.model.js";
import Order from "../models/order.model.js";
import Item from "../models/item.model.js";
import Brand from "../models/brand.model.js";
import User from "../models/user.model.js";
import Payout from "../models/payout.model.js";
import PlatformSettings from "../models/platformSettings.model.js";
import Coupon from "../models/coupon.model.js";
import "../models/address.model.js";
import uploadOnCloudinary from "../utils/cloudinary.js";
import { sendBusinessEmailOtp } from "../utils/mail.js";
import { syncDailyStockForShops } from "../utils/itemStock.js";
import { resolveOrderSettlement } from "../utils/moneyDistribution.js";
import { getGlobalPlatformSettings } from "../utils/platformSettings.js";
import { attachActiveCouponsToShops } from "../utils/couponUtils.js";
import {
  escapeRegex,
  generateNumericOtp,
  isValidObjectId,
  timingSafeEqualStr,
} from "../utils/cryptoUtils.js";
import { USER_PUBLIC_FIELDS, sanitizeUser } from "../utils/sanitize.js";
import { withResourceLock } from "../utils/asyncLock.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const buildVerifiedEmailSet = (user, existingShop = null) => {
  const verified = new Set();
  if (user?.email && user?.isEmailVerified !== false) {
    verified.add(user.email.trim().toLowerCase());
  }
  (user?.verifiedBusinessEmails || []).forEach((email) => {
    if (email) verified.add(String(email).trim().toLowerCase());
  });
  if (
    existingShop?.ownerContact?.email &&
    existingShop?.ownerContact?.emailVerified !== false
  ) {
    verified.add(existingShop.ownerContact.email.trim().toLowerCase());
  }
  (existingShop?.ownerContact?.extraEmails || []).forEach((entry) => {
    if (entry?.email && entry?.verified !== false) {
      verified.add(String(entry.email).trim().toLowerCase());
    }
  });
  return verified;
};

const resolveVerifiedOwnerContact = (
  parsedContact,
  user,
  existingShop = null,
) => {
  const verifiedSet = buildVerifiedEmailSet(user, existingShop);
  const nextName =
    parsedContact?.name?.trim() ??
    existingShop?.ownerContact?.name ??
    user?.fullName ??
    "";
  const nextPhone =
    parsedContact?.phone?.trim() ??
    existingShop?.ownerContact?.phone ??
    user?.mobile ??
    "";
  const rawEmail = (
    parsedContact?.email ??
    existingShop?.ownerContact?.email ??
    user?.email ??
    ""
  )
    .trim()
    .toLowerCase();

  if (rawEmail && !verifiedSet.has(rawEmail)) {
    return {
      error: `Business email "${rawEmail}" must be verified via OTP before saving.`,
    };
  }

  const incomingExtras = Array.isArray(parsedContact?.extraEmails)
    ? parsedContact.extraEmails
    : existingShop?.ownerContact?.extraEmails || [];

  const seenExtras = new Set();
  const resolvedExtras = [];
  for (const item of incomingExtras) {
    const emailStr = (typeof item === "string" ? item : item?.email || "")
      .trim()
      .toLowerCase();
    if (!emailStr || emailStr === rawEmail || seenExtras.has(emailStr))
      continue;
    if (!verifiedSet.has(emailStr)) {
      return {
        error: `Extra business email "${emailStr}" must be verified via OTP before adding.`,
      };
    }
    seenExtras.add(emailStr);
    resolvedExtras.push({
      email: emailStr,
      verified: true,
      addedAt: item?.addedAt ? new Date(item.addedAt) : new Date(),
    });
  }

  return {
    ownerContact: {
      name: nextName,
      phone: nextPhone,
      email: rawEmail,
      emailVerified: Boolean(rawEmail && verifiedSet.has(rawEmail)),
      extraEmails: resolvedExtras,
    },
  };
};

const DOCUMENT_FIELD_NAMES = [
  "menuImage",
  "fssaiDoc",
  "panDoc",
  "gstDoc",
  "bankDoc",
];

const parseListField = (value, fallback = []) => {
  if (Array.isArray(value)) {
    return value.map((v) => String(v).trim()).filter(Boolean);
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return fallback;
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.map((v) => String(v).trim()).filter(Boolean);
      }
    } catch {
      return trimmed
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
    }
    return trimmed
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return fallback;
};

const parseJsonObject = (value, fallback = null) => {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed;
      }
    } catch {
      return fallback;
    }
  }
  return fallback;
};

const parseJsonArray = (value) => {
  if (Array.isArray(value)) return value;
  if (typeof value === "string" && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
};

const parseBooleanField = (value, fallback = false) => {
  if (typeof value === "boolean") return value;
  if (value === "true") return true;
  if (value === "false") return false;
  return fallback;
};

const getUploadedFile = (req, fieldName) => {
  const fromFields = req.files?.[fieldName]?.[0];
  if (fromFields) return fromFields;
  if (fieldName === "image" && req.file) return req.file;
  return null;
};

const uploadDocumentFields = async (req, existingDocs = {}) => {
  const nextDocs = {
    menuImage: existingDocs?.menuImage || "",
    fssaiDoc: existingDocs?.fssaiDoc || "",
    panDoc: existingDocs?.panDoc || "",
    gstDoc: existingDocs?.gstDoc || "",
    bankDoc: existingDocs?.bankDoc || "",
  };

  for (const field of DOCUMENT_FIELD_NAMES) {
    const file = getUploadedFile(req, field);
    if (file?.path) {
      const uploadedUrl = await uploadOnCloudinary(file.path);
      if (uploadedUrl) {
        nextDocs[field] = uploadedUrl;
      }
    }
  }

  return nextDocs;
};

export const getBrands = async (req, res) => {
  try {
    const brands = await Brand.find({ verified: true })
      .select("-franchiseKey")
      .sort({ name: 1 });
    return res.status(200).json({ success: true, brands });
  } catch (error) {
    console.error("Get brands error:", error);
    return res
      .status(500)
      .json({ success: false, message: "Failed to fetch brands" });
  }
};

export const getAvailableShops = async (req, res) => {
  try {
    const search = (req.query.q || "").trim();
    const escapedSearch = escapeRegex(search);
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
      .select(
        "_id name outletName city state image description categories cuisines serviceType brand isFranchise",
      )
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
      fssaiExpiry,
      gstNumber,
      isGstRegistered,
      panNumber,
      panName,
      entityType,
      pincode,
      serviceType,
      cuisines,
      openDays,
      ownerContact,
      bankDetails,
      starterItems,
      contractAccepted,
      contractSignedBy,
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
      isGoldPartner,
      goldExtraDiscountPercent,
      goldExtraDiscountMaxCap,
      goldMinOrderValue,
      goldDineOutDiscountPercent,
      categories,
      items,
    } = req.body;

    if (shopId && !isValidObjectId(shopId)) {
      return res.status(400).json({ success: false, message: "Invalid shop ID" });
    }
    if (brandId && !isValidObjectId(brandId)) {
      return res.status(400).json({ success: false, message: "Invalid brand ID" });
    }
    if (sourceShopId && !isValidObjectId(sourceShopId)) {
      return res.status(400).json({ success: false, message: "Invalid source shop ID" });
    }
    if (copyMenuFromShopId && !isValidObjectId(copyMenuFromShopId)) {
      return res.status(400).json({ success: false, message: "Invalid menu source shop ID" });
    }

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
          !masterBrand.franchiseKey ||
          !timingSafeEqualStr(
            masterBrand.franchiseKey.toUpperCase().trim(),
            String(franchiseKey).toUpperCase().trim(),
          )
        ) {
          return res.status(400).json({
            success: false,
            message: `Invalid Franchise Authorization Key for ${masterBrand.name}. Please contact Vingo Partner Support for your authorized NOC key.`,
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
    const uploadedMainImage = getUploadedFile(req, "image");
    if (uploadedMainImage) {
      const uploadedImage = await uploadOnCloudinary(uploadedMainImage.path);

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

    const parsedScheduleForLater = parseBooleanField(scheduleForLater, true);
    const parsedIsCodEnabled = parseBooleanField(
      isCodEnabled,
      shop ? shop.isCodEnabled !== false : true,
    );
    const parsedServiceType = ["delivery", "dining", "both"].includes(
      serviceType,
    )
      ? serviceType
      : shop?.serviceType || "both";
    const parsedCuisines = parseListField(cuisines, null);
    const parsedOpenDays = parseListField(openDays, null);
    const parsedOwnerContact = parseJsonObject(ownerContact, null);
    const parsedBankDetails = parseJsonObject(bankDetails, null);
    const parsedIsGstRegistered = parseBooleanField(
      isGstRegistered,
      Boolean(gstNumber?.trim() || shop?.isGstRegistered),
    );
    const parsedContractAccepted = parseBooleanField(
      contractAccepted,
      Boolean(shop?.contractAccepted),
    );
    const parsedStarterItems = parseJsonArray(starterItems);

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

      const uploadedDocs = await uploadDocumentFields(req, {});
      const resolvedCuisines =
        parsedCuisines ??
        (franchiseSourceShop?.cuisines?.length
          ? franchiseSourceShop.cuisines
          : sourceShop?.cuisines?.length
            ? sourceShop.cuisines
            : []);

      const resolvedCategories = masterBrand?.defaultItems?.length
        ? [
            ...new Set(
              masterBrand.defaultItems.map((it) => it.category).filter(Boolean),
            ),
          ]
        : (parseListField(categories, null) ??
          (resolvedCuisines.length > 0
            ? resolvedCuisines
            : franchiseSourceShop?.categories?.length
              ? franchiseSourceShop.categories
              : sourceShop?.categories?.length
                ? sourceShop.categories
                : []));

      const contactCheck = resolveVerifiedOwnerContact(
        parsedOwnerContact,
        req.user,
        null,
      );
      if (contactCheck.error) {
        return res.status(400).json({
          success: false,
          message: contactCheck.error,
        });
      }

      shop = await Shop.create({
        name: shopFinalName,
        outletName: outletName || "",
        brand: masterBrand
          ? masterBrand._id
          : franchiseSourceShop?.brand || null,
        isFranchise: franchiseRequested || Boolean(masterBrand),
        fssaiNumber: (fssaiNumber || "").trim(),
        fssaiExpiry: (fssaiExpiry || "").trim(),
        gstNumber: parsedIsGstRegistered
          ? (gstNumber || "").trim().toUpperCase()
          : "",
        isGstRegistered: parsedIsGstRegistered,
        panNumber: (panNumber || "").trim().toUpperCase(),
        panName: (panName || "").trim(),
        entityType: (entityType || "Proprietorship / Individual").trim(),
        pincode: (pincode || "").trim(),
        serviceType: parsedServiceType,
        cuisines: resolvedCuisines,
        openDays: parsedOpenDays?.length
          ? parsedOpenDays
          : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
        ownerContact: contactCheck.ownerContact,
        bankDetails: {
          accountHolderName: parsedBankDetails?.accountHolderName?.trim() || "",
          accountNumber: parsedBankDetails?.accountNumber?.trim() || "",
          ifscCode: parsedBankDetails?.ifscCode?.trim().toUpperCase() || "",
          bankName: parsedBankDetails?.bankName?.trim() || "",
        },
        documents: uploadedDocs,
        contractAccepted: parsedContractAccepted,
        contractAcceptedAt: parsedContractAccepted ? new Date() : null,
        contractSignedBy: (
          contractSignedBy ||
          parsedOwnerContact?.name ||
          req.user?.fullName ||
          ""
        ).trim(),
        onboardingStatus: "under_review",
        verificationNote: "",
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
        isOpen: false,
        openTime: openTime || sourceShop?.openTime || "09:00",
        closeTime: closeTime || sourceShop?.closeTime || "22:00",
        scheduleForLater: parsedScheduleForLater,
        isCodEnabled: parsedIsCodEnabled,
        items: items || [],
        categories: resolvedCategories,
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
      } else if (parsedStarterItems.length > 0) {
        const validStarterDocs = parsedStarterItems
          .filter((item) => item?.name?.trim() && Number(item?.price) > 0)
          .map((item) => ({
            name: item.name.trim(),
            price: Number(item.price),
            category: item.category || "Fast Food",
            type: item.type === "Non-Veg" ? "Non-Veg" : "Veg",
            description: (item.description || "").trim(),
            image: item.image || imageUrl,
            shop: shop._id,
            isAvailable: true,
            rating: 0,
            totalReviews: 0,
          }));
        if (validStarterDocs.length > 0) {
          const insertedStarterItems = await Item.insertMany(validStarterDocs);
          shop.items = insertedStarterItems.map((it) => it._id);
          await shop.save();
        }
      }

      await shop.populate("owner", USER_PUBLIC_FIELDS);
      await shop.populate("brand", "-franchiseKey");
      await shop.populate("items");
      const allShops = await Shop.find({ owner: req.user._id })
        .populate("owner", USER_PUBLIC_FIELDS)
        .populate("brand", "-franchiseKey")
        .populate("items")
        .sort({ createdAt: -1 });

      return res.status(201).json({
        success: true,
        message: masterBrand
          ? `Authorized Franchise Outlet for "${masterBrand.name}" registered successfully!`
          : "Restaurant partner registered successfully!",
        shop,
        shops: allShops,
      });
    }

    const uploadedDocs = await uploadDocumentFields(req, shop.documents || {});

    shop.name = shopFinalName || shop.name;
    if (outletName !== undefined) shop.outletName = outletName;
    if (fssaiNumber !== undefined) shop.fssaiNumber = fssaiNumber.trim();
    if (fssaiExpiry !== undefined) shop.fssaiExpiry = fssaiExpiry.trim();
    if (isGstRegistered !== undefined)
      shop.isGstRegistered = parsedIsGstRegistered;
    if (gstNumber !== undefined) {
      shop.gstNumber = parsedIsGstRegistered
        ? gstNumber.trim().toUpperCase()
        : "";
    }
    if (panNumber !== undefined)
      shop.panNumber = panNumber.trim().toUpperCase();
    if (panName !== undefined) shop.panName = panName.trim();
    if (entityType !== undefined) shop.entityType = entityType.trim();
    if (pincode !== undefined) shop.pincode = pincode.trim();
    if (serviceType !== undefined) shop.serviceType = parsedServiceType;
    if (parsedCuisines !== null) shop.cuisines = parsedCuisines;
    if (parsedOpenDays !== null && parsedOpenDays.length > 0) {
      shop.openDays = parsedOpenDays;
    }
    if (parsedOwnerContact) {
      const contactCheck = resolveVerifiedOwnerContact(
        parsedOwnerContact,
        req.user,
        shop,
      );
      if (contactCheck.error) {
        return res.status(400).json({
          success: false,
          message: contactCheck.error,
        });
      }
      shop.ownerContact = contactCheck.ownerContact;
    }
    if (parsedBankDetails) {
      shop.bankDetails = {
        accountHolderName:
          parsedBankDetails.accountHolderName?.trim() ??
          shop.bankDetails?.accountHolderName ??
          "",
        accountNumber:
          parsedBankDetails.accountNumber?.trim() ??
          shop.bankDetails?.accountNumber ??
          "",
        ifscCode:
          parsedBankDetails.ifscCode?.trim().toUpperCase() ??
          shop.bankDetails?.ifscCode ??
          "",
        bankName:
          parsedBankDetails.bankName?.trim() ??
          shop.bankDetails?.bankName ??
          "",
      };
    }
    shop.documents = uploadedDocs;
    if (contractAccepted !== undefined) {
      shop.contractAccepted = parsedContractAccepted;
      if (parsedContractAccepted && !shop.contractAcceptedAt) {
        shop.contractAcceptedAt = new Date();
      }
    }
    if (contractSignedBy !== undefined) {
      shop.contractSignedBy = contractSignedBy.trim();
    }
    if (shop.onboardingStatus === "rejected") {
      shop.onboardingStatus = "under_review";
      shop.verificationNote = "";
    }

    const isShopVerified = !["draft", "under_review", "rejected"].includes(
      shop.onboardingStatus,
    );

    shop.image = imageUrl || shop.image;
    shop.city = city || shop.city;
    shop.state = state || shop.state;
    shop.address = address || shop.address;
    shop.location = {
      latitude: Number(latitude),
      longitude: Number(longitude),
    };
    shop.description =
      description !== undefined ? description : shop.description;
    shop.rating = rating !== undefined ? Number(rating) : shop.rating;
    shop.totalReviews =
      totalReviews !== undefined ? Number(totalReviews) : shop.totalReviews;
    shop.deliveryTime =
      deliveryTime !== undefined ? Number(deliveryTime) : shop.deliveryTime;
    shop.deliveryFee =
      deliveryFee !== undefined ? Number(deliveryFee) : shop.deliveryFee;
    shop.isOpen = isShopVerified
      ? typeof isOpen === "boolean"
        ? isOpen
        : isOpen !== undefined
          ? isOpen === "true"
          : shop.isOpen
      : false;
    if (openTime !== undefined) shop.openTime = openTime;
    if (closeTime !== undefined) shop.closeTime = closeTime;
    if (scheduleForLater !== undefined)
      shop.scheduleForLater = parsedScheduleForLater;
    if (isCodEnabled !== undefined) shop.isCodEnabled = parsedIsCodEnabled;
    if (isGoldPartner !== undefined) {
      shop.isGoldPartner = parseBooleanField(
        isGoldPartner,
        shop.isGoldPartner !== false,
      );
    }
    if (goldExtraDiscountPercent !== undefined) {
      shop.goldExtraDiscountPercent = Math.max(
        0,
        Math.min(30, Number(goldExtraDiscountPercent) || 0),
      );
    }
    if (goldExtraDiscountMaxCap !== undefined) {
      shop.goldExtraDiscountMaxCap = Math.max(
        0,
        Number(goldExtraDiscountMaxCap) || 0,
      );
    }
    if (goldMinOrderValue !== undefined) {
      shop.goldMinOrderValue = Math.max(0, Number(goldMinOrderValue) || 0);
    }
    if (goldDineOutDiscountPercent !== undefined) {
      shop.goldDineOutDiscountPercent = Math.max(
        0,
        Math.min(60, Number(goldDineOutDiscountPercent) || 0),
      );
    }
    shop.items = items || shop.items;
    const parsedCategories = parseListField(categories, null);
    if (parsedCategories !== null) {
      shop.categories = parsedCategories;
    } else if (
      parsedCuisines !== null &&
      (!shop.categories || shop.categories.length === 0)
    ) {
      shop.categories = parsedCuisines;
    }

    await shop.save();
    await shop.populate("owner", USER_PUBLIC_FIELDS);
    await shop.populate("brand", "-franchiseKey");
    await shop.populate("items");

    const io = req.app.get("io");
    if (io) {
      io.emit("shop-status-updated", {
        shopId: shop._id.toString(),
        isOpen: shop.isOpen,
        rushMode: shop.rushMode,
        isCodEnabled: shop.isCodEnabled !== false,
        isGoldPartner: shop.isGoldPartner !== false,
        goldExtraDiscountPercent: shop.goldExtraDiscountPercent ?? 10,
        goldExtraDiscountMaxCap: shop.goldExtraDiscountMaxCap ?? 100,
        goldMinOrderValue: shop.goldMinOrderValue ?? 199,
        goldDineOutDiscountPercent: shop.goldDineOutDiscountPercent ?? 25,
        name: shop.name,
      });
    }

    const allShops = await Shop.find({ owner: req.user._id })
      .populate("owner", USER_PUBLIC_FIELDS)
      .populate("brand", "-franchiseKey")
      .populate("items")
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

    if (shopId && !isValidObjectId(shopId)) {
      return res.status(400).json({ success: false, message: "Invalid shop ID" });
    }

    const shops = await Shop.find({
      owner: userId,
    })
      .populate("owner", USER_PUBLIC_FIELDS)
      .populate("brand", "-franchiseKey")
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
    if (!isValidObjectId(shopId)) {
      return res.status(400).json({ success: false, message: "Invalid shop ID" });
    }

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

    await Item.deleteMany({ shop: shop._id });

    const remainingShops = await Shop.find({ owner: req.user._id })
      .populate("owner", USER_PUBLIC_FIELDS)
      .populate("brand", "-franchiseKey")
      .populate("items")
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
    const cleanCity = (req.params.city || "").trim();
    if (!cleanCity) {
      return res.status(400).json({
        success: false,
        message: "City parameter is required",
      });
    }

    const shops = await Shop.find({
      city: { $regex: new RegExp(`^${escapeRegex(cleanCity)}$`, "i") },
      onboardingStatus: { $nin: ["draft", "under_review", "rejected"] },
    })
      .populate("owner", USER_PUBLIC_FIELDS)
      .populate("brand", "-franchiseKey")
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
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  );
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
  let totalOwnerGoldDiscounts = 0;
  let goldOrdersCount = 0;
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
    dailyMap[key] = {
      date: key,
      day: dayName,
      revenue: 0,
      earnings: 0,
      orders: 0,
    };
  }

  orders.forEach((order) => {
    const shopOrderIndex = order.shopOrders.findIndex(
      (so) => (so.shop?._id || so.shop)?.toString() === shop._id.toString(),
    );
    if (shopOrderIndex === -1) return;

    const shopOrder = order.shopOrders[shopOrderIndex];
    const { shopBreakdowns } = resolveOrderSettlement(order, {
      commissionRate: shop.commissionRate,
    });
    const split = shopBreakdowns[shopOrderIndex] || {};

    const subtotal = Number(split.itemTotal ?? shopOrder.subtotal ?? 0);
    const packingFee = Number(split.packingFee ?? shopOrder.packingFee ?? 0);
    const ownerGross = Number(split.ownerGross ?? subtotal + packingFee);
    const commission = Number(split.platformCommission ?? 0);
    const commissionGst = Number(split.commissionGst ?? 0);
    const pgFee = Number(split.pgFee ?? 0);
    const ownerCouponDiscount = Number(split.ownerCouponDiscount ?? 0);
    const ownerGoldDiscount = Number(
      split.ownerGoldDiscount ?? shopOrder.goldDiscount ?? 0,
    );
    const foodGst = Number(split.foodGst ?? shopOrder.gst ?? 0);
    const orderNet = Number(
      split.ownerNetPayout ?? ownerGross - commission - commissionGst - pgFee,
    );

    const isDelivered = shopOrder.status === "delivered";
    const isPending = [
      "pending",
      "placed",
      "accepted",
      "confirmed",
      "preparing",
      "processing",
      "ready",
      "picked",
      "out for delivery",
    ].includes(shopOrder.status);
    const orderDate = new Date(
      shopOrder.deliveredAt || shopOrder.updatedAt || order.createdAt,
    );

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
      totalOwnerGoldDiscounts += ownerGoldDiscount;
      if (order.isGoldOrder) goldOrdersCount += 1;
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
        ownerGoldDiscount,
        isGoldOrder: Boolean(order.isGoldOrder),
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
        deliveredAt:
          shopOrder.deliveredAt || shopOrder.updatedAt || order.createdAt,
      });
    } else if (isPending) {
      pendingEarnings += orderNet;
    }
  });

  const totalPaidOut = payouts.reduce(
    (sum, p) => sum + (Number(p.amount) || 0),
    0,
  );
  const availableBalance = Math.max(0, netEarnings - totalPaidOut);

  const topSellingDishes = Object.values(dishSalesMap)
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 5);

  const last7Days = Object.values(dailyMap);
  const aov =
    deliveredOrdersCount > 0
      ? Math.round(grossRevenue / deliveredOrdersCount)
      : 0;

  return {
    summary: {
      commissionRate: shop.commissionRate ?? 20,
      grossItemSales,
      totalPackingFees,
      grossRevenue,
      totalOwnerDiscounts,
      totalOwnerGoldDiscounts,
      goldOrdersCount,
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
    if (shopId && !isValidObjectId(shopId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid shop ID",
      });
    }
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
    if (shopId && !isValidObjectId(shopId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid shop ID",
      });
    }
    const shop = shopId
      ? await Shop.findOne({ _id: shopId, owner: req.user._id })
      : await Shop.findOne({ owner: req.user._id });

    if (!shop) {
      return res.status(404).json({
        success: false,
        message: "No restaurant found for this owner",
      });
    }

    if (!String(accountDetails || "").trim()) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid UPI ID or bank account.",
      });
    }

    return await withResourceLock(`shop-payout:${shop._id}`, async () => {
      const financials = await computeShopFinancials(shop);
      const available = financials.summary.availableBalance;
      const reqAmount =
        amount !== undefined && amount !== ""
          ? Math.round(Number(amount))
          : available;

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
    const {
      shopId,
      isOpen,
      rushMode,
      deliveryTime,
      isCodEnabled,
      isGoldPartner,
      goldExtraDiscountPercent,
      goldExtraDiscountMaxCap,
      goldMinOrderValue,
      goldDineOutDiscountPercent,
    } = req.body;
    const targetShopId = shopId || req.body._id;
    if (targetShopId && !isValidObjectId(targetShopId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid shop ID",
      });
    }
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
      if (
        isOpen === true &&
        ["draft", "under_review", "rejected"].includes(shop.onboardingStatus)
      ) {
        return res.status(403).json({
          success: false,
          message:
            shop.onboardingStatus === "rejected"
              ? "Your restaurant verification was rejected. Please update your details and resubmit for admin approval."
              : "Your restaurant is pending Vingo Admin verification and cannot go live yet.",
        });
      }
      shop.isOpen = isOpen;
    }
    if (typeof rushMode === "boolean") {
      shop.rushMode = rushMode;
    }
    if (typeof isCodEnabled === "boolean") {
      shop.isCodEnabled = isCodEnabled;
    }
    if (typeof isGoldPartner === "boolean") {
      shop.isGoldPartner = isGoldPartner;
    }
    if (goldExtraDiscountPercent !== undefined) {
      shop.goldExtraDiscountPercent = Math.max(
        0,
        Math.min(30, Number(goldExtraDiscountPercent) || 0),
      );
    }
    if (goldExtraDiscountMaxCap !== undefined) {
      shop.goldExtraDiscountMaxCap = Math.max(
        0,
        Number(goldExtraDiscountMaxCap) || 0,
      );
    }
    if (goldMinOrderValue !== undefined) {
      shop.goldMinOrderValue = Math.max(0, Number(goldMinOrderValue) || 0);
    }
    if (goldDineOutDiscountPercent !== undefined) {
      shop.goldDineOutDiscountPercent = Math.max(
        0,
        Math.min(60, Number(goldDineOutDiscountPercent) || 0),
      );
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
        isGoldPartner: shop.isGoldPartner !== false,
        goldExtraDiscountPercent: shop.goldExtraDiscountPercent ?? 10,
        goldExtraDiscountMaxCap: shop.goldExtraDiscountMaxCap ?? 100,
        goldMinOrderValue: shop.goldMinOrderValue ?? 199,
        goldDineOutDiscountPercent: shop.goldDineOutDiscountPercent ?? 25,
        name: shop.name,
      });
    }

    const isGoldUpdate =
      typeof isGoldPartner === "boolean" ||
      goldExtraDiscountPercent !== undefined ||
      goldExtraDiscountMaxCap !== undefined ||
      goldMinOrderValue !== undefined ||
      goldDineOutDiscountPercent !== undefined;

    const message = isGoldUpdate
      ? `Vingo Gold Partner settings updated for ${shop.name}`
      : typeof isCodEnabled === "boolean" &&
          typeof isOpen !== "boolean" &&
          typeof rushMode !== "boolean"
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

export const sendBusinessEmailOtpCode = async (req, res) => {
  try {
    const { email, purpose = "primary" } = req.body;
    const cleanEmail = (email || "").trim().toLowerCase();

    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address.",
      });
    }

    const validPurpose = ["primary", "extra", "account"].includes(purpose)
      ? purpose
      : "primary";

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Owner account not found.",
      });
    }

    if (validPurpose === "account") {
      if (user.authType === "google" || user.googleId) {
        return res.status(400).json({
          success: false,
          message:
            "Google Sign-In accounts cannot change login email. Add an extra verified business email instead.",
        });
      }
      if (cleanEmail === user.email?.toLowerCase()) {
        return res.status(400).json({
          success: false,
          message: "This is already your current account email.",
        });
      }
      const duplicate = await User.findOne({
        email: cleanEmail,
        _id: { $ne: user._id },
      });
      if (duplicate) {
        return res.status(400).json({
          success: false,
          message: "This email is already registered to another Vingo account.",
        });
      }
    }

    const otp = generateNumericOtp(6);
    user.businessEmailOtp = {
      email: cleanEmail,
      otp,
      purpose: validPurpose,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    };
    await user.save();

    const sent = await sendBusinessEmailOtp({
      email: cleanEmail,
      otp,
      fullName: user.fullName || "Partner",
      purpose: validPurpose,
    });

    if (!sent) {
      return res.status(500).json({
        success: false,
        message:
          "Unable to deliver OTP email right now. Check SMTP configuration.",
      });
    }

    return res.status(200).json({
      success: true,
      email: cleanEmail,
      purpose: validPurpose,
      message: `6-digit verification code sent to ${cleanEmail}`,
    });
  } catch (error) {
    console.error("Send Business Email OTP Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to send business email OTP",
    });
  }
};

export const verifyBusinessEmailOtpCode = async (req, res) => {
  try {
    const { email, otp, purpose, shopId } = req.body;
    const cleanEmail = (email || "").trim().toLowerCase();
    const cleanOtp = (otp || "").toString().trim();

    if (!cleanEmail || !cleanOtp) {
      return res.status(400).json({
        success: false,
        message: "Email and 6-digit OTP are required.",
      });
    }

    if (shopId && !isValidObjectId(shopId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid shop ID",
      });
    }

    const user = await User.findById(req.user._id).select(
      "+businessEmailOtp.otp +businessEmailOtp.expiresAt",
    );
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Owner account not found.",
      });
    }

    const challenge = user.businessEmailOtp;
    if (
      !challenge ||
      !challenge.otp ||
      challenge.email !== cleanEmail ||
      !timingSafeEqualStr(challenge.otp, cleanOtp)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid OTP code for this email address.",
      });
    }

    if (
      challenge.expiresAt &&
      new Date(challenge.expiresAt).getTime() < Date.now()
    ) {
      return res.status(400).json({
        success: false,
        message: "OTP has expired. Please request a new code.",
      });
    }

    const effectivePurpose = purpose || challenge.purpose || "primary";
    if (effectivePurpose === "account") {
      if (user.authType === "google" || user.googleId) {
        return res.status(400).json({
          success: false,
          message: "Google Sign-In accounts cannot change their login email.",
        });
      }
      const duplicate = await User.findOne({
        email: cleanEmail,
        _id: { $ne: user._id },
      });
      if (duplicate) {
        return res.status(400).json({
          success: false,
          message: "This email is already registered to another Vingo account.",
        });
      }
      user.email = cleanEmail;
      user.isEmailVerified = true;
    }

    const existingVerified = Array.isArray(user.verifiedBusinessEmails)
      ? user.verifiedBusinessEmails.map((e) => e.toLowerCase())
      : [];
    if (!existingVerified.includes(cleanEmail)) {
      user.verifiedBusinessEmails = [...existingVerified, cleanEmail];
    }
    user.businessEmailOtp = {
      email: "",
      otp: "",
      purpose: "primary",
      expiresAt: null,
    };
    await user.save();

    let updatedShop = null;
    if (shopId) {
      const targetShop = await Shop.findOne({ _id: shopId, owner: user._id });
      if (targetShop) {
        if (!targetShop.ownerContact) {
          targetShop.ownerContact = {
            name: user.fullName || "",
            phone: user.mobile || "",
            email: cleanEmail,
            emailVerified: true,
            extraEmails: [],
          };
        }
        if (effectivePurpose === "extra") {
          const extras = Array.isArray(targetShop.ownerContact.extraEmails)
            ? targetShop.ownerContact.extraEmails
            : [];
          const exists = extras.some(
            (e) => e.email?.toLowerCase() === cleanEmail,
          );
          if (
            !exists &&
            targetShop.ownerContact.email?.toLowerCase() !== cleanEmail
          ) {
            targetShop.ownerContact.extraEmails.push({
              email: cleanEmail,
              verified: true,
              addedAt: new Date(),
            });
          }
        } else {
          targetShop.ownerContact.email = cleanEmail;
          targetShop.ownerContact.emailVerified = true;
        }
        await targetShop.save();
        await targetShop.populate("owner", USER_PUBLIC_FIELDS);
        await targetShop.populate("brand", "-franchiseKey");
        await targetShop.populate("items");
        updatedShop = targetShop;
      }
    }

    const safeUser = sanitizeUser(user, { includeKyc: true });
    const allShops = await Shop.find({ owner: user._id })
      .populate("owner", USER_PUBLIC_FIELDS)
      .populate("brand", "-franchiseKey")
      .populate("items")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      verifiedEmail: cleanEmail,
      purpose: effectivePurpose,
      user: safeUser,
      shop: updatedShop || allShops[0] || null,
      shops: allShops,
      message:
        effectivePurpose === "account"
          ? `Account email changed & verified: ${cleanEmail}`
          : `Business email ${cleanEmail} verified via OTP!`,
    });
  } catch (error) {
    console.error("Verify Business Email OTP Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to verify OTP",
    });
  }
};

export const removeExtraBusinessEmail = async (req, res) => {
  try {
    const { email, shopId, fromAccount } = req.body || {};
    const cleanEmail = (email || "").trim().toLowerCase();
    if (!cleanEmail) {
      return res.status(400).json({
        success: false,
        message: "Email is required.",
      });
    }

    if (shopId && !isValidObjectId(shopId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid shop ID",
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Owner account not found.",
      });
    }

    if (fromAccount) {
      user.verifiedBusinessEmails = (user.verifiedBusinessEmails || []).filter(
        (e) => e.toLowerCase() !== cleanEmail,
      );
      await user.save();
    }

    if (shopId) {
      await Shop.updateOne(
        { _id: shopId, owner: user._id },
        { $pull: { "ownerContact.extraEmails": { email: cleanEmail } } },
      );
    } else if (fromAccount) {
      await Shop.updateMany(
        { owner: user._id },
        { $pull: { "ownerContact.extraEmails": { email: cleanEmail } } },
      );
    }

    const safeUser = sanitizeUser(user, { includeKyc: true });
    const allShops = await Shop.find({ owner: user._id })
      .populate("owner", USER_PUBLIC_FIELDS)
      .populate("brand", "-franchiseKey")
      .populate("items")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      user: safeUser,
      shops: allShops,
      shop: allShops[0] || null,
      message: `Removed ${cleanEmail} from extra business emails.`,
    });
  } catch (error) {
    console.error("Remove Extra Business Email Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to remove email",
    });
  }
};
