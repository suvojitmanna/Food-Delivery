import mongoose from "mongoose";

const shopSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
        },

        outletName: {
            type: String,
            default: "",
            trim: true,
        },

        brand: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Brand",
            default: null,
        },

        isFranchise: {
            type: Boolean,
            default: false,
        },

        fssaiNumber: {
            type: String,
            default: "",
            trim: true,
        },

        gstNumber: {
            type: String,
            default: "",
            trim: true,
        },

        image: {
            type: String,
            required: true,
        },

        owner: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        city: {
            type: String,
            required: true,
            trim: true,
        },

        state: {
            type: String,
            required: true,
            trim: true,
        },

        address: {
            type: String,
            required: true,
            trim: true,
        },
        location: {
            latitude: {
                type: Number,
                required: true,
            },
            longitude: {
                type: Number,
                required: true,
            },
        },

        description: {
            type: String,
            default: "",
            trim: true,
        },

        rating: {
            type: Number,
            default: 0,
            min: 0,
            max: 5,
        },

        totalReviews: {
            type: Number,
            default: 0,
        },

        deliveryTime: {
            type: Number,
            default: 30,
        },

        deliveryFee: {
            type: Number,
            default: 0,
        },

        isOpen: {
            type: Boolean,
            default: true,
        },

        rushMode: {
            type: Boolean,
            default: false,
        },

        prepTimeBuffer: {
            type: Number,
            default: 0,
        },

        openTime: {
            type: String,
            default: "09:00",
            trim: true,
        },

        closeTime: {
            type: String,
            default: "22:00",
            trim: true,
        },

        scheduleForLater: {
            type: Boolean,
            default: true,
        },

        items: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "Item",
            },
        ],

        categories: {
            type: [String],
            default: [],
        },
    },
    { timestamps: true }
);

const Shop = mongoose.model("Shop", shopSchema);

export default Shop;