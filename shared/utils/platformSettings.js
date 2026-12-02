import { DEFAULT_GOLD_CONFIG, normalizeGoldConfig } from "./goldMembership.js";

export const getGlobalPlatformSettings = async (PlatformSettingsModel) => {
  if (!PlatformSettingsModel) {
    return { isCodEnabled: true, goldConfig: normalizeGoldConfig(DEFAULT_GOLD_CONFIG) };
  }
  const settings = await PlatformSettingsModel.findOneAndUpdate(
    { key: "global" },
    {
      $setOnInsert: {
        key: "global",
        isCodEnabled: true,
        goldConfig: DEFAULT_GOLD_CONFIG,
      },
    },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  );
  return {
    isCodEnabled: settings?.isCodEnabled !== false,
    goldConfig: normalizeGoldConfig(settings?.goldConfig),
    updatedAt: settings?.updatedAt || null,
  };
};

export const validateCodAvailability = async (
  PlatformSettingsModel,
  shops = [],
) => {
  const settings = await getGlobalPlatformSettings(PlatformSettingsModel);
  if (!settings.isCodEnabled) {
    return {
      allowed: false,
      code: "COD_DISABLED_ADMIN",
      message: "Cash on delivery not available right now. Please pay online.",
    };
  }
  const disabledShop = (shops || []).find(
    (shop) => shop && shop.isCodEnabled === false,
  );
  if (disabledShop) {
    return {
      allowed: false,
      code: "COD_DISABLED_SHOP",
      message: `Cash on Delivery is currently turned off for "${disabledShop.name}". Please choose Online Payment.`,
    };
  }
  return { allowed: true };
};
