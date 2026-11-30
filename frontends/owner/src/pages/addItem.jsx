import { useEffect, useRef, useState } from "react";
import { FaPlus, FaBowlFood } from "react-icons/fa6";
import { MdOutlineImage } from "react-icons/md";
import { FiRotateCcw } from "react-icons/fi";
import { useSelector, useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { serverUrl, glassToast } from "../config";
import axios from "axios";
import { setMyShopData } from "../redux/ownerSlice";
import {
  DRAFT_KEYS,
  clearDraft,
  readDraft,
  writeDraft,
} from "../utils/draftStorage";

const CATEGORIES = [
  "Pizza",
  "Burger",
  "Biryani",
  "Drinks",
  "Dessert",
  "Chinese",
  "Indian",
  "South Indian",
  "Fast Food",
  "Snacks",
  "Pasta",
  "Noodles",
  "Rolls & Wraps",
  "Sandwich",
  "Momos",
  "Shawarma",
  "Kebabs",
  "Chaats",
  "Thali",
  "Salad",
  "Healthy Food",
  "Waffles",
  "Cakes & Pastries",
  "Ice Cream",
  "Shakes & Smoothies",
  "Mexican",
  "Italian",
];

const AddItem = () => {
  const { myShopData, myShops } = useSelector((state) => state.owner);
  const { userData } = useSelector((state) => state.user);
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const draftKey = DRAFT_KEYS.addItem(userData?._id);
  const [initialDraft] = useState(() => readDraft(draftKey));
  const isSubmittedRef = useRef(false);

  const [selectedShopId, setSelectedShopId] = useState(
    () => initialDraft?.selectedShopId || myShopData?._id || ""
  );

  const [name, setName] = useState(() => initialDraft?.name || "");
  const [price, setPrice] = useState(() => initialDraft?.price ?? "");
  const [originalPrice, setOriginalPrice] = useState(
    () => initialDraft?.originalPrice ?? ""
  );
  const [gst, setGst] = useState(() => initialDraft?.gst ?? "");
  const [hasPackingFee, setHasPackingFee] = useState(
    () => Boolean(initialDraft?.hasPackingFee)
  );
  const [packingFee, setPackingFee] = useState(
    () => initialDraft?.packingFee ?? ""
  );
  const [category, setCategory] = useState(
    () => initialDraft?.category || CATEGORIES[0]
  );
  const [type, setType] = useState(() => initialDraft?.type || "Veg");
  const [preparationTime, setPreparationTime] = useState(
    () => initialDraft?.preparationTime ?? 15
  );
  const [dailyQuantity, setDailyQuantity] = useState(
    () => initialDraft?.dailyQuantity ?? ""
  );
  const [description, setDescription] = useState(
    () => initialDraft?.description || ""
  );

  const hasDishDraftData =
    Boolean(initialDraft) ||
    Boolean(name.trim()) ||
    price !== "" ||
    originalPrice !== "" ||
    gst !== "" ||
    hasPackingFee ||
    packingFee !== "" ||
    category !== CATEGORIES[0] ||
    type !== "Veg" ||
    Number(preparationTime) !== 15 ||
    dailyQuantity !== "" ||
    Boolean(description.trim());

  useEffect(() => {
    if (isSubmittedRef.current) return;
    if (!hasDishDraftData) return;
    writeDraft(draftKey, {
      selectedShopId,
      name,
      price,
      originalPrice,
      gst,
      hasPackingFee,
      packingFee,
      category,
      type,
      preparationTime,
      dailyQuantity,
      description,
    });
  }, [
    draftKey,
    hasDishDraftData,
    selectedShopId,
    name,
    price,
    originalPrice,
    gst,
    hasPackingFee,
    packingFee,
    category,
    type,
    preparationTime,
    dailyQuantity,
    description,
  ]);
  const [backendImage, setBackendImage] = useState(null);
  const [frontendImage, setFrontendImage] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleImage = (e) => {
    const file = e.target.files[0];
    if (file) {
      setBackendImage(file);
      setFrontendImage(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const activeShopId = selectedShopId || myShopData?._id;
    if (!activeShopId) {
      glassToast("Please set up your shop profile first!", "error");
      return;
    }
      if (!backendImage) {
      glassToast("Please upload an image for the dish.", "error");
      return;
    }
    if (hasPackingFee && (packingFee === "" || Number(packingFee) <= 0)) {
      glassToast("Please enter a valid packaging charge amount (> ₹0).", "error");
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append("shop", activeShopId);
      formData.append("name", name);
      formData.append("price", price);
      formData.append("category", category);
      formData.append("type", type);
      formData.append("description", description);
      formData.append("preparationTime", preparationTime);

      if (dailyQuantity !== "" && dailyQuantity !== null && dailyQuantity !== undefined) {
        formData.append("dailyQuantity", dailyQuantity);
      }

      if (gst !== "") formData.append("gst", gst);
      formData.append("hasPackingFee", String(hasPackingFee));
      formData.append(
        "packingFee",
        hasPackingFee ? String(Number(packingFee) || 0) : "0"
      );

      if (originalPrice) {
        formData.append("originalPrice", originalPrice);
      }
      if (backendImage instanceof File) {
        formData.append("image", backendImage);
      }

      const result = await axios.post(
        `${serverUrl}/api/item/add-item`,
        formData,
        { withCredentials: true }
      );

      dispatch(setMyShopData(result.data.shop));
      isSubmittedRef.current = true;
      clearDraft(draftKey);
      glassToast(`"${name}" added to menu! 🎉`, "success");
      navigate("/");
    } catch (error) {
      console.error("Failed to add menu item:", error);
      glassToast(error.response?.data?.message || "Failed to add menu item", "error");
    } finally {
      setLoading(false);
    }
  };

  const isFormValid =
    name.trim() &&
    price &&
    category &&
    type &&
    backendImage &&
    (!hasPackingFee || (packingFee !== "" && Number(packingFee) > 0));

  return (
    <div className="min-h-full bg-[#F8FAFC] dark:bg-zinc-950 flex flex-col items-center px-0 py-6 sm:py-0 relative overflow-hidden transition-colors duration-200">
      <div className="absolute top-0 left-0 w-72 h-72 bg-orange-200/20 dark:bg-orange-950/20 blur-3xl rounded-full pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-72 h-72 bg-orange-300/10 dark:bg-orange-900/10 blur-3xl rounded-full pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="relative z-10 w-full max-w-2xl"
      >

        <div className="bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 shadow-2xl overflow-hidden">
          <div
            className="relative px-8 py-12 overflow-hidden border-b border-slate-100 dark:border-zinc-800"
            style={{
              background: myShopData?.image
                ? `linear-gradient(135deg,rgba(9,9,11,0.88),rgba(24,24,27,0.82),rgba(255,77,45,0.22)),url(${myShopData.image})`
                : `linear-gradient(135deg, #18181b 0%, #09090b 100%)`,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }}
          >
            <div className="relative z-10 flex flex-col items-center text-center">
              <div className="w-16 h-16 rounded-2xl overflow-hidden bg-white/10 backdrop-blur-xl border border-white/20 flex items-center justify-center mb-4 shadow-lg">
                {myShopData?.image ? (
                  <img
                    src={myShopData.image}
                    alt="Shop Avatar"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <FaBowlFood className="w-8 h-8 text-white" />
                )}
              </div>

              <span className="mb-2 px-3 py-1 rounded-full border border-white/15 bg-white/10 backdrop-blur-md text-[10px] uppercase tracking-[0.2em] text-orange-200 font-bold">
                Menu Studio
              </span>

              <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white">
                Add New Dish
              </h1>

              <p className="mt-2 text-xs sm:text-sm text-zinc-300 max-w-md">
                {myShopData?.name ? (
                  <>
                    Publishing to{" "}
                    <span className="text-orange-300 font-bold">{myShopData.name}</span>
                  </>
                ) : (
                  "Craft beautiful culinary listings for your restaurant storefront."
                )}
              </p>
            </div>
          </div>

          {myShops && myShops.length > 1 && (
            <div className="bg-orange-50/70 dark:bg-zinc-800/70 border-b border-orange-100 dark:border-zinc-800 px-6 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="font-bold text-slate-700 dark:text-zinc-300">
                Adding dish to Outlet:
              </span>
              <div className="flex flex-wrap gap-2">
                {myShops.map((s) => (
                  <button
                    key={s._id}
                    type="button"
                    onClick={() => setSelectedShopId(s._id)}
                    className={`px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer ${(selectedShopId || myShopData?._id) === s._id
                      ? "bg-[#ff4d2d] text-white shadow-xs"
                      : "bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 hover:border-orange-300"
                      }`}
                  >
                    <span>{s.name}</span>
                    <span className="text-[10px] opacity-80">({s.city})</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5">
            {hasDishDraftData && (
              <div className="flex items-center justify-between gap-3 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 px-4 py-2.5 text-xs">
                <span className="font-semibold text-amber-800 dark:text-amber-200">
                  Dish draft auto-saved on this browser
                </span>
                <button
                  type="button"
                  onClick={() => {
                    clearDraft(draftKey);
                    setSelectedShopId(myShopData?._id || "");
                    setName("");
                    setPrice("");
                    setOriginalPrice("");
                    setGst("");
                    setHasPackingFee(false);
                    setPackingFee("");
                    setCategory(CATEGORIES[0]);
                    setType("Veg");
                    setPreparationTime(15);
                    setDailyQuantity("");
                    setDescription("");
                    glassToast("Dish draft cleared", "success");
                  }}
                  className="inline-flex items-center gap-1.5 font-bold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer shrink-0"
                >
                  <FiRotateCcw size={13} /> Clear Draft
                </button>
              </div>
            )}
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400 mb-1.5 block">
                Dish Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Butter Chicken"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-12 px-4 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-zinc-800 focus:border-[#ff4d2d] focus:ring-2 focus:ring-[#ff4d2d]/15 outline-none transition-all text-sm font-medium"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400 mb-1.5 block">
                  Selling Price (₹) *
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-full h-12 px-4 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-zinc-800 focus:border-[#ff4d2d] focus:ring-2 focus:ring-[#ff4d2d]/15 outline-none transition-all text-sm font-medium"
                />
              </div>

              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400 mb-1.5 block">
                  Original Price{" "}
                  <span className="text-[11px] font-normal normal-case text-slate-400">
                    (Optional strikeout)
                  </span>
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={originalPrice}
                  onChange={(e) => setOriginalPrice(e.target.value)}
                  className="w-full h-12 px-4 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-zinc-800 focus:border-[#ff4d2d] focus:ring-2 focus:ring-[#ff4d2d]/15 outline-none transition-all text-sm font-medium"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-slate-50/80 dark:bg-zinc-800/40 rounded-2xl border border-slate-200/70 dark:border-zinc-800">
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400 mb-1.5 block">
                  GST Percentage (%)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    placeholder="e.g., 5"
                    value={gst}
                    onChange={(e) => setGst(e.target.value)}
                    className="w-full h-12 pl-4 pr-10 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 focus:border-[#ff4d2d] outline-none transition-all text-sm font-medium"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">
                    %
                  </span>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400 mb-1.5 block">
                  Packaging Charges
                </label>
                <button
                  type="button"
                  onClick={() => {
                    const next = !hasPackingFee;
                    setHasPackingFee(next);
                    if (!next) setPackingFee("");
                  }}
                  className={`w-full h-12 px-4 rounded-xl border transition-all flex items-center justify-between cursor-pointer ${hasPackingFee
                    ? "bg-orange-50 dark:bg-orange-950/40 border-[#ff4d2d] text-[#ff4d2d]"
                    : "bg-white dark:bg-zinc-800 border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300"
                    }`}
                >
                  <span className="font-semibold text-xs">
                    {hasPackingFee ? "Packaging Charge Enabled" : "Add Packaging Charges"}
                  </span>
                  <div
                    className={`w-10 h-5 rounded-full p-0.5 transition-colors flex items-center ${hasPackingFee ? "bg-[#ff4d2d]" : "bg-slate-200 dark:bg-zinc-700"
                      }`}
                  >
                    <div
                      className={`w-4 h-4 bg-white rounded-full shadow-xs transform transition-transform ${hasPackingFee ? "translate-x-5" : "translate-x-0"
                        }`}
                    />
                  </div>
                </button>
              </div>

              {hasPackingFee && (
                <div className="sm:col-span-2 pt-1">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400 mb-1.5 block">
                    Packaging Charge Amount (₹ per unit) *
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 font-bold text-sm">
                      ₹
                    </span>
                    <input
                      type="number"
                      required
                      min="1"
                      step="1"
                      placeholder="e.g., 15"
                      value={packingFee}
                      onChange={(e) => setPackingFee(e.target.value)}
                      className="w-full h-12 pl-9 pr-4 rounded-xl border border-orange-300 dark:border-orange-800 bg-white dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 focus:border-[#ff4d2d] focus:ring-2 focus:ring-[#ff4d2d]/15 outline-none transition-all text-sm font-semibold"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1">
                    Added per item quantity in customer cart and credited to your restaurant gross earnings.
                  </p>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400 mb-1.5 block">
                  Category *
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full h-12 px-4 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 focus:border-[#ff4d2d] outline-none transition-all cursor-pointer text-sm font-medium"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat} className="bg-white dark:bg-zinc-900">
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400 mb-1.5 block">
                  Preparation Time (Mins)
                </label>
                <input
                  type="number"
                  min="1"
                  value={preparationTime}
                  onChange={(e) => setPreparationTime(e.target.value)}
                  className="w-full h-12 px-4 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 focus:border-[#ff4d2d] outline-none transition-all text-sm font-medium"
                />
              </div>
            </div>

            <div className="p-4 bg-orange-50/50 dark:bg-zinc-800/40 rounded-2xl border border-orange-200/70 dark:border-zinc-800">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400 block">
                  Quantity Per Day{" "}
                  <span className="text-[11px] font-normal normal-case text-slate-400">
                    (Daily Stock Limit)
                  </span>
                </label>
                <span className="text-[11px] font-bold text-orange-600 dark:text-orange-400 tabular-nums">
                  {dailyQuantity !== "" ? `${dailyQuantity} / day` : "Unlimited"}
                </span>
              </div>
              <input
                type="number"
                min="0"
                step="1"
                placeholder="e.g., 50 (Leave blank for unlimited)"
                value={dailyQuantity}
                onChange={(e) => setDailyQuantity(e.target.value)}
                className="w-full h-12 px-4 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 focus:border-[#ff4d2d] focus:ring-2 focus:ring-[#ff4d2d]/15 outline-none transition-all text-sm font-medium"
              />
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1.5">
                Automatically decreases when customers order and resets to this quantity every day.
              </p>
            </div>

            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400 mb-1.5 block">
                Food Type
              </label>
              <div className="grid grid-cols-2 gap-3">
                {["Veg", "Non-Veg"].map((foodType) => (
                  <button
                    key={foodType}
                    type="button"
                    onClick={() => setType(foodType)}
                    className={`h-11 rounded-xl font-bold text-xs transition-all border flex items-center justify-center gap-2 cursor-pointer ${type === foodType
                      ? foodType === "Veg"
                        ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                        : "bg-rose-600 text-white border-rose-600 shadow-sm"
                      : "bg-slate-50 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 border-slate-200 dark:border-zinc-700"
                      }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${type === foodType
                        ? "bg-white"
                        : foodType === "Veg"
                          ? "bg-emerald-600"
                          : "bg-rose-600"
                        }`}
                    />
                    {foodType}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400 mb-1.5 block">
                Dish Image *
              </label>
              <label className="border-2 border-dashed border-slate-300 dark:border-zinc-700 hover:border-[#ff4d2d] bg-slate-50 dark:bg-zinc-800/40 hover:bg-orange-50/40 dark:hover:bg-zinc-800/70 rounded-2xl p-5 flex flex-col items-center justify-center cursor-pointer transition-all overflow-hidden min-h-[150px]">
                {frontendImage ? (
                  <img
                    src={frontendImage}
                    alt="dish preview"
                    className="w-full h-44 object-cover rounded-xl"
                  />
                ) : (
                  <>
                    <div className="w-12 h-12 rounded-2xl bg-orange-50 dark:bg-zinc-700 flex items-center justify-center mb-2.5 text-[#ff4d2d]">
                      <MdOutlineImage className="w-6 h-6" />
                    </div>
                    <p className="font-bold text-slate-700 dark:text-zinc-200 text-xs sm:text-sm">
                      Upload high-res menu photo
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      PNG, JPG or WEBP (Required)
                    </p>
                  </>
                )}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleImage}
                />
              </label>
            </div>

            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400 mb-1.5 block">
                Description
              </label>
              <textarea
                rows={3}
                placeholder="List key ingredients, portion sizes, or spice levels..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 resize-none focus:bg-white dark:focus:bg-zinc-800 focus:border-[#ff4d2d] outline-none transition-all text-sm"
              />
            </div>

            <motion.button
              whileHover={!loading && isFormValid ? { scale: 1.01 } : {}}
              whileTap={!loading && isFormValid ? { scale: 0.98 } : {}}
              disabled={loading || !isFormValid}
              type="submit"
              className={`w-full h-13 rounded-2xl text-white font-extrabold text-sm transition-all flex items-center justify-center gap-2.5 ${loading || !isFormValid
                ? "bg-slate-300 dark:bg-zinc-800 text-slate-500 cursor-not-allowed"
                : "bg-gradient-to-r from-[#ff4d2d] to-orange-500 shadow-lg shadow-orange-500/20 cursor-pointer"
                }`}
            >
              <FaPlus className={loading ? "animate-spin" : ""} size={14} />
              <span>{loading ? "Publishing Dish..." : "Publish Item to Menu"}</span>
            </motion.button>
          </form>
        </div>
      </motion.div>
    </div>
  );
};

export default AddItem;
