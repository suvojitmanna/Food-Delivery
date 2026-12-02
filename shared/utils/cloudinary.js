import { v2 as cloudinary } from "cloudinary";
import fs from "fs/promises";

let configured = false;

const ensureCloudinaryConfigured = () => {
  if (configured) return;
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
  configured = true;
};

const safeUnlink = async (filePath) => {
  if (!filePath) return;
  try {
    await fs.unlink(filePath);
  } catch (err) {
    if (err?.code !== "ENOENT") {
      console.warn("[Cloudinary] Temp file cleanup warning:", err.message);
    }
  }
};

const uploadOnCloudinary = async (filePath) => {
  if (!filePath) return null;

  try {
    ensureCloudinaryConfigured();
    if (
      !process.env.CLOUDINARY_NAME ||
      !process.env.CLOUDINARY_API_KEY ||
      !process.env.CLOUDINARY_API_SECRET
    ) {
      throw new Error("Cloudinary credentials are missing in environment");
    }

    const result = await cloudinary.uploader.upload(filePath, {
      resource_type: "auto",
    });
    await safeUnlink(filePath);
    return result?.secure_url || null;
  } catch (error) {
    await safeUnlink(filePath);
    console.error("Cloudinary Upload Error:", error.message);
    return null;
  }
};

export default uploadOnCloudinary;
