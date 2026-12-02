import DeliveryAddress from "../models/address.model.js";
import { isValidObjectId } from "../../../shared/utils/cryptoUtils.js";
import { isProduction } from "../../../shared/config/env.js";

const ALLOWED_ADDRESS_TYPES = new Set(["Home", "Work", "Other"]);

export const createDeliveryAddress = async (req, res) => {
  try {
    const {
      receiverName,
      flatNo,
      streetArea,
      landmark,
      buildingName,
      areaName,
      addressType,
      latitude,
      longitude,
      isDefault,
      mobileNumber,
    } = req.body || {};

    const lat = Number(latitude);
    const lon = Number(longitude);
    const cleanMobile = String(mobileNumber ?? "").replace(/\D/g, "");

    if (
      !receiverName?.trim() ||
      !flatNo?.trim() ||
      !streetArea?.trim() ||
      !/^\d{10}$/.test(cleanMobile) ||
      latitude == null ||
      longitude == null ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      lat < -90 ||
      lat > 90 ||
      lon < -180 ||
      lon > 180
    ) {
      return res.status(400).json({
        success: false,
        message: "Please fill all required fields with valid coordinates and mobile number.",
      });
    }

    if (isDefault) {
      await DeliveryAddress.updateMany(
        { user: req.userId },
        { isDefault: false },
      );
    }

    const address = await DeliveryAddress.create({
      user: req.userId,
      receiverName: String(receiverName).trim(),
      flatNo: String(flatNo).trim(),
      streetArea: String(streetArea).trim(),
      landmark: String(landmark || "").trim(),
      mobileNumber: Number(cleanMobile),
      buildingName: String(buildingName || "").trim(),
      areaName: String(areaName || "").trim(),
      addressType: ALLOWED_ADDRESS_TYPES.has(addressType) ? addressType : "Home",
      latitude: lat,
      longitude: lon,
      isDefault: Boolean(isDefault),
    });

    return res.status(201).json({
      success: true,
      message: "Address saved successfully.",
      address,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: isProduction() ? "Failed to save address" : error.message,
    });
  }
};

export const getDeliveryAddresses = async (req, res) => {
  try {
    const addresses = await DeliveryAddress.find({
      user: req.userId,
    }).sort({
      isDefault: -1,
      createdAt: -1,
    });

    return res.json({
      success: true,
      addresses,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: isProduction() ? "Failed to load addresses" : error.message,
    });
  }
};

export const updateDeliveryAddress = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid address ID",
      });
    }

    const body = req.body || {};
    const updates = {};

    if (body.receiverName !== undefined) {
      updates.receiverName = String(body.receiverName).trim();
    }
    if (body.flatNo !== undefined) {
      updates.flatNo = String(body.flatNo).trim();
    }
    if (body.streetArea !== undefined) {
      updates.streetArea = String(body.streetArea).trim();
    }
    if (body.landmark !== undefined) {
      updates.landmark = String(body.landmark || "").trim();
    }
    if (body.buildingName !== undefined) {
      updates.buildingName = String(body.buildingName || "").trim();
    }
    if (body.areaName !== undefined) {
      updates.areaName = String(body.areaName || "").trim();
    }
    if (body.addressType !== undefined && ALLOWED_ADDRESS_TYPES.has(body.addressType)) {
      updates.addressType = body.addressType;
    }
    if (body.mobileNumber !== undefined) {
      const cleanMobile = String(body.mobileNumber).replace(/\D/g, "");
      if (!/^\d{10}$/.test(cleanMobile)) {
        return res.status(400).json({
          success: false,
          message: "Please enter a valid 10-digit mobile number.",
        });
      }
      updates.mobileNumber = Number(cleanMobile);
    }
    if (body.latitude !== undefined && body.longitude !== undefined) {
      const lat = Number(body.latitude);
      const lon = Number(body.longitude);
      if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lon) ||
        lat < -90 ||
        lat > 90 ||
        lon < -180 ||
        lon > 180
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid coordinates.",
        });
      }
      updates.latitude = lat;
      updates.longitude = lon;
    }
    if (body.isDefault !== undefined) {
      updates.isDefault = Boolean(body.isDefault);
      if (updates.isDefault) {
        await DeliveryAddress.updateMany(
          { user: req.userId, _id: { $ne: id } },
          { isDefault: false },
        );
      }
    }

    const address = await DeliveryAddress.findOneAndUpdate(
      {
        _id: id,
        user: req.userId,
      },
      { $set: updates },
      {
        returnDocument: "after",
        runValidators: true,
      },
    );

    if (!address) {
      return res.status(404).json({
        success: false,
        message: "Address not found",
      });
    }

    return res.json({
      success: true,
      address,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: isProduction() ? "Failed to update address" : error.message,
    });
  }
};

export const getSingleDeliveryAddress = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid address ID",
      });
    }

    const address = await DeliveryAddress.findOne({
      _id: req.params.id,
      user: req.userId,
    });

    if (!address) {
      return res.status(404).json({
        success: false,
        message: "Address not found",
      });
    }

    return res.json({
      success: true,
      address,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: isProduction() ? "Failed to load address" : error.message,
    });
  }
};

export const deleteDeliveryAddress = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid address ID",
      });
    }

    const address = await DeliveryAddress.findOneAndDelete({
      _id: id,
      user: req.userId,
    });

    if (!address) {
      return res.status(404).json({
        success: false,
        message: "Address not found",
      });
    }

    return res.json({
      success: true,
      message: "Address deleted successfully.",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: isProduction() ? "Failed to delete address" : error.message,
    });
  }
};
