import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import axios from "axios";
import { serverUrl, glassToast } from "../config";
import { IoArrowBackOutline } from "react-icons/io5";
import { GrUpdate } from "react-icons/gr";
import { MdOutlineImage } from "react-icons/md";
import { FiRotateCcw } from "react-icons/fi";
import { useSelector, useDispatch } from "react-redux";
import { setMyShopData, setMyShops } from "../redux/ownerSlice";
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

const EditItem = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { itemId } = useParams();
  const { myShopData } = useSelector((state) => state.owner);

  const draftKey = DRAFT_KEYS.editItem(itemId);
  const isSubmittedRef = useRef(false);

  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [originalPrice, setOriginalPrice] = useState("");
  const [gst, setGst] = useState("");
  const [hasPackingFee, setHasPackingFee] = useState(false);
  const [packingFee, setPackingFee] = useState("");
  const [preparationTime, setPreparationTime] = useState(15);
  const [dailyQuantity, setDailyQuantity] = useState("");
  const [remainingQuantity, setRemainingQuantity] = useState("");
  const [category, setCategory] = useState("");
  const [type, setType] = useState("Veg");
  const [description, setDescription] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [backendImage, setBackendImage] = useState(null);
  const [frontendImage, setFrontendImage] = useState("");
  const [serverSnapshotJson, setServerSnapshotJson] = useState("");
  const [serverItemData, setServerItemData] = useState(null);
  const [draftRestored, setDraftRestored] = useState(false);

  const currentEditValues = useMemo(
    () => ({
      name,
      price,
      originalPrice,
      gst,
      hasPackingFee,
      packingFee,
      preparationTime,
      dailyQuantity,
      remainingQuantity,
      category,
      type,
      description,
    }),
    [
      name,
      price,
      originalPrice,
      gst,
      hasPackingFee,
      packingFee,
      preparationTime,
      dailyQuantity,
      remainingQuantity,
      category,
      type,
      description,
    ]
  );

  const currentEditJson = useMemo(
    () => JSON.stringify(currentEditValues),
    [currentEditValues]
  );

  const hasUnsavedEditDraft =
    Boolean(serverSnapshotJson) &&
    (draftRestored || currentEditJson !== serverSnapshotJson);

  useEffect(() => {
    if (fetching || !serverSnapshotJson || isSubmittedRef.current) return;
    if (!draftRestored && currentEditJson === serverSnapshotJson) return;
    writeDraft(draftKey, currentEditValues);
  }, [
    fetching,
    serverSnapshotJson,
    draftRestored,
    currentEditJson,
    currentEditValues,
    draftKey,
  ]);

  useEffect(() => {
    const fetchItem = async () => {
      try {
        setFetching(true);
        const result = await axios.get(`${serverUrl}/api/item/${itemId}`, {
          withCredentials: true,
        });

        const item = result.data.item;
        const resolvedHasPacking = Boolean(item.hasPackingFee);
        const resolvedPackingAmt = resolvedHasPacking
          ? String(Number(item.packingFee) > 0 ? item.packingFee : 10)
          : "";
        const baseValues = {
          name: item.name || "",
          price: item.price || "",
          originalPrice: item.originalPrice || "",
          gst: item.gst ?? "",
          hasPackingFee: resolvedHasPacking,
          packingFee: resolvedPackingAmt,
          preparationTime: item.preparationTime || 15,
          dailyQuantity:
            item.dailyQuantity !== null && item.dailyQuantity !== undefined
              ? String(item.dailyQuantity)
              : "",
          remainingQuantity:
            item.remainingQuantity !== null && item.remainingQuantity !== undefined
              ? String(item.remainingQuantity)
              : "",
          category: item.category || "",
          type: item.type === "Non Veg" ? "Non-Veg" : item.type || "Veg",
          description: item.description || "",
        };
        const savedDraft = readDraft(DRAFT_KEYS.editItem(itemId));
        setServerItemData({ ...baseValues, image: item.image || "" });
        setServerSnapshotJson(JSON.stringify(baseValues));
        if (savedDraft) {
          setName(savedDraft.name ?? baseValues.name);
          setPrice(savedDraft.price ?? baseValues.price);
          setOriginalPrice(savedDraft.originalPrice ?? baseValues.originalPrice);
          setGst(savedDraft.gst ?? baseValues.gst);
          setHasPackingFee(
            typeof savedDraft.hasPackingFee === "boolean"
              ? savedDraft.hasPackingFee
              : baseValues.hasPackingFee
          );
          setPackingFee(savedDraft.packingFee ?? baseValues.packingFee);
          setPreparationTime(
            savedDraft.preparationTime ?? baseValues.preparationTime
          );
          setDailyQuantity(savedDraft.dailyQuantity ?? baseValues.dailyQuantity);
          setRemainingQuantity(
            savedDraft.remainingQuantity ?? baseValues.remainingQuantity
          );
          setCategory(savedDraft.category ?? baseValues.category);
          setType(savedDraft.type ?? baseValues.type);
          setDescription(savedDraft.description ?? baseValues.description);
          setDraftRestored(true);
        } else {
          setName(baseValues.name);
          setPrice(baseValues.price);
          setOriginalPrice(baseValues.originalPrice);
          setGst(baseValues.gst);
          setHasPackingFee(baseValues.hasPackingFee);
          setPackingFee(baseValues.packingFee);
          setPreparationTime(baseValues.preparationTime);
          setDailyQuantity(baseValues.dailyQuantity);
          setRemainingQuantity(baseValues.remainingQuantity);
          setCategory(baseValues.category);
          setType(baseValues.type);
          setDescription(baseValues.description);
          setDraftRestored(false);
        }
        setFrontendImage(item.image || "");
      } catch (error) {
        console.error("Fetch item error:", error);
        glassToast("Failed to load dish details", "error");
      } finally {
        setFetching(false);
      }
    };

    fetchItem();
  }, [itemId]);

  const handleImage = (e) => {
    const file = e.target.files[0];
    if (file) {
      setBackendImage(file);
      setFrontendImage(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (hasPackingFee && (packingFee === "" || Number(packingFee) <= 0)) {
      glassToast("Please enter a valid packaging charge amount (> ₹0).", "error");
      return;
    }
    try {
      setIsLoading(true);
      const formData = new FormData();
      formData.append("name", name);
      formData.append("price", price);
      formData.append("category", category);
      formData.append("type", type);
      formData.append("description", description);
      formData.append("preparationTime", preparationTime);
      formData.append("dailyQuantity", dailyQuantity === "" ? "" : dailyQuantity);
      if (dailyQuantity !== "" && remainingQuantity !== "") {
        formData.append("remainingQuantity", remainingQuantity);
      }
      formData.append("gst", gst === "" ? "0" : gst);
      formData.append("hasPackingFee", String(hasPackingFee));
      formData.append(
        "packingFee",
        hasPackingFee ? String(Number(packingFee) || 0) : "0"
      );
      if (originalPrice) formData.append("originalPrice", originalPrice);
      if (backendImage) formData.append("image", backendImage);

      await axios.post(
        `${serverUrl}/api/item/edit-item/${itemId}`,
        formData,
        { withCredentials: true }
      );

      try {
        const shopRes = await axios.get(`${serverUrl}/api/shop/get-my`, {
          withCredentials: true,
        });
        if (shopRes.data?.shop) dispatch(setMyShopData(shopRes.data.shop));
        if (shopRes.data?.shops) dispatch(setMyShops(shopRes.data.shops));
      } catch (e){
        console.log(e);
      }

      isSubmittedRef.current = true;
      clearDraft(draftKey);
      glassToast(`"${name}" updated successfully!`, "success");
      navigate("/");
    } catch (error) {
      console.error("Edit item error:", error);
      glassToast(error.response?.data?.message || "Failed to update dish", "error");
    } finally {
      setIsLoading(false);
    }
  };

  const isFormValid =
    name.trim() &&
    price &&
    category &&
    type &&
    (!hasPackingFee || (packingFee !== "" && Number(packingFee) > 0));

  return (
    <div className="min-h-full bg-[#F8FAFC] dark:bg-zinc-950 flex flex-col items-center px-4 py-6 sm:py-8 relative overflow-hidden transition-colors duration-200">
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 text-xs font-bold text-slate-700 dark:text-zinc-200 hover:border-[#ff4d2d] hover:text-[#ff4d2d] shadow-2xs transition cursor-pointer"
          >
            <IoArrowBackOutline size={16} className="text-[#ff4d2d]" />
            <span>Back</span>
          </button>
        </div>

        <div className="bg-white dark:bg-zinc-900 shadow-2xl rounded-3xl overflow-hidden border border-slate-200/80 dark:border-zinc-800">
          <div className="relative h-48 overflow-hidden bg-zinc-900">
            {myShopData?.image && (
              <img
                src={myShopData.image}
                alt="shop"
                className="w-full h-full object-cover brightness-50"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent flex flex-col justify-end px-6 sm:px-8 py-6 text-white">
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-orange-300 mb-1">
                Menu Studio
              </span>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                Edit Dish Details
              </h1>
              <p className="text-xs sm:text-sm text-zinc-300 mt-1">
                Update pricing, recipe notes, prep time, or dish photo
              </p>
            </div>
          </div>

          {fetching ? (
            <div className="p-12 text-center text-xs font-bold text-slate-400 uppercase tracking-widest">
              Loading dish details...
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5">
              {hasUnsavedEditDraft && serverItemData && (
                <div className="flex items-center justify-between gap-3 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 px-4 py-2.5 text-xs">
                  <span className="font-semibold text-amber-800 dark:text-amber-200">
                    {draftRestored
                      ? "Saved dish draft restored from this browser"
                      : "Unsaved dish edits auto-saved"}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      clearDraft(draftKey);
                      setDraftRestored(false);
                      setName(serverItemData.name);
                      setPrice(serverItemData.price);
                      setOriginalPrice(serverItemData.originalPrice);
                      setGst(serverItemData.gst);
                      setHasPackingFee(serverItemData.hasPackingFee);
                      setPackingFee(serverItemData.packingFee);
                      setPreparationTime(serverItemData.preparationTime);
                      setDailyQuantity(serverItemData.dailyQuantity);
                      setRemainingQuantity(serverItemData.remainingQuantity);
                      setCategory(serverItemData.category);
                      setType(serverItemData.type);
                      setDescription(serverItemData.description);
                      setBackendImage(null);
                      setFrontendImage(serverItemData.image);
                      glassToast("Unsaved dish edits discarded", "success");
                    }}
                    className="inline-flex items-center gap-1.5 font-bold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer shrink-0"
                  >
                    <FiRotateCcw size={13} /> Discard Draft
                  </button>
                </div>
              )}
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400 block mb-1.5">
                  Item Image
                </label>
                <label className="border-2 border-dashed border-slate-300 dark:border-zinc-700 hover:border-[#ff4d2d] bg-slate-50 dark:bg-zinc-800/40 rounded-2xl p-4 flex flex-col items-center justify-center cursor-pointer overflow-hidden transition-colors">
                  {frontendImage ? (
                    <img
                      src={frontendImage}
                      alt="item"
                      className="w-full h-48 object-cover rounded-xl"
                    />
                  ) : (
                    <>
                      <div className="w-12 h-12 rounded-2xl bg-orange-50 dark:bg-zinc-700 flex items-center justify-center mb-2 text-[#ff4d2d]">
                        <MdOutlineImage className="w-6 h-6" />
                      </div>
                      <p className="font-bold text-xs text-slate-700 dark:text-zinc-200">
                        Upload Item Image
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
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400 block mb-1.5">
                  Dish Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Enter item name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full h-12 px-4 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-800 focus:border-[#ff4d2d] outline-none transition-all text-sm font-medium"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400 block mb-1.5">
                    Selling Price (₹) *
                  </label>
                  <input
                    type="number"
                    required
                    placeholder="Enter price"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full h-12 px-4 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-800 focus:border-[#ff4d2d] outline-none transition-all text-sm font-medium"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400 block mb-1.5">
                    Original Price (₹)
                  </label>
                  <input
                    type="number"
                    placeholder="Optional strikeout"
                    value={originalPrice}
                    onChange={(e) => setOriginalPrice(e.target.value)}
                    className="w-full h-12 px-4 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-800 focus:border-[#ff4d2d] outline-none transition-all text-sm font-medium"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-slate-50/80 dark:bg-zinc-800/40 rounded-2xl border border-slate-200/70 dark:border-zinc-800">
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400 block mb-1.5">
                    GST (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    placeholder="e.g. 5"
                    value={gst}
                    onChange={(e) => setGst(e.target.value)}
                    className="w-full h-12 px-4 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 focus:border-[#ff4d2d] outline-none text-sm font-medium"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400 block mb-1.5">
                    Packaging Charges
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !hasPackingFee;
                      setHasPackingFee(next);
                      if (!next) setPackingFee("");
                    }}
                    className={`w-full h-12 px-4 rounded-xl border transition-all flex items-center justify-between cursor-pointer ${
                      hasPackingFee
                        ? "bg-orange-50 dark:bg-orange-950/40 border-[#ff4d2d] text-[#ff4d2d]"
                        : "bg-white dark:bg-zinc-800 border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300"
                    }`}
                  >
                    <span className="font-semibold text-xs">
                      {hasPackingFee ? "Packaging Charge Enabled" : "Add Packaging Charges"}
                    </span>
                    <div
                      className={`w-10 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                        hasPackingFee ? "bg-[#ff4d2d]" : "bg-slate-200 dark:bg-zinc-700"
                      }`}
                    >
                      <div
                        className={`w-4 h-4 bg-white rounded-full shadow-xs transform transition-transform ${
                          hasPackingFee ? "translate-x-5" : "translate-x-0"
                        }`}
                      />
                    </div>
                  </button>
                </div>

                {hasPackingFee && (
                  <div className="sm:col-span-2 pt-1">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400 block mb-1.5">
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
                        className="w-full h-12 pl-9 pr-4 rounded-xl border border-orange-300 dark:border-orange-800 bg-white dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 focus:border-[#ff4d2d] focus:ring-2 focus:ring-[#ff4d2d]/15 outline-none text-sm font-semibold"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400 block mb-1.5">
                    Category *
                  </label>
                  <input
                    type="text"
                    list="dish-categories"
                    placeholder="Enter or pick category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full h-12 px-4 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 focus:border-[#ff4d2d] outline-none text-sm font-medium"
                  />
                  <datalist id="dish-categories">
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400 block mb-1.5">
                    Preparation Time (Mins)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={preparationTime}
                    onChange={(e) => setPreparationTime(e.target.value)}
                    className="w-full h-12 px-4 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 focus:border-[#ff4d2d] outline-none text-sm font-medium"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-orange-50/50 dark:bg-zinc-800/40 rounded-2xl border border-orange-200/70 dark:border-zinc-800">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400 block">
                      Quantity Per Day
                    </label>
                    <span className="text-[11px] font-bold text-orange-600 dark:text-orange-400 tabular-nums">
                      {dailyQuantity !== "" ? `${dailyQuantity} / day` : "Unlimited"}
                    </span>
                  </div>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    placeholder="Leave blank for unlimited"
                    value={dailyQuantity}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDailyQuantity(val);
                      if (val === "") {
                        setRemainingQuantity("");
                      } else if (
                        serverItemData?.dailyQuantity === "" ||
                        remainingQuantity === ""
                      ) {
                        setRemainingQuantity(val);
                      }
                    }}
                    className="w-full h-12 px-4 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 focus:border-[#ff4d2d] outline-none text-sm font-medium"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400 block">
                      Remaining Today
                    </label>
                    {dailyQuantity !== "" && (
                      <button
                        type="button"
                        onClick={() => setRemainingQuantity(dailyQuantity)}
                        className="text-[11px] font-bold text-[#ff4d2d] hover:underline cursor-pointer"
                      >
                        Reset to {dailyQuantity}
                      </button>
                    )}
                  </div>
                  <input
                    type="number"
                    min="0"
                    max={dailyQuantity !== "" ? dailyQuantity : undefined}
                    step="1"
                    disabled={dailyQuantity === ""}
                    placeholder={dailyQuantity === "" ? "Unlimited" : "Available today"}
                    value={dailyQuantity === "" ? "" : remainingQuantity}
                    onChange={(e) => setRemainingQuantity(e.target.value)}
                    className="w-full h-12 px-4 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 focus:border-[#ff4d2d] outline-none text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400 block mb-1.5">
                  Food Type
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {["Veg", "Non-Veg"].map((foodType) => (
                    <button
                      key={foodType}
                      type="button"
                      onClick={() => setType(foodType)}
                      className={`h-11 rounded-xl font-bold text-xs transition-all border flex items-center justify-center gap-2 cursor-pointer ${
                        type === foodType
                          ? foodType === "Veg"
                            ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                            : "bg-rose-600 text-white border-rose-600 shadow-sm"
                          : "bg-slate-50 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 border-slate-200 dark:border-zinc-700"
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          type === foodType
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
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400 block mb-1.5">
                  Description
                </label>
                <textarea
                  rows={3}
                  placeholder="Enter description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 resize-none focus:border-[#ff4d2d] outline-none text-sm"
                />
              </div>

              <motion.button
                whileHover={!isLoading && isFormValid ? { scale: 1.01 } : {}}
                whileTap={!isLoading && isFormValid ? { scale: 0.98 } : {}}
                type="submit"
                disabled={isLoading || !isFormValid}
                className={`w-full h-13 rounded-2xl text-white font-extrabold text-sm flex items-center justify-center gap-2.5 transition-all ${
                  isLoading || !isFormValid
                    ? "bg-slate-300 dark:bg-zinc-800 text-slate-500 cursor-not-allowed"
                    : "bg-gradient-to-r from-[#ff4d2d] to-orange-500 cursor-pointer shadow-lg shadow-orange-500/20"
                }`}
              >
                <GrUpdate className={isLoading ? "animate-spin" : ""} size={15} />
                <span>{isLoading ? "Updating..." : "Update Dish"}</span>
              </motion.button>
            </form>
          )}
        </div>
      </motion.div>
    </div>
  );
};

export default EditItem;
