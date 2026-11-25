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

        serviceType: {
            type: String,
            enum: ["delivery", "dining", "both"],
            default: "both",
        },

        cuisines: {
            type: [String],
            default: [],
        },

        openDays: {
            type: [String],
            default: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
        },

        pincode: {
            type: String,
            default: "",
            trim: true,
        },

        ownerContact: {
            name: { type: String, default: "", trim: true },
            phone: { type: String, default: "", trim: true },
            email: { type: String, default: "", trim: true },
            emailVerified: { type: Boolean, default: true },
            extraEmails: [
                {
                    email: { type: String, trim: true, lowercase: true },
                    verified: { type: Boolean, default: true },
                    addedAt: { type: Date, default: Date.now },
                },
            ],
        },

        fssaiExpiry: {
            type: String,
            default: "",
            trim: true,
        },

        panNumber: {
            type: String,
            default: "",
            trim: true,
            uppercase: true,
        },

        panName: {
            type: String,
            default: "",
            trim: true,
        },

        entityType: {
            type: String,
            default: "Proprietorship / Individual",
            trim: true,
        },

        isGstRegistered: {
            type: Boolean,
            default: false,
        },

        bankDetails: {
            accountHolderName: { type: String, default: "", trim: true },
            accountNumber: { type: String, default: "", trim: true },
            ifscCode: { type: String, default: "", trim: true, uppercase: true },
            bankName: { type: String, default: "", trim: true },
        },

        documents: {
            menuImage: { type: String, default: "" },
            fssaiDoc: { type: String, default: "" },
            panDoc: { type: String, default: "" },
            gstDoc: { type: String, default: "" },
            bankDoc: { type: String, default: "" },
        },

        contractAccepted: {
            type: Boolean,
            default: false,
        },

        contractAcceptedAt: {
            type: Date,
            default: null,
        },

        contractSignedBy: {
            type: String,
            default: "",
            trim: true,
        },

        onboardingStatus: {
            type: String,
            enum: ["draft", "under_review", "verified", "rejected"],
            default: "verified",
        },

        verificationNote: {
            type: String,
            default: "",
            trim: true,
        },

        verifiedAt: {
            type: Date,
            default: null,
        },

        verifiedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },
    },
    { timestamps: true }
);

const Shop = mongoose.model("Shop", shopSchema);

export default Shop;