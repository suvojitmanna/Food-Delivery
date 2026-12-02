import crypto from "crypto";
import mongoose from "mongoose";

export const generateNumericOtp = (digits = 6) => {
  const safeDigits = Math.max(4, Math.min(10, Number(digits) || 6));
  const min = 10 ** (safeDigits - 1);
  const max = 10 ** safeDigits;
  return crypto.randomInt(min, max).toString();
};

export const timingSafeEqualStr = (a, b) => {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const hashA = crypto.createHash("sha256").update(a, "utf8").digest();
  const hashB = crypto.createHash("sha256").update(b, "utf8").digest();
  return crypto.timingSafeEqual(hashA, hashB) && a.length === b.length;
};

export const escapeRegex = (value) =>
  String(value ?? "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const HTML_ESCAPE_MAP = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch] || ch);

export const sanitizeCsvCell = (value) => {
  let str = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
};

export const isValidObjectId = (value) => {
  if (!value) return false;
  const str = String(value).trim();
  return /^[a-fA-F0-9]{24}$/.test(str) && mongoose.Types.ObjectId.isValid(str);
};
