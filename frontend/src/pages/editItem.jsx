import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import axios from "axios";
import { serverUrl } from "../config";
import { IoArrowBackOutline } from "react-icons/io5";
import { GrUpdate } from "react-icons/gr";
import { MdOutlineImage } from "react-icons/md";
import { FiSun, FiMoon } from "react-icons/fi";
import { useSelector, useDispatch } from "react-redux";
import { toggleTheme } from "../redux/userSlice";

const EditItem = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { itemId } = useParams();
  const { myShopData } = useSelector((state) => state.owner);
  const { theme } = useSelector((state) => state.user);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [category, setCategory] = useState("");
  const [type, setType] = useState("");
  const [description, setDescription] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [backendImage, setBackendImage] = useState(null);
  const [frontendImage, setFrontendImage] = useState("");

  useEffect(() => {
    const fetchItem = async () => {
      try {
        const result = await axios.get(`${serverUrl}/api/item/${itemId}`, {
          withCredentials: true,
        });

        const item = result.data.item;

        setName(item.name || "");
        setPrice(item.price || "");
        setCategory(item.category || "");
        setType(item.type || "");
        setDescription(item.description || "");
        setFrontendImage(item.image || "");
      } catch (error) {
        console.error("Fetch item error:", error);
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

      if (backendImage) {
        formData.append("image", backendImage);
      }

      await axios.post(
        `${serverUrl}/api/item/edit-item/${itemId}`,
        formData,
        {
          withCredentials: true,
        },
      );

      window.location.href = "/";
    } catch (error) {
      console.error("Edit item error:", error);
    } finally {
      setIsLoading(false);
    }
  };
  const isFormValid = name.trim() && price && category && type;
  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#0c0c0e] flex items-center justify-center px-4 py-10 sm:py-16 transition-colors duration-200">
      <motion.div
        whileHover={{ x: -3 }}
        whileTap={{ scale: 0.92 }}
        onClick={() => navigate(-1)}
        className="fixed top-5 left-5 z-30 cursor-pointer"
        title="Back"
      >
        <div className="w-11 h-11 rounded-full bg-white dark:bg-zinc-800 shadow-lg border border-orange-100 dark:border-zinc-700 flex items-center justify-center hover:bg-orange-50 dark:hover:bg-zinc-700 transition">
          <IoArrowBackOutline size={22} className="text-[#ff4d2d]" />
        </div>
      </motion.div>

      <motion.div
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => dispatch(toggleTheme())}
        className="fixed top-5 right-5 z-30 cursor-pointer"
        title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
      >
        <div className="w-11 h-11 rounded-full bg-white dark:bg-zinc-800 shadow-lg border border-orange-100 dark:border-zinc-700 flex items-center justify-center hover:bg-orange-50 dark:hover:bg-zinc-700 transition text-gray-700 dark:text-amber-400">
          {theme === "dark" ? <FiSun size={20} /> : <FiMoon size={20} />}
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 35 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-2xl"
      >
        <div className="bg-white dark:bg-zinc-900 shadow-2xl rounded-[30px] overflow-hidden border border-orange-100 dark:border-zinc-800">

          <div className="relative h-60 overflow-hidden">
            <img
              src={myShopData?.image}
              alt="item"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-black/45 flex flex-col justify-end px-8 py-6 text-white">
              <h1 className="text-3xl font-bold">Edit Item</h1>
              <p className="text-sm text-orange-100 mt-2">
                Update your food item details
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="p-8 space-y-6">

            <div>
              <label className="text-sm font-semibold text-gray-700 dark:text-zinc-300 block mb-2">
                Item Image
              </label>

              <label className="border-2 border-dashed border-orange-200 dark:border-zinc-700 bg-orange-50 dark:bg-zinc-800/40 hover:bg-orange-50/80 dark:hover:bg-zinc-800/70 rounded-3xl p-6 flex flex-col items-center justify-center cursor-pointer overflow-hidden transition-colors">
                {frontendImage ? (
                  <img
                    src={frontendImage}
                    alt="item"
                    className="w-full h-56 object-cover rounded-2xl"
                  />
                ) : (
                  <>
                    <div className="w-16 h-16 rounded-full bg-white dark:bg-zinc-700 shadow flex items-center justify-center mb-4">
                      <MdOutlineImage className="text-[#ff4d2d] w-8 h-8" />
                    </div>

                    <p className="font-semibold text-gray-700 dark:text-zinc-200">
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
              <label className="text-sm font-semibold text-gray-700 dark:text-zinc-300 block mb-2">
                Item Name
              </label>

              <input
                type="text"
                placeholder="Enter item name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-14 px-5 rounded-2xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-800 dark:text-zinc-100 placeholder:text-gray-400 dark:placeholder:text-zinc-500 focus:bg-white dark:focus:bg-zinc-800 focus:border-[#ff4d2d] outline-none transition-all"
              />
            </div>

            <div>
              <label className="text-sm font-semibold text-gray-700 dark:text-zinc-300 block mb-2">
                Price
              </label>

              <input
                type="number"
                placeholder="Enter price"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full h-14 px-5 rounded-2xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-800 dark:text-zinc-100 placeholder:text-gray-400 dark:placeholder:text-zinc-500 focus:bg-white dark:focus:bg-zinc-800 focus:border-[#ff4d2d] outline-none transition-all"
              />
            </div>

            <div>
              <label className="text-sm font-semibold text-gray-700 dark:text-zinc-300 block mb-2">
                Category
              </label>

              <input
                type="text"
                placeholder="Enter category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full h-14 px-5 rounded-2xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-800 dark:text-zinc-100 placeholder:text-gray-400 dark:placeholder:text-zinc-500 focus:bg-white dark:focus:bg-zinc-800 focus:border-[#ff4d2d] outline-none transition-all"
              />
            </div>

            <div>
              <label className="text-sm font-semibold text-gray-700 dark:text-zinc-300 block mb-2">
                Food Type
              </label>

              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full h-14 px-5 rounded-2xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-800 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-800 focus:border-[#ff4d2d] outline-none transition-all cursor-pointer"
              >
                <option value="" className="bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100">Select Type</option>
                <option value="Veg" className="bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100">Veg</option>
                <option value="Non Veg" className="bg-white dark:bg-zinc-900 text-gray-800 dark:text-zinc-100">Non Veg</option>
              </select>
            </div>

            <div>
              <label className="text-sm font-semibold text-gray-700 dark:text-zinc-300 block mb-2">
                Description
              </label>

              <textarea
                rows={4}
                placeholder="Enter description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full p-5 rounded-2xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-800 dark:text-zinc-100 placeholder:text-gray-400 dark:placeholder:text-zinc-500 resize-none focus:bg-white dark:focus:bg-zinc-800 focus:border-[#ff4d2d] outline-none transition-all"
              />
            </div>

            <motion.button
              whileHover={
                !isLoading
                  ? {
                    scale: 1.01,
                    boxShadow: "0px 20px 40px rgba(255, 77, 45, 0.25)",
                    filter: "brightness(1.04)",
                  }
                  : {}
              }
              whileTap={!isLoading ? { scale: 0.98 } : {}}
              transition={{ type: "spring", stiffness: 400, damping: 25 }}
              type="submit"
              disabled={isLoading}
              className={`relative overflow-hidden w-full h-14 rounded-2xl text-white font-semibold text-base tracking-wide flex items-center justify-center transition-all ${isLoading || !isFormValid
                  ? "bg-gray-300 dark:bg-zinc-800 text-gray-500 dark:text-zinc-500 cursor-not-allowed"
                  : "bg-gradient-to-r from-[#ff4d2d] to-orange-500 cursor-pointer shadow-lg shadow-orange-200 dark:shadow-none"
                }`}
            >
              {!isLoading && (
                <div className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full animate-[shimmer_2s_infinite]" />
              )}

              <AnimatePresence mode="wait" initial={false}>
                {isLoading ? (
                  <motion.span
                    key="loading"
                    initial={{ opacity: 0, y: 12, filter: "blur(4px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    exit={{ opacity: 0, y: -12, filter: "blur(4px)" }}
                    transition={{ duration: 0.2, ease: "easeInOut" }}
                    className="flex items-center justify-center gap-2.5"
                  >
                    <GrUpdate className="text-base animate-spin" />
                    <span>Updating...</span>
                  </motion.span>
                ) : (
                  <motion.span
                    key="idle"
                    initial={{ opacity: 0, y: -12, filter: "blur(4px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    exit={{ opacity: 0, y: 12, filter: "blur(4px)" }}
                    transition={{ duration: 0.2, ease: "easeInOut" }}
                    className="flex items-center justify-center gap-2.5"
                  >
                    <GrUpdate className="text-base" />
                    <span>Update Item</span>
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          </form>
        </div>
      </motion.div>
    </div>
  );
};

export default EditItem;
