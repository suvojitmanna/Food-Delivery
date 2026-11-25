import { useEffect, useState, useMemo } from "react";
import { FaUtensils, FaCrown } from "react-icons/fa6";
import { IoArrowBackOutline } from "react-icons/io5";
import { FiCheck, FiSun, FiMoon } from "react-icons/fi";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { glassToast, serverUrl } from "../config";
import axios from "axios";
import { setMyShopData, setMyShops } from "../redux/ownerSlice";
import { toggleTheme } from "../redux/userSlice";
import ShopPartnershipStep from "../components/shop/ShopPartnershipStep";
import ShopDetailsFormStep from "../components/shop/ShopDetailsFormStep";

const ShopForm = ({ isNewMode, currentEditShop, city, myShops, setSearchParams }) => {
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const [showDetailsStep, setShowDetailsStep] = useState(!isNewMode);

  const hasExistingShops = Array.isArray(myShops) && myShops.length > 0;
  const [registrationType, setRegistrationType] = useState(
    isNewMode ? (hasExistingShops ? "existing-brand" : "independent") : "independent"
  );
  const [selectedBrandId, setSelectedBrandId] = useState(
    currentEditShop?._id || myShops?.[0]?._id || ""
  );
  const selectedBrand = useMemo(() => {
    return (
      myShops?.find((s) => s._id?.toString() === selectedBrandId?.toString()) ||
      myShops?.[0] ||
      null
    );
  }, [myShops, selectedBrandId]);

  const [availableShops, setAvailableShops] = useState([]);
  const [selectedFranchiseShopId, setSelectedFranchiseShopId] = useState("");
  const [fssaiNumber, setFssaiNumber] = useState(
    isNewMode ? "" : currentEditShop?.fssaiNumber || ""
  );
  const [gstNumber, setGstNumber] = useState(
    isNewMode ? "" : currentEditShop?.gstNumber || ""
  );

  const selectedFranchiseShop = useMemo(() => {
    return (
      availableShops.find(
        (s) => s._id?.toString() === selectedFranchiseShopId?.toString()
      ) || null
    );
  }, [availableShops, selectedFranchiseShopId]);

  const [name, setName] = useState(
    isNewMode
      ? hasExistingShops
        ? myShops[0]?.name || ""
        : ""
      : currentEditShop?.name || ""
  );
  const [outletName, setOutletName] = useState(
    isNewMode ? "" : currentEditShop?.outletName || ""
  );
  const replicateMenu = true;

  const [address, setAdress] = useState(
    isNewMode
      ? [
          city?.address_line1,
          city?.street || city?.road,
          city?.suburb,
          city?.city,
          city?.state,
          city?.country,
        ]
          .filter(Boolean)
          .join(", ")
      : currentEditShop?.address || ""
  );
  const [citys, setCitys] = useState(
    isNewMode ? city?.city || "" : currentEditShop?.city || ""
  );
  const [state, setState] = useState(
    isNewMode ? city?.state || "" : currentEditShop?.state || ""
  );
  const [description, setDescription] = useState(
    isNewMode
      ? hasExistingShops
        ? myShops[0]?.description || ""
        : ""
      : currentEditShop?.description || ""
  );
  const [openTime, setOpenTime] = useState(
    isNewMode ? "09:00" : currentEditShop?.openTime || "09:00"
  );
  const [closeTime, setCloseTime] = useState(
    isNewMode ? "22:00" : currentEditShop?.closeTime || "22:00"
  );
  const [scheduleForLater, setScheduleForLater] = useState(
    isNewMode ? false : Boolean(currentEditShop?.scheduleForLater)
  );
  const [backendImage, setBackendImage] = useState(null);
  const [frontendImage, setFrontendImage] = useState(
    isNewMode
      ? hasExistingShops
        ? myShops[0]?.image || null
        : null
      : currentEditShop?.image || null
  );
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!isNewMode) return;
    const fetchAvailableShops = async () => {
      try {
        const { data } = await axios.get(
          `${serverUrl}/api/shop/available-shops`,
          {
            withCredentials: true,
          }
        );
        if (data.success && Array.isArray(data.shops)) {
          setAvailableShops(data.shops);
        } else {
          setAvailableShops([]);
        }
      } catch (err) {
        console.error("Failed to fetch available shops:", err);
        setAvailableShops([]);
      }
    };
    fetchAvailableShops();
  }, [isNewMode]);

  const [position, setPosition] = useState([
    isNewMode
      ? Number(city?.lat || city?.latitude || 22.5726)
      : Number(currentEditShop?.location?.latitude) || 22.5726,
    isNewMode
      ? Number(city?.lon || city?.longitude || 88.3639)
      : Number(currentEditShop?.location?.longitude) || 88.3639,
  ]);
  const lat = position[0];
  const lon = position[1];

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isNewMode && !showDetailsStep) {
      setShowDetailsStep(true);
      return;
    }
    setIsLoading(true);
    try {
      const formData = new FormData();

      const finalName =
        isNewMode && registrationType === "existing-brand" && selectedBrand?.name
          ? selectedBrand.name
          : name;

      formData.append("name", finalName);
      formData.append("outletName", outletName || "");
      formData.append("address", address);
      formData.append("city", citys);
      formData.append("state", state);
      formData.append(
        "description",
        description ||
          (registrationType === "franchise"
            ? selectedFranchiseShop?.description || ""
            : selectedBrand?.description || "")
      );
      formData.append("latitude", lat);
      formData.append("longitude", lon);
      formData.append("openTime", openTime);
      formData.append("closeTime", closeTime);
      formData.append("scheduleForLater", scheduleForLater);
      formData.append("fssaiNumber", fssaiNumber || "");
      formData.append("gstNumber", gstNumber || "");

      if (isNewMode) {
        formData.append("isNewShop", "true");
        if (registrationType === "franchise") {
          formData.append("isFranchise", "true");
          if (selectedFranchiseShopId) {
            formData.append("sourceShopId", selectedFranchiseShopId);
          }
        } else if (
          registrationType === "existing-brand" &&
          selectedBrand?._id &&
          replicateMenu
        ) {
          formData.append("copyMenuFromShopId", selectedBrand._id);
        }
      } else if (currentEditShop?._id) {
        formData.append("shopId", currentEditShop._id);
      }

      if (backendImage instanceof File) {
        formData.append("image", backendImage);
      }

      const result = await axios.post(
        `${serverUrl}/api/shop/create-edit`,
        formData,
        { withCredentials: true }
      );

      dispatch(setMyShopData(result.data.shop));
      if (result.data.shops) {
        dispatch(setMyShops(result.data.shops));
      }
      setIsLoading(false);
      glassToast(
        isNewMode
          ? registrationType === "franchise"
            ? `Authorized Franchise "${finalName} (${outletName || citys})" created successfully! 🎉`
            : `New outlet "${finalName}${outletName ? ` (${outletName})` : ""}" registered in ${citys} 🎉`
          : "Shop details updated successfully!",
        "success"
      );
      navigate("/");
    } catch (error) {
      console.error("Save shop error:", error);
      setIsLoading(false);
      glassToast(error.response?.data?.message || "Failed to save shop", "error");
    }
  };

  const restaurantTypes = [
    {
      id: "franchise",
      badge: "Brand Franchise",
      badgeIcon: <FaCrown size={10} />,
      badgeClass: "text-[#ff4d2d] bg-orange-100 dark:bg-orange-950/60",
      title: "Authorized Franchise",
      description:
        "Search and select from any available restaurant or shop already created on the platform to automatically carry over its brand name and storefront image while all orders and payouts go directly to your account.",
      highlights: [
        "Pick from available shops",
        "Auto-fills name & image",
        "Direct outlet payouts",
      ],
      onSelect: () => {
        setRegistrationType("franchise");
        setSelectedFranchiseShopId("");
        setName("");
        setBackendImage(null);
        setFrontendImage(null);
        setDescription("");
      },
    },
    {
      id: "independent",
      badge: "Independent",
      badgeClass:
        "text-slate-600 dark:text-zinc-400 bg-slate-100 dark:bg-zinc-700",
      title: "Independent Restaurant",
      description:
        "Launch your own standalone restaurant, cafe, or cloud kitchen from scratch. Best suited when you want complete control over your restaurant name, storefront image, food categories, pricing, and custom menu with no franchise affiliation.",
      highlights: [
        "Custom brand & logo",
        "Build menu from scratch",
        "Full pricing control",
      ],
      onSelect: () => {
        setRegistrationType("independent");
        setSelectedFranchiseShopId("");
        setName("");
        setBackendImage(null);
        setFrontendImage(null);
        setDescription("");
      },
    },
    ...(hasExistingShops
      ? [
          {
            id: "existing-brand",
            badge: "My Brand Outlet",
            badgeClass:
              "text-emerald-700 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-950/60",
            title: "Add Branch to My Brand",
            description: (
              <>
                Open a new location for{" "}
                <strong>{selectedBrand?.name || "your brand"}</strong> in
                another area or city. Automatically carries over your brand
                identity, categories, and existing menu items so your new branch
                can go live faster.
              </>
            ),
            highlights: [
              "Shares brand identity",
              "Copies menu & categories",
              "Separate branch location",
            ],
            onSelect: () => {
              setRegistrationType("existing-brand");
              setSelectedFranchiseShopId("");
              if (selectedBrand) {
                setName(selectedBrand.name);
                if (!backendImage) setFrontendImage(selectedBrand.image || null);
              }
            },
          },
        ]
      : []),
  ];

  const activeTypeInfo = restaurantTypes.find((t) => t.id === registrationType);

  const handleSelectExistingBrand = (id) => {
    setSelectedBrandId(id);
    setSelectedFranchiseShopId("");
    const matched = myShops.find((s) => s._id?.toString() === id?.toString());
    if (matched) {
      setName(matched.name || "");
      if (!backendImage) setFrontendImage(matched.image || null);
      if (matched.description) setDescription(matched.description);
    }
  };

  return (
    <>
      <div className="bg-gradient-to-r from-[#ff4d2d] via-orange-500 to-amber-500 px-5 sm:px-8 py-5 sm:py-6 text-white relative overflow-hidden">
        <div className="absolute -top-12 -right-12 w-40 h-40 bg-white/10 rounded-full blur-2xl" />
        <div className="relative z-10 flex flex-col items-center text-center">
          <div className="w-13 h-13 rounded-2xl bg-white/20 backdrop-blur-md border border-white/20 flex items-center justify-center shadow-lg mb-2.5">
            <FaUtensils className="w-6 h-6 text-white" />
          </div>

          <h1 className="text-xl sm:text-2xl font-black tracking-tight">
            {isNewMode
              ? "Register New Outlet"
              : `Edit Shop: ${currentEditShop?.name || "Restaurant"}`}
          </h1>

          <p className="text-orange-50 text-xs sm:text-sm mt-1 max-w-md font-medium">
            {isNewMode
              ? "Expand your business by registering another shop or kitchen in a different city or location."
              : "Update your store information, operating hours, and schedule settings."}
          </p>
        </div>
      </div>

      {!isNewMode && myShops && myShops.length > 1 && (
        <div className="bg-orange-50/70 dark:bg-zinc-800/60 border-b border-orange-100 dark:border-zinc-800 px-5 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <span className="font-bold text-slate-700 dark:text-zinc-300">
            Select Outlet to Edit:
          </span>
          <div className="flex flex-wrap gap-2">
            {myShops.map((shopItem) => (
              <button
                key={shopItem._id}
                type="button"
                onClick={() =>
                  setSearchParams({ mode: "edit", shopId: shopItem._id })
                }
                className={`px-3 py-1.5 rounded-xl font-bold transition cursor-pointer flex items-center gap-1.5 ${
                  currentEditShop?._id === shopItem._id
                    ? "bg-[#ff4d2d] text-white shadow-xs"
                    : "bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 hover:border-orange-300"
                }`}
              >
                <span>{shopItem.name}</span>
                <span className="text-[10px] opacity-80">({shopItem.city})</span>
                {currentEditShop?._id === shopItem._id && <FiCheck size={12} />}
              </button>
            ))}
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="p-5 sm:p-7 space-y-5">
        {isNewMode && !showDetailsStep ? (
          <ShopPartnershipStep
            registrationType={registrationType}
            restaurantTypes={restaurantTypes}
            myShops={myShops}
            selectedBrandId={selectedBrandId}
            onSelectExistingBrand={handleSelectExistingBrand}
            onContinue={() => {
              setShowDetailsStep(true);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        ) : (
          <ShopDetailsFormStep
            isNewMode={isNewMode}
            registrationType={registrationType}
            activeTypeTitle={activeTypeInfo?.title}
            onChangeType={() => setShowDetailsStep(false)}
            fssaiNumber={fssaiNumber}
            setFssaiNumber={setFssaiNumber}
            gstNumber={gstNumber}
            setGstNumber={setGstNumber}
            position={position}
            setPosition={setPosition}
            lat={lat}
            lon={lon}
            name={name}
            setName={setName}
            outletName={outletName}
            setOutletName={setOutletName}
            frontendImage={frontendImage}
            setFrontendImage={setFrontendImage}
            setBackendImage={setBackendImage}
            citys={citys}
            setCitys={setCitys}
            state={state}
            setState={setState}
            address={address}
            setAdress={setAdress}
            openTime={openTime}
            setOpenTime={setOpenTime}
            closeTime={closeTime}
            setCloseTime={setCloseTime}
            scheduleForLater={scheduleForLater}
            setScheduleForLater={setScheduleForLater}
            description={description}
            setDescription={setDescription}
            availableShops={availableShops}
            selectedFranchiseShopId={selectedFranchiseShopId}
            setSelectedFranchiseShopId={setSelectedFranchiseShopId}
            isLoading={isLoading}
          />
        )}
      </form>
    </>
  );
};

const CreateEditShop = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const modeParam = searchParams.get("mode");
  const shopIdParam = searchParams.get("shopId");

  const { myShopData, myShops } = useSelector((state) => state.owner);
  const { city, theme } = useSelector((state) => state.user);
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const isNewMode =
    modeParam === "new" || (!myShopData && (!myShops || myShops.length === 0));

  const currentEditShop = useMemo(() => {
    if (isNewMode) return null;
    if (shopIdParam && myShops?.length > 0) {
      const match = myShops.find((s) => s._id === shopIdParam);
      if (match) return match;
    }
    return myShopData || (myShops?.length > 0 ? myShops[0] : null);
  }, [isNewMode, shopIdParam, myShops, myShopData]);

  const formKey = isNewMode ? "new" : currentEditShop?._id || "edit";

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-zinc-950 flex items-center justify-center px-4 pt-16 pb-8 sm:py-6 relative overflow-hidden font-sans transition-colors duration-200">
      <motion.button
        type="button"
        whileHover={{ x: -2 }}
        whileTap={{ scale: 0.94 }}
        onClick={() => navigate("/")}
        className="fixed top-4 left-4 sm:top-6 sm:left-6 z-30 w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-white/90 dark:bg-zinc-900/90 backdrop-blur-md shadow-md border border-slate-200/80 dark:border-zinc-800 flex items-center justify-center hover:border-[#ff4d2d] transition cursor-pointer"
        title="Back to Dashboard"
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
        transition={{ duration: 0.35 }}
        className="relative z-10 w-full max-w-2xl"
      >
        <div className="bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 shadow-2xl rounded-3xl overflow-hidden">
          <ShopForm
            key={formKey}
            isNewMode={isNewMode}
            currentEditShop={currentEditShop}
            city={city}
            myShops={myShops}
            setSearchParams={setSearchParams}
          />
        </div>
      </motion.div>
    </div>
  );
};

export default CreateEditShop;
