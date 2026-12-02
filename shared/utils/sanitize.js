export const USER_PUBLIC_FIELDS =
  "fullName email mobile profilePic role isOnline";
export const ORDER_CUSTOMER_FIELDS = "fullName email mobile profilePic";
export const ORDER_OWNER_FIELDS = "fullName email mobile socketId";

const PRIVATE_AUTH_KEYS = [
  "password",
  "loginOtp",
  "loginOtpExpires",
  "signupOtp",
  "signupOtpExpires",
  "resetOtp",
  "otpExpires",
  "resetOtpExpire",
  "businessEmailOtp",
];

const KYC_SENSITIVE_KEYS = [
  "aadhaarNumber",
  "panNumber",
  "panName",
  "drivingLicenseNumber",
  "rcNumber",
  "bankDetails",
  "deliveryDocuments",
];

const toPlainObject = (doc) => {
  if (!doc) return null;
  if (typeof doc.toObject === "function") {
    return doc.toObject({ virtuals: false });
  }
  return { ...doc };
};

export const maskSensitiveValue = (value, visibleDigits = 4) => {
  const str = String(value || "").trim();
  if (!str) return "";
  if (str.length <= visibleDigits) return "*".repeat(str.length);
  return `${"X".repeat(str.length - visibleDigits)}${str.slice(-visibleDigits)}`;
};

export const sanitizeUser = (
  user,
  { includeKyc = true, maskKyc = false } = {},
) => {
  const plain = toPlainObject(user);
  if (!plain) return null;

  for (const key of PRIVATE_AUTH_KEYS) {
    delete plain[key];
  }

  if (!includeKyc) {
    for (const key of KYC_SENSITIVE_KEYS) {
      delete plain[key];
    }
  } else if (maskKyc) {
    if (plain.aadhaarNumber) {
      plain.aadhaarNumber = maskSensitiveValue(plain.aadhaarNumber, 4);
    }
    if (plain.panNumber) {
      plain.panNumber = maskSensitiveValue(plain.panNumber, 4);
    }
    if (plain.bankDetails?.accountNumber) {
      plain.bankDetails = {
        ...plain.bankDetails,
        accountNumber: maskSensitiveValue(plain.bankDetails.accountNumber, 4),
      };
    }
  }

  return plain;
};

export const sanitizeOrderForViewer = (
  order,
  { viewerRole = "user", isOrderOwner = false } = {},
) => {
  const plain = toPlainObject(order);
  if (!plain) return null;

  if (plain.user && typeof plain.user === "object") {
    plain.user = sanitizeUser(plain.user, { includeKyc: false });
  }

  if (Array.isArray(plain.shopOrders)) {
    plain.shopOrders = plain.shopOrders.map((so) => {
      const next = toPlainObject(so);
      if (next.owner && typeof next.owner === "object") {
        next.owner = sanitizeUser(next.owner, { includeKyc: false });
      }
      if (
        next.assignDeliveryBoy &&
        typeof next.assignDeliveryBoy === "object"
      ) {
        next.assignDeliveryBoy = sanitizeUser(next.assignDeliveryBoy, {
          includeKyc: false,
        });
      }
      if (
        viewerRole === "deliveryBoy" ||
        (!isOrderOwner && viewerRole !== "admin")
      ) {
        delete next.deliveryOtp;
        delete next.otpExpires;
      }
      return next;
    });
  }

  return plain;
};
