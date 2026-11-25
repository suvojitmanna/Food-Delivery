/**
 * Shared localStorage draft helpers for Vingo owner forms.
 * Never store passwords, OTPs, or secrets in drafts.
 */

const DRAFT_PREFIX = "vingo_owner_draft:";

const cleanPart = (value, fallback = "anon") => {
  const str = String(value ?? "").trim();
  return str || fallback;
};

export const DRAFT_KEYS = {
  shop: (userId, formKey) =>
    `${DRAFT_PREFIX}shop:${cleanPart(userId)}:${cleanPart(formKey, "new")}`,
  shopSubInputs: (scopeKey) =>
    `${cleanPart(scopeKey, `${DRAFT_PREFIX}shop:anon:new`)}:sub_inputs`,
  addItem: (userId) => `${DRAFT_PREFIX}add_item:${cleanPart(userId)}`,
  editItem: (itemId) =>
    `${DRAFT_PREFIX}edit_item:${cleanPart(itemId, "unknown")}`,
  coupon: (shopId) =>
    `${DRAFT_PREFIX}coupon:${cleanPart(shopId, "default")}`,
  signin: () => `${DRAFT_PREFIX}signin`,
  signup: () => `${DRAFT_PREFIX}signup`,
  forgotPassword: () => `${DRAFT_PREFIX}forgot_password`,
};

export const readDraft = (key) => {
  if (!key || typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
};

export const writeDraft = (key, data) => {
  if (!key || typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(
      key,
      JSON.stringify({
        ...data,
        _updatedAt: Date.now(),
      })
    );
    return true;
  } catch {
    return false;
  }
};

export const clearDraft = (key) => {
  if (!key || typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage access errors
  }
};

export const hasDraft = (key) => readDraft(key) !== null;

const hasMeaningfulSubValues = (obj) =>
  Object.values(obj || {}).some((val) => {
    if (typeof val === "string") return val.trim().length > 0;
    if (val && typeof val === "object") {
      return Boolean(
        String(val.name || "").trim() ||
          String(val.price || "").trim() ||
          String(val.description || "").trim()
      );
    }
    return Boolean(val);
  });

export const mergeSubDraft = (scopeKey, patch) => {
  if (!scopeKey) return;
  const subKey = DRAFT_KEYS.shopSubInputs(scopeKey);
  const existing = readDraft(subKey);
  const next = { ...(existing || {}), ...patch };
  if (!existing && !hasMeaningfulSubValues(next)) {
    return;
  }
  writeDraft(subKey, next);
};
