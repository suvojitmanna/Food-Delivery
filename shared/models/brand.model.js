import mongoose from "mongoose";

const brandSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    logo: {
      type: String,
      required: true,
    },
    description: {
      type: String,
      default: "",
    },
    category: {
      type: String,
      default: "Fast Food",
    },
    franchiseKey: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    verified: {
      type: Boolean,
      default: true,
    },
    defaultItems: [
      {
        name: String,
        price: Number,
        category: String,
        type: { type: String, enum: ["Veg", "Non-Veg"], default: "Non-Veg" },
        description: String,
        image: String,
      },
    ],
  },
  { timestamps: true },
);

const Brand = mongoose.models.Brand || mongoose.model("Brand", brandSchema);

export default Brand;
