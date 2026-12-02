import mongoose from "mongoose";

const connectDb = async (serviceName = "service") => {
  try {
    if (!process.env.MONGODB_URL?.trim()) {
      throw new Error("MONGODB_URL not found in environment");
    }

    await mongoose.connect(process.env.MONGODB_URL, {
      maxPoolSize: Number(process.env.MONGO_MAX_POOL_SIZE) || 20,
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000,
    });

    console.log(`[${serviceName}] MongoDB Connected`);
  } catch (error) {
    console.error(`[${serviceName}] DB Connection Error:`, error.message);
    process.exit(1);
  }
};

export default connectDb;
