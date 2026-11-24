import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import axios from "axios";
import { serverUrl, glassToast } from "../config";
import { IoArrowBackOutline } from "react-icons/io5";
import { GrUpdate } from "react-icons/gr";
import { MdOutlineImage } from "react-icons/md";
import { FiSun, FiMoon } from "react-icons/fi";
import { useSelector, useDispatch } from "react-redux";
import { toggleTheme } from "../redux/userSlice";
import { setMyShopData, setMyShops } from "../redux/ownerSlice";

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
  const { theme } = useSelector((state) => state.user);

  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [originalPrice, setOriginalPrice] = useState("");
  const [gst, setGst] = useState("");
  const [hasPackingFee, setHasPackingFee] = useState(false);
  const [preparationTime, setPreparationTime] = useState(15);
  const [category, setCategory] = useState("");
  const [type, setType] = useState("Veg");
  const [description, setDescription] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [backendImage, setBackendImage] = useState(null);
  const [frontendImage, setFrontendImage] = useState("");

  useEffect(() => {
    const fetchItem = async () => {
      try {
        setFetching(true);
        const result = await axios.get(`${serverUrl}/api/item/${itemId}`, {
          withCredentials: true,
        });

        const item = result.data.item;
        setName(item.name || "");
        setPrice(item.price || "");
        setOriginalPrice(item.originalPrice || "");
        setGst(item.gst ?? "");
        setHasPackingFee(Boolean(item.hasPackingFee));
        setPreparationTime(item.preparationTime || 15);
        setCategory(item.category || "");
        setType(item.type === "Non Veg" ? "Non-Veg" : item.type || "Veg");
        setDescription(item.description || "");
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
    try {
      setIsLoading(true);
      const formData = new FormData();
      formData.append("name", name);
      formData.append("price", price);
      formData.append("category", category);
      formData.append("type", type);
      formData.append("description", description);
      formData.append("preparationTime", preparationTime);
      if (gst !== "") formData.append("gst", gst);
      formData.append("hasPackingFee", hasPackingFee);
      if (originalPrice) formData.append("originalPrice", originalPrice);
      if (backendImage) formData.append("image", backendImage);

      await axios.post(
        `${serverUrl}/api/item/edit-item/${itemId}`,
        formData,
        { withCredentials: true }
      );

      // Refresh shop data cleanly in Redux
      try {
        const shopRes = await axios.get(`${serverUrl}/api/shop/get-my`, {
          withCredentials: true,
        });
        if (shopRes.data?.shop) dispatch(setMyShopData(shopRes.data.shop));
        if (shopRes.data?.shops) dispatch(setMyShops(shopRes.data.shops));
      } catch {
        // Fallback still navigates cleanly
      }

      glassToast(`"${name}" updated successfully!`, "success");
      navigate("/");
    } catch (error) {
      console.error("Edit item error:", error);
      glassToast(error.response?.data?.message || "Failed to update dish", "error");
    } finally {
      setIsLoading(false);
    }
  };

  const isFormValid = name.trim() && price && category && type;

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-zinc-950 flex items-center justify-center px-4 py-12 sm:py-16 relative overflow-hidden transition-colors duration-200">
      <motion.button
        type="button"
        whileHover={{ x: -2 }}
        whileTap={{ scale: 0.94 }}
        onClick={() => navigate(-1)}
        className="fixed top-4 left-4 sm:top-6 sm:left-6 z-30 w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-white/90 dark:bg-zinc-900/90 backdrop-blur-md shadow-md border border-slate-200/80 dark:border-zinc-800 flex items-center justify-center hover:border-[#ff4d2d] transition cursor-pointer"
        title="Back"
      >
        <IoArrowBackOutline size={20} className="text-[#ff4d2d]" />
      </motion.button>

      <motion.button
        type="button"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => dispatch(toggleTheme())}
        className="fixed top-4 right-4 sm:top-6 sm:right-6 z-30 w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-white/90 dark:bg-zinc-900/90 backdrop-blur-md shadow-md border border-slate-200/80 dark:border-zinc-800 flex items-center justify-center text-slate-700 dark:text-amber-400 cursor-pointer"
        title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
      >
        {theme === "dark" ? <FiSun size={18} /> : <FiMoon size={18} />}
      </motion.button>

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-2xl"
      >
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
                    Extra Charges
                  </label>
                  <button
                    type="button"
                    onClick={() => setHasPackingFee(!hasPackingFee)}
                    className={`w-full h-12 px-4 rounded-xl border transition-all flex items-center justify-between cursor-pointer ${
                      hasPackingFee
                        ? "bg-orange-50 dark:bg-orange-950/40 border-[#ff4d2d] text-[#ff4d2d]"
                        : "bg-white dark:bg-zinc-800 border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300"
                    }`}
                  >
                    <span className="font-semibold text-xs">Apply ₹10 Packing Fee</span>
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
