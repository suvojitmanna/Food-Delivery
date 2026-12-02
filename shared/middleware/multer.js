import crypto from "crypto";
import fs from "fs";
import multer from "multer";
import path from "path";

const IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
]);

const IMAGE_EXTENSIONS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".gif",
  ".avif",
]);

const DOC_MIME_TYPES = new Set([...IMAGE_MIME_TYPES, "application/pdf"]);
const DOC_EXTENSIONS = new Set([...IMAGE_EXTENSIONS, ".pdf"]);

export const createUploadMiddleware = ({
  uploadDir = "./public",
  maxFileSizeBytes = 5 * 1024 * 1024,
  allowPdf = false,
  maxFiles = 10,
} = {}) => {
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }

  const allowedMimes = allowPdf ? DOC_MIME_TYPES : IMAGE_MIME_TYPES;
  const allowedExts = allowPdf ? DOC_EXTENSIONS : IMAGE_EXTENSIONS;

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, uploadDir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || "").toLowerCase();
      const safeExt = allowedExts.has(ext) ? ext : "";
      const fieldPrefix = String(file.fieldname || "file")
        .replace(/[^a-zA-Z0-9_-]/g, "")
        .slice(0, 32);
      cb(null, `${fieldPrefix || "file"}-${crypto.randomUUID()}${safeExt}`);
    },
  });

  const fileFilter = (_req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    const mime = String(file.mimetype || "").toLowerCase();

    if (!allowedMimes.has(mime) || (ext && !allowedExts.has(ext))) {
      const err = new Error(
        allowPdf
          ? "Invalid file type. Only JPEG, PNG, WEBP, GIF, AVIF, or PDF files are allowed."
          : "Invalid file type. Only JPEG, PNG, WEBP, GIF, or AVIF images are allowed.",
      );
      err.statusCode = 400;
      return cb(err, false);
    }
    return cb(null, true);
  };

  return multer({
    storage,
    fileFilter,
    limits: {
      fileSize: maxFileSizeBytes,
      files: maxFiles,
    },
  });
};
