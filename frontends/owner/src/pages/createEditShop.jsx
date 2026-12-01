import { useEffect, useRef, useState, useMemo } from "react";
import { FaUtensils, FaCrown } from "react-icons/fa6";
import { IoArrowBackOutline } from "react-icons/io5";
import { FiCheck, FiSun, FiMoon, FiCheckCircle, FiPlus, FiArrowRight, FiRotateCcw } from "react-icons/fi";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import axios from "axios";
import { glassToast, serverUrl } from "../config";
import { setMyShopData, setMyShops } from "../redux/ownerSlice";
import { toggleTheme } from "../redux/userSlice";
import {
  DRAFT_KEYS,
  clearDraft,
  hasDraft,
  readDraft,
  writeDraft,
} from "../utils/draftStorage";
import VingoOnboardingStepper from "../components/shop/VingoOnboardingStepper";
import ShopInfoStep from "../components/shop/ShopInfoStep";
import ShopMenuOpsStep from "../components/shop/ShopMenuOpsStep";
import ShopDocumentsStep from "../components/shop/ShopDocumentsStep";
import ShopContractStep from "../components/shop/ShopContractStep";
import {
  OPERATING_DAYS,
  SERVICE_TYPES,
  isValidFssai,
  isValidPan,
  isValidGst,
  isValidIfsc,
  isValidPhone,
} from "../components/shop/vingoOnboardingConstants";
import { isShopVerifiedStatus } from "../utils/shopStatus";

const ShopForm = ({
  formKey,
  isNewMode,
  currentEditShop,
  city,
  userData,
  myShops,
  setSearchParams,
  onResetDraft,
}) => {
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const hasExistingShops = Array.isArray(myShops) && myShops.length > 0;
  const draftKey = DRAFT_KEYS.shop(userData?._id, formKey);
  const [initialDraft] = useState(() => readDraft(draftKey));
  const [hasInitialSubDraft] = useState(() =>
    hasDraft(DRAFT_KEYS.shopSubInputs(draftKey))
  );
  const isSubmittedRef = useRef(false);

  const [defaultValues] = useState(() => ({
    registrationType: isNewMode
      ? hasExistingShops
        ? "existing-brand"
        : "independent"
      : "independent",
    selectedBrandId: currentEditShop?._id || myShops?.[0]?._id || "",
    currentStep: 1,
    completedSteps: isNewMode ? [] : [1, 2, 3, 4],
    selectedFranchiseShopId: "",
    name: isNewMode
      ? hasExistingShops
        ? myShops[0]?.name || ""
        : ""
      : currentEditShop?.name || "",
    outletName: isNewMode ? "" : currentEditShop?.outletName || "",
    description: isNewMode
      ? hasExistingShops
        ? myShops[0]?.description || ""
        : ""
      : currentEditShop?.description || "",
    address: isNewMode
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
      : currentEditShop?.address || "",
    citys: isNewMode ? city?.city || "" : currentEditShop?.city || "",
    state: isNewMode ? city?.state || "" : currentEditShop?.state || "",
    pincode: isNewMode ? "" : currentEditShop?.pincode || "",
    position: [
      isNewMode
        ? Number(city?.lat || city?.latitude || 22.5726)
        : Number(currentEditShop?.location?.latitude) || 22.5726,
      isNewMode
        ? Number(city?.lon || city?.longitude || 88.3639)
        : Number(currentEditShop?.location?.longitude) || 88.3639,
    ],
    ownerContact: {
      name: isNewMode
        ? userData?.fullName || ""
        : currentEditShop?.ownerContact?.name || userData?.fullName || "",
      phone: isNewMode
        ? userData?.mobile || ""
        : currentEditShop?.ownerContact?.phone || userData?.mobile || "",
      email: isNewMode
        ? userData?.email || ""
        : currentEditShop?.ownerContact?.email || userData?.email || "",
      extraEmails: isNewMode
        ? []
        : Array.isArray(currentEditShop?.ownerContact?.extraEmails)
          ? currentEditShop.ownerContact.extraEmails
          : [],
    },
    localVerifiedEmails: [],
    serviceType: isNewMode ? "both" : currentEditShop?.serviceType || "both",
    cuisines: isNewMode
      ? hasExistingShops
        ? myShops[0]?.cuisines?.length
          ? myShops[0].cuisines
          : myShops[0]?.categories || []
        : []
      : currentEditShop?.cuisines?.length
        ? currentEditShop.cuisines
        : currentEditShop?.categories || [],
    starterItems: [],
    openTime: isNewMode ? "09:00" : currentEditShop?.openTime || "09:00",
    closeTime: isNewMode ? "22:00" : currentEditShop?.closeTime || "22:00",
    deliveryTime: isNewMode ? 30 : currentEditShop?.deliveryTime || 30,
    openDays: isNewMode
      ? [...OPERATING_DAYS]
      : currentEditShop?.openDays?.length
        ? currentEditShop.openDays
        : [...OPERATING_DAYS],
    scheduleForLater: isNewMode
      ? false
      : Boolean(currentEditShop?.scheduleForLater),
    isCodEnabled: isNewMode ? true : currentEditShop?.isCodEnabled !== false,
    isOpen: isNewMode ? false : currentEditShop?.isOpen !== false,
    fssaiNumber: isNewMode ? "" : currentEditShop?.fssaiNumber || "",
    fssaiExpiry: isNewMode ? "" : currentEditShop?.fssaiExpiry || "",
    entityType: isNewMode
      ? "Proprietorship / Individual"
      : currentEditShop?.entityType || "Proprietorship / Individual",
    panNumber: isNewMode ? "" : currentEditShop?.panNumber || "",
    panName: isNewMode
      ? userData?.fullName || ""
      : currentEditShop?.panName || userData?.fullName || "",
    isGstRegistered: isNewMode
      ? false
      : Boolean(currentEditShop?.isGstRegistered || currentEditShop?.gstNumber),
    gstNumber: isNewMode ? "" : currentEditShop?.gstNumber || "",
    bankDetails: {
      accountHolderName: isNewMode
        ? userData?.fullName || ""
        : currentEditShop?.bankDetails?.accountHolderName ||
        userData?.fullName ||
        "",
      accountNumber: isNewMode
        ? ""
        : currentEditShop?.bankDetails?.accountNumber || "",
      ifscCode: isNewMode ? "" : currentEditShop?.bankDetails?.ifscCode || "",
      bankName: isNewMode ? "" : currentEditShop?.bankDetails?.bankName || "",
    },
    contractAccepted: isNewMode
      ? false
      : Boolean(currentEditShop?.contractAccepted),
    contractSignedBy: isNewMode
      ? userData?.fullName || ""
      : currentEditShop?.contractSignedBy || userData?.fullName || "",
  }));

  const [registrationType, setRegistrationType] = useState(
    () => initialDraft?.registrationType || defaultValues.registrationType
  );
  const [selectedBrandId, setSelectedBrandId] = useState(
    () => initialDraft?.selectedBrandId ?? defaultValues.selectedBrandId
  );
  const selectedBrand = useMemo(() => {
    return (
      myShops?.find((s) => s._id?.toString() === selectedBrandId?.toString()) ||
      myShops?.[0] ||
      null
    );
  }, [myShops, selectedBrandId]);

  const [currentStep, setCurrentStep] = useState(() =>
    Number.isInteger(initialDraft?.currentStep) &&
      initialDraft.currentStep >= 1 &&
      initialDraft.currentStep <= 4
      ? initialDraft.currentStep
      : defaultValues.currentStep
  );
  const [completedSteps, setCompletedSteps] = useState(() =>
    Array.isArray(initialDraft?.completedSteps)
      ? initialDraft.completedSteps
      : defaultValues.completedSteps
  );
  const [registeredShop, setRegisteredShop] = useState(null);

  const [availableShops, setAvailableShops] = useState([]);
  const [selectedFranchiseShopId, setSelectedFranchiseShopId] = useState(
    () =>
      initialDraft?.selectedFranchiseShopId ??
      defaultValues.selectedFranchiseShopId
  );

  const myShopIdSet = useMemo(() => {
    return new Set(
      (Array.isArray(myShops) ? myShops : [])
        .map((s) => s?._id?.toString())
        .filter(Boolean)
    );
  }, [myShops]);

  const franchiseAvailableShops = useMemo(() => {
    return availableShops.filter(
      (shopItem) => !myShopIdSet.has(shopItem?._id?.toString())
    );
  }, [availableShops, myShopIdSet]);

  const selectedFranchiseShop = useMemo(() => {
    return (
      franchiseAvailableShops.find(
        (s) => s._id?.toString() === selectedFranchiseShopId?.toString()
      ) || null
    );
  }, [franchiseAvailableShops, selectedFranchiseShopId]);

  const [name, setName] = useState(() => initialDraft?.name ?? defaultValues.name);
  const [outletName, setOutletName] = useState(
    () => initialDraft?.outletName ?? defaultValues.outletName
  );
  const [description, setDescription] = useState(
    () => initialDraft?.description ?? defaultValues.description
  );

  const [address, setAdress] = useState(
    () => initialDraft?.address ?? defaultValues.address
  );
  const [citys, setCitys] = useState(
    () => initialDraft?.citys ?? defaultValues.citys
  );
  const [state, setState] = useState(
    () => initialDraft?.state ?? defaultValues.state
  );
  const [pincode, setPincode] = useState(
    () => initialDraft?.pincode ?? defaultValues.pincode
  );
  const [position, setPosition] = useState(() =>
    Array.isArray(initialDraft?.position) &&
      initialDraft.position.length === 2 &&
      Number.isFinite(Number(initialDraft.position[0])) &&
      Number.isFinite(Number(initialDraft.position[1]))
      ? [Number(initialDraft.position[0]), Number(initialDraft.position[1])]
      : defaultValues.position
  );
  const lat = position[0];
  const lon = position[1];

  const [ownerContact, setOwnerContact] = useState(() =>
    initialDraft?.ownerContact && typeof initialDraft.ownerContact === "object"
      ? { ...defaultValues.ownerContact, ...initialDraft.ownerContact }
      : defaultValues.ownerContact
  );
  const [localVerifiedEmails, setLocalVerifiedEmails] = useState(() =>
    Array.isArray(initialDraft?.localVerifiedEmails)
      ? initialDraft.localVerifiedEmails
      : defaultValues.localVerifiedEmails
  );

  const isEmailVerifiedForOwner = (emailStr) => {
    const clean = (emailStr || "").trim().toLowerCase();
    if (!clean) return false;
    if (
      userData?.email?.trim().toLowerCase() === clean &&
      userData?.isEmailVerified !== false
    ) {
      return true;
    }
    if (
      (userData?.verifiedBusinessEmails || []).some(
        (e) => String(e).trim().toLowerCase() === clean
      )
    ) {
      return true;
    }
    if (
      currentEditShop?.ownerContact?.email?.trim().toLowerCase() === clean &&
      currentEditShop?.ownerContact?.emailVerified !== false
    ) {
      return true;
    }
    return localVerifiedEmails.includes(clean);
  };

  const isPrimaryEmailVerified = isEmailVerifiedForOwner(ownerContact.email);

  const handleEmailOtpVerified = (verifiedEmail, purpose) => {
    const clean = (verifiedEmail || "").trim().toLowerCase();
    if (!clean) return;
    setLocalVerifiedEmails((prev) =>
      prev.includes(clean) ? prev : [...prev, clean]
    );
    if (purpose === "extra") {
      setOwnerContact((prev) => {
        const currentExtras = Array.isArray(prev.extraEmails)
          ? prev.extraEmails
          : [];
        const exists = currentExtras.some(
          (item) =>
            (typeof item === "string" ? item : item?.email)?.toLowerCase() ===
            clean
        );
        if (exists || prev.email?.trim().toLowerCase() === clean) return prev;
        return {
          ...prev,
          extraEmails: [...currentExtras, { email: clean, verified: true }],
        };
      });
    } else {
      setOwnerContact((prev) => ({ ...prev, email: clean }));
    }
  };

  const handleRemoveExtraEmail = async (targetEmail) => {
    const clean = (targetEmail || "").trim().toLowerCase();
    setOwnerContact((prev) => ({
      ...prev,
      extraEmails: (prev.extraEmails || []).filter(
        (item) =>
          (typeof item === "string" ? item : item?.email)?.toLowerCase() !==
          clean
      ),
    }));
    if (currentEditShop?._id) {
      try {
        await axios.delete(`${serverUrl}/api/shop/extra-business-email`, {
          data: { email: clean, shopId: currentEditShop._id },
          withCredentials: true,
        });
      } catch (err) {
        console.error("Failed to remove extra email from shop:", err);
      }
    }
  };

  const [serviceType, setServiceType] = useState(
    () => initialDraft?.serviceType ?? defaultValues.serviceType
  );
  const [cuisines, setCuisines] = useState(() =>
    Array.isArray(initialDraft?.cuisines)
      ? initialDraft.cuisines
      : defaultValues.cuisines
  );

  const [backendImage, setBackendImage] = useState(null);
  const [frontendImage, setFrontendImage] = useState(
    isNewMode
      ? hasExistingShops
        ? myShops[0]?.image || null
        : null
      : currentEditShop?.image || null
  );
  const [menuImageFile, setMenuImageFile] = useState(null);
  const [menuImagePreview, setMenuImagePreview] = useState(
    isNewMode ? null : currentEditShop?.documents?.menuImage || null
  );
  const [starterItems, setStarterItems] = useState(() =>
    Array.isArray(initialDraft?.starterItems)
      ? initialDraft.starterItems
      : defaultValues.starterItems
  );

  const [openTime, setOpenTime] = useState(
    () => initialDraft?.openTime ?? defaultValues.openTime
  );
  const [closeTime, setCloseTime] = useState(
    () => initialDraft?.closeTime ?? defaultValues.closeTime
  );
  const [deliveryTime, setDeliveryTime] = useState(
    () => initialDraft?.deliveryTime ?? defaultValues.deliveryTime
  );
  const [openDays, setOpenDays] = useState(() =>
    Array.isArray(initialDraft?.openDays) && initialDraft.openDays.length > 0
      ? initialDraft.openDays
      : defaultValues.openDays
  );
  const [scheduleForLater, setScheduleForLater] = useState(() =>
    typeof initialDraft?.scheduleForLater === "boolean"
      ? initialDraft.scheduleForLater
      : defaultValues.scheduleForLater
  );
  const [isCodEnabled, setIsCodEnabled] = useState(() =>
    typeof initialDraft?.isCodEnabled === "boolean"
      ? initialDraft.isCodEnabled
      : defaultValues.isCodEnabled
  );
  const [isOpen, setIsOpen] = useState(() =>
    typeof initialDraft?.isOpen === "boolean"
      ? initialDraft.isOpen
      : defaultValues.isOpen
  );
  const canToggleShopOpen =
    !isNewMode && isShopVerifiedStatus(currentEditShop);

  const [fssaiNumber, setFssaiNumber] = useState(
    () => initialDraft?.fssaiNumber ?? defaultValues.fssaiNumber
  );
  const [fssaiExpiry, setFssaiExpiry] = useState(
    () => initialDraft?.fssaiExpiry ?? defaultValues.fssaiExpiry
  );
  const [fssaiDoc, setFssaiDoc] = useState(null);

  const [entityType, setEntityType] = useState(
    () => initialDraft?.entityType ?? defaultValues.entityType
  );
  const [panNumber, setPanNumber] = useState(
    () => initialDraft?.panNumber ?? defaultValues.panNumber
  );
  const [panName, setPanName] = useState(
    () => initialDraft?.panName ?? defaultValues.panName
  );
  const [panDoc, setPanDoc] = useState(null);

  const [isGstRegistered, setIsGstRegistered] = useState(() =>
    typeof initialDraft?.isGstRegistered === "boolean"
      ? initialDraft.isGstRegistered
      : defaultValues.isGstRegistered
  );
  const [gstNumber, setGstNumber] = useState(
    () => initialDraft?.gstNumber ?? defaultValues.gstNumber
  );
  const [gstDoc, setGstDoc] = useState(null);

  const [bankDetails, setBankDetails] = useState(() =>
    initialDraft?.bankDetails && typeof initialDraft.bankDetails === "object"
      ? { ...defaultValues.bankDetails, ...initialDraft.bankDetails }
      : defaultValues.bankDetails
  );
  const [bankDoc, setBankDoc] = useState(null);

  const [contractAccepted, setContractAccepted] = useState(() =>
    typeof initialDraft?.contractAccepted === "boolean"
      ? initialDraft.contractAccepted
      : defaultValues.contractAccepted
  );
  const [contractSignedBy, setContractSignedBy] = useState(
    () => initialDraft?.contractSignedBy ?? defaultValues.contractSignedBy
  );

  const [baselineSerialized] = useState(() => JSON.stringify(defaultValues));

  const draftPayload = useMemo(
    () => ({
      registrationType,
      selectedBrandId,
      currentStep,
      completedSteps,
      selectedFranchiseShopId,
      name,
      outletName,
      description,
      address,
      citys,
      state,
      pincode,
      position,
      ownerContact,
      localVerifiedEmails,
      serviceType,
      cuisines,
      starterItems,
      openTime,
      closeTime,
      deliveryTime,
      openDays,
      scheduleForLater,
      isCodEnabled,
      isOpen,
      fssaiNumber,
      fssaiExpiry,
      entityType,
      panNumber,
      panName,
      isGstRegistered,
      gstNumber,
      bankDetails,
      contractAccepted,
      contractSignedBy,
    }),
    [
      registrationType,
      selectedBrandId,
      currentStep,
      completedSteps,
      selectedFranchiseShopId,
      name,
      outletName,
      description,
      address,
      citys,
      state,
      pincode,
      position,
      ownerContact,
      localVerifiedEmails,
      serviceType,
      cuisines,
      starterItems,
      openTime,
      closeTime,
      deliveryTime,
      openDays,
      scheduleForLater,
      isCodEnabled,
      isOpen,
      fssaiNumber,
      fssaiExpiry,
      entityType,
      panNumber,
      panName,
      isGstRegistered,
      gstNumber,
      bankDetails,
      contractAccepted,
      contractSignedBy,
    ]
  );

  const draftSerialized = useMemo(
    () => JSON.stringify(draftPayload),
    [draftPayload]
  );

  const hasShopDraft =
    Boolean(initialDraft) ||
    hasInitialSubDraft ||
    draftSerialized !== baselineSerialized;

  useEffect(() => {
    if (isSubmittedRef.current || registeredShop) return;
    if (!initialDraft && draftSerialized === baselineSerialized) return;
    writeDraft(draftKey, draftPayload);
  }, [
    draftKey,
    registeredShop,
    draftPayload,
    draftSerialized,
    baselineSerialized,
    initialDraft,
  ]);

  const handleClearDraft = () => {
    isSubmittedRef.current = true;
    clearDraft(draftKey);
    clearDraft(DRAFT_KEYS.shopSubInputs(draftKey));
    glassToast("Saved form draft cleared", "success");
    onResetDraft?.();
  };

  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!isNewMode) return;
    const fetchAvailableShops = async () => {
      try {
        const { data } = await axios.get(
          `${serverUrl}/api/shop/available-shops`,
          { withCredentials: true }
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

  const restaurantTypes = [
    {
      id: "independent",
      badge: "Independent",
      badgeClass: "text-slate-700 dark:text-zinc-300 bg-slate-100 dark:bg-zinc-700",
      title: "Independent Restaurant",
      onSelect: () => {
        setRegistrationType("independent");
        setSelectedFranchiseShopId("");
        setName("");
        setBackendImage(null);
        setFrontendImage(null);
        setDescription("");
      },
    },
    {
      id: "franchise",
      badge: "Franchise",
      badgeIcon: <FaCrown size={9} />,
      badgeClass: "text-[#E23744] bg-rose-100 dark:bg-rose-950/60",
      title: "Authorized Franchise",
      onSelect: () => {
        setRegistrationType("franchise");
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
          badge: "My Brand",
          badgeClass:
            "text-emerald-700 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-950/60",
          title: "Expand My Brand",
          onSelect: () => {
            setRegistrationType("existing-brand");
            setSelectedFranchiseShopId("");
            if (selectedBrand) {
              setName(selectedBrand.name);
              if (!backendImage) setFrontendImage(selectedBrand.image || null);
              setDescription(selectedBrand.description || "");
              setCuisines(
                selectedBrand.cuisines?.length
                  ? selectedBrand.cuisines
                  : selectedBrand.categories || []
              );
            }
          },
        },
      ]
      : []),
  ];

  const handleSelectExistingBrand = (id) => {
    setSelectedBrandId(id);
    setSelectedFranchiseShopId("");
    const matched = myShops.find((s) => s._id?.toString() === id?.toString());
    if (matched) {
      setName(matched.name || "");
      if (!backendImage) setFrontendImage(matched.image || null);
      if (matched.description) setDescription(matched.description);
      setCuisines(
        matched.cuisines?.length ? matched.cuisines : matched.categories || []
      );
    }
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const markCompleted = (stepId) => {
    setCompletedSteps((prev) =>
      prev.includes(stepId) ? prev : [...prev, stepId]
    );
  };

  const validateStep = (stepId) => {
    const resolvedName =
      isNewMode && registrationType === "existing-brand" && selectedBrand?.name
        ? selectedBrand.name
        : name.trim();

    if (stepId === 1) {
      if (!resolvedName) {
        glassToast("Please enter your restaurant name.", "error");
        return false;
      }
      if (!citys.trim() || !state.trim() || !address.trim()) {
        glassToast("Please complete street address, city, and state.", "error");
        return false;
      }
      if (ownerContact.email.trim() && !isPrimaryEmailVerified) {
        glassToast(
          "Please verify your changed Business Email via OTP before continuing.",
          "error"
        );
        return false;
      }
      if (isNewMode) {
        if (!ownerContact.name.trim()) {
          glassToast("Please enter the owner / manager contact name.", "error");
          return false;
        }
        if (!isValidPhone(ownerContact.phone)) {
          glassToast("Please enter a valid 10-digit contact mobile number.", "error");
          return false;
        }
        if (!ownerContact.email.trim()) {
          glassToast("Please enter your official business email.", "error");
          return false;
        }
      }
      return true;
    }

    if (stepId === 2) {
      if (isNewMode && cuisines.length === 0) {
        glassToast("Select at least one cuisine offered by your restaurant.", "error");
        return false;
      }
      if (!backendImage && !frontendImage) {
        glassToast("Please upload a storefront or hero food photo.", "error");
        return false;
      }
      if (!openTime || !closeTime) {
        glassToast("Please set daily opening and closing timings.", "error");
        return false;
      }
      return true;
    }

    if (stepId === 3) {
      if (isNewMode || fssaiNumber.trim()) {
        if (!isValidFssai(fssaiNumber)) {
          glassToast("Please enter a valid 14-digit FSSAI license number.", "error");
          return false;
        }
      }
      if (isNewMode || panNumber.trim()) {
        if (!isValidPan(panNumber)) {
          glassToast("Please enter a valid 10-character PAN (e.g. ABCDE1234F).", "error");
          return false;
        }
      }
      if (isNewMode && !panName.trim()) {
        glassToast("Please enter the full legal name as per PAN.", "error");
        return false;
      }
      if (isGstRegistered && (!gstNumber.trim() || !isValidGst(gstNumber))) {
        glassToast("Please enter a valid 15-character GSTIN.", "error");
        return false;
      }
      if (isNewMode) {
        if (!bankDetails.accountHolderName.trim()) {
          glassToast("Please enter bank account holder name.", "error");
          return false;
        }
        if (bankDetails.accountNumber.trim().length < 9) {
          glassToast("Please enter a valid bank account number.", "error");
          return false;
        }
        if (!isValidIfsc(bankDetails.ifscCode)) {
          glassToast("Please enter a valid 11-character IFSC code (e.g. HDFC0001234).", "error");
          return false;
        }
      } else if (bankDetails.ifscCode.trim() && !isValidIfsc(bankDetails.ifscCode)) {
        glassToast("Please enter a valid 11-character IFSC code.", "error");
        return false;
      }
      return true;
    }

    if (stepId === 4) {
      if (isNewMode) {
        if (!contractSignedBy.trim()) {
          glassToast("Please enter the authorized signatory name.", "error");
          return false;
        }
        if (!contractAccepted) {
          glassToast("Please accept the Vingo Partner Contract to proceed.", "error");
          return false;
        }
      }
      return true;
    }

    return true;
  };

  const handleNextStep = (fromStep) => {
    if (!validateStep(fromStep)) return;
    markCompleted(fromStep);
    setCurrentStep(fromStep + 1);
    scrollToTop();
  };

  const handleStepSelect = (targetStep) => {
    if (isNewMode && targetStep > currentStep) {
      for (let s = currentStep; s < targetStep; s++) {
        if (!validateStep(s)) return;
        markCompleted(s);
      }
    }
    setCurrentStep(targetStep);
    scrollToTop();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    for (let s = 1; s <= 4; s++) {
      if (!validateStep(s)) {
        setCurrentStep(s);
        scrollToTop();
        return;
      }
    }

    setIsLoading(true);
    try {
      const formData = new FormData();

      const finalName =
        isNewMode && registrationType === "existing-brand" && selectedBrand?.name
          ? selectedBrand.name
          : name.trim();

      formData.append("name", finalName);
      formData.append("outletName", outletName || "");
      formData.append("address", address);
      formData.append("city", citys);
      formData.append("state", state);
      formData.append("pincode", pincode || "");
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
      formData.append("deliveryTime", String(Number(deliveryTime) || 30));
      formData.append("scheduleForLater", String(scheduleForLater));
      formData.append("isCodEnabled", String(isCodEnabled));
      if (canToggleShopOpen) {
        formData.append("isOpen", String(isOpen));
      }
      formData.append("serviceType", serviceType);
      formData.append("cuisines", JSON.stringify(cuisines));
      formData.append("openDays", JSON.stringify(openDays));
      formData.append("ownerContact", JSON.stringify(ownerContact));

      formData.append("fssaiNumber", fssaiNumber || "");
      formData.append("fssaiExpiry", fssaiExpiry || "");
      formData.append("entityType", entityType);
      formData.append("panNumber", panNumber || "");
      formData.append("panName", panName || "");
      formData.append("isGstRegistered", String(isGstRegistered));
      formData.append("gstNumber", isGstRegistered ? gstNumber || "" : "");
      formData.append("bankDetails", JSON.stringify(bankDetails));
      formData.append("contractAccepted", String(contractAccepted));
      formData.append("contractSignedBy", contractSignedBy || ownerContact.name || "");

      if (starterItems.length > 0 && isNewMode) {
        formData.append("starterItems", JSON.stringify(starterItems));
      }

      if (isNewMode) {
        formData.append("isNewShop", "true");
        if (registrationType === "franchise") {
          formData.append("isFranchise", "true");
          if (selectedFranchiseShopId) {
            formData.append("sourceShopId", selectedFranchiseShopId);
          }
        } else if (
          registrationType === "existing-brand" &&
          selectedBrand?._id
        ) {
          formData.append("copyMenuFromShopId", selectedBrand._id);
        }
      } else if (currentEditShop?._id) {
        formData.append("shopId", currentEditShop._id);
      }

      if (backendImage instanceof File) formData.append("image", backendImage);
      if (menuImageFile instanceof File) formData.append("menuImage", menuImageFile);
      if (fssaiDoc instanceof File) formData.append("fssaiDoc", fssaiDoc);
      if (panDoc instanceof File) formData.append("panDoc", panDoc);
      if (gstDoc instanceof File) formData.append("gstDoc", gstDoc);
      if (bankDoc instanceof File) formData.append("bankDoc", bankDoc);

      const result = await axios.post(
        `${serverUrl}/api/shop/create-edit`,
        formData,
        { withCredentials: true }
      );

      dispatch(setMyShopData(result.data.shop));
      if (result.data.shops) {
        dispatch(setMyShops(result.data.shops));
      }

      isSubmittedRef.current = true;
      clearDraft(draftKey);
      clearDraft(DRAFT_KEYS.shopSubInputs(draftKey));
      setIsLoading(false);
      markCompleted(4);

      if (isNewMode) {
        glassToast(
          `"${finalName}" submitted! Pending Vingo Admin verification before going live.`,
          "success"
        );
        setRegisteredShop(result.data.shop);
        scrollToTop();
      } else {
        glassToast("Restaurant partner details updated successfully!", "success");
        navigate("/");
      }
    } catch (error) {
      console.error("Save shop error:", error);
      setIsLoading(false);
      glassToast(error.response?.data?.message || "Failed to save restaurant", "error");
    }
  };

  if (registeredShop) {
    const serviceLabel =
      SERVICE_TYPES.find((s) => s.id === registeredShop.serviceType)?.title ||
      "Delivery & Dining";

    return (
      <div className="bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-3xl p-6 sm:p-10 shadow-xl max-w-2xl mx-auto text-center space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
          <FiCheckCircle size={34} />
        </div>

        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-950/50 border border-amber-200/70 dark:border-amber-900/50 text-[11px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-300">
            Pending Vingo Admin Verification
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-3">
            {registeredShop.name} Submitted for Review!
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mt-1.5 max-w-md mx-auto">
            Your restaurant details, KYC/bank documents, and partner contract are saved. Your outlet will stay offline and hidden from customers until Vingo Admin verifies and approves it.
          </p>
        </div>

        <div className="bg-slate-50 dark:bg-zinc-800/60 rounded-2xl p-4 border border-slate-200/70 dark:border-zinc-700/70 text-left grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <span className="text-[10px] font-bold uppercase text-slate-400 block">
              Outlet Location
            </span>
            <p className="font-bold text-slate-800 dark:text-zinc-100 mt-0.5">
              {[registeredShop.outletName, registeredShop.city, registeredShop.state]
                .filter(Boolean)
                .join(", ")}
            </p>
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase text-slate-400 block">
              Service Mode
            </span>
            <p className="font-bold text-slate-800 dark:text-zinc-100 mt-0.5">
              {serviceLabel}
            </p>
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase text-slate-400 block">
              FSSAI License
            </span>
            <p className="font-bold text-emerald-700 dark:text-emerald-400 mt-0.5 tabular-nums">
              {registeredShop.fssaiNumber || "Submitted"}
            </p>
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase text-slate-400 block">
              Menu Dishes Loaded
            </span>
            <p className="font-bold text-slate-800 dark:text-zinc-100 mt-0.5">
              {registeredShop.items?.length || 0} dishes
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-1">
          <button
            type="button"
            onClick={() => navigate("/add-item")}
            className="px-6 h-12 rounded-2xl border border-slate-200 dark:border-zinc-700 text-slate-800 dark:text-zinc-100 font-extrabold text-sm flex items-center justify-center gap-2 hover:bg-slate-50 dark:hover:bg-zinc-800 transition cursor-pointer"
          >
            <FiPlus size={16} />
            <span>Add More Menu Dishes</span>
          </button>
          <button
            type="button"
            onClick={() => navigate("/")}
            className="px-7 h-12 rounded-2xl bg-[#E23744] hover:bg-[#cc2c39] text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg shadow-rose-500/20 transition cursor-pointer"
          >
            <span>Open Partner Dashboard</span>
            <FiArrowRight size={16} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-[#E23744] via-[#ef4f5f] to-[#ff4d2d] rounded-3xl px-5 sm:px-8 py-5 sm:py-6 text-white shadow-lg shadow-rose-500/15 relative overflow-hidden">
        <div className="absolute -top-10 -right-10 w-44 h-44 bg-white/10 rounded-full blur-2xl" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">

            <motion.button
              type="button"
              whileHover={{ x: -2 }}
              whileTap={{ scale: 0.94 }}
              onClick={() => navigate("/")}
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-white/20 hover:bg-white/30 backdrop-blur-md border border-white/25 flex items-center justify-center text-white transition cursor-pointer shrink-0"
              title="Back to Dashboard"
            >
              <IoArrowBackOutline size={20} />
            </motion.button>
            
            <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-md border border-white/25 flex items-center justify-center shrink-0">
              <FaUtensils className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-[0.2em] text-rose-100 block">
                {isNewMode ? "Vingo Restaurant Onboarding" : "Partner Outlet Settings"}
              </span>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight">
                {isNewMode
                  ? "Partner with Vingo — Register Your Restaurant"
                  : `Edit Outlet: ${currentEditShop?.name || "Restaurant"}`}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {hasShopDraft && (
              <button
                type="button"
                onClick={handleClearDraft}
                className="inline-flex items-center gap-1.5 text-xs font-bold bg-white text-[#E23744] hover:bg-rose-50 rounded-xl px-3.5 py-2 shadow-sm transition cursor-pointer"
                title="Clear locally saved form inputs"
              >
                <FiRotateCcw size={13} />
                <span>{initialDraft ? "Discard Draft" : "Clear Draft"}</span>
              </button>
            )}
            <div className="text-xs font-bold bg-white/15 backdrop-blur-md border border-white/20 rounded-xl px-3.5 py-2">
              {isNewMode
                ? "Go live in 4 simple steps"
                : "Update info, menu, KYC & bank details"}
            </div>
          </div>
        </div>
      </div>

      {!isNewMode && myShops && myShops.length > 1 && (
        <div className="bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 text-xs shadow-2xs">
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
                className={`px-3 py-1.5 rounded-xl font-bold transition cursor-pointer flex items-center gap-1.5 ${currentEditShop?._id === shopItem._id
                  ? "bg-[#E23744] text-white shadow-xs"
                  : "bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 hover:bg-rose-50"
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 lg:sticky lg:top-20">
          <VingoOnboardingStepper
            currentStep={currentStep}
            completedSteps={completedSteps}
            onStepSelect={handleStepSelect}
            isNewMode={isNewMode}
          />
        </div>

        <form onSubmit={handleSubmit} className="lg:col-span-8">
          {currentStep === 1 && (
            <ShopInfoStep
              isNewMode={isNewMode}
              registrationType={registrationType}
              restaurantTypes={restaurantTypes}
              myShops={myShops}
              selectedBrandId={selectedBrandId}
              onSelectExistingBrand={handleSelectExistingBrand}
              name={name}
              setName={setName}
              outletName={outletName}
              setOutletName={setOutletName}
              description={description}
              setDescription={setDescription}
              position={position}
              setPosition={setPosition}
              lat={lat}
              lon={lon}
              citys={citys}
              setCitys={setCitys}
              state={state}
              setState={setState}
              pincode={pincode}
              setPincode={setPincode}
              address={address}
              setAdress={setAdress}
              ownerContact={ownerContact}
              setOwnerContact={setOwnerContact}
              currentShopId={currentEditShop?._id}
              isPrimaryEmailVerified={isPrimaryEmailVerified}
              onEmailOtpVerified={handleEmailOtpVerified}
              onRemoveExtraEmail={handleRemoveExtraEmail}
              availableShops={franchiseAvailableShops}
              selectedFranchiseShopId={selectedFranchiseShopId}
              setSelectedFranchiseShopId={setSelectedFranchiseShopId}
              setFrontendImage={setFrontendImage}
              setBackendImage={setBackendImage}
              setCuisines={setCuisines}
              setServiceType={setServiceType}
              draftScopeKey={draftKey}
              onNext={() => handleNextStep(1)}
            />
          )}

          {currentStep === 2 && (
            <ShopMenuOpsStep
              isNewMode={isNewMode}
              registrationType={registrationType}
              serviceType={serviceType}
              setServiceType={setServiceType}
              cuisines={cuisines}
              setCuisines={setCuisines}
              frontendImage={frontendImage}
              setFrontendImage={setFrontendImage}
              setBackendImage={setBackendImage}
              menuImagePreview={menuImagePreview}
              setMenuImagePreview={setMenuImagePreview}
              setMenuImageFile={setMenuImageFile}
              starterItems={starterItems}
              setStarterItems={setStarterItems}
              openTime={openTime}
              setOpenTime={setOpenTime}
              closeTime={closeTime}
              setCloseTime={setCloseTime}
              deliveryTime={deliveryTime}
              setDeliveryTime={setDeliveryTime}
              openDays={openDays}
              setOpenDays={setOpenDays}
              scheduleForLater={scheduleForLater}
              setScheduleForLater={setScheduleForLater}
              isCodEnabled={isCodEnabled}
              setIsCodEnabled={setIsCodEnabled}
              canToggleShopOpen={canToggleShopOpen}
              isOpen={isOpen}
              setIsOpen={setIsOpen}
              draftScopeKey={draftKey}
              onBack={() => {
                setCurrentStep(1);
                scrollToTop();
              }}
              onNext={() => handleNextStep(2)}
            />
          )}

          {currentStep === 3 && (
            <ShopDocumentsStep
              fssaiNumber={fssaiNumber}
              setFssaiNumber={setFssaiNumber}
              fssaiExpiry={fssaiExpiry}
              setFssaiExpiry={setFssaiExpiry}
              fssaiDoc={fssaiDoc}
              setFssaiDoc={setFssaiDoc}
              entityType={entityType}
              setEntityType={setEntityType}
              panNumber={panNumber}
              setPanNumber={setPanNumber}
              panName={panName}
              setPanName={setPanName}
              panDoc={panDoc}
              setPanDoc={setPanDoc}
              isGstRegistered={isGstRegistered}
              setIsGstRegistered={setIsGstRegistered}
              gstNumber={gstNumber}
              setGstNumber={setGstNumber}
              gstDoc={gstDoc}
              setGstDoc={setGstDoc}
              bankDetails={bankDetails}
              setBankDetails={setBankDetails}
              bankDoc={bankDoc}
              setBankDoc={setBankDoc}
              existingDocs={currentEditShop?.documents}
              onBack={() => {
                setCurrentStep(2);
                scrollToTop();
              }}
              onNext={() => handleNextStep(3)}
            />
          )}

          {currentStep === 4 && (
            <ShopContractStep
              isNewMode={isNewMode}
              isLoading={isLoading}
              name={
                isNewMode &&
                  registrationType === "existing-brand" &&
                  selectedBrand?.name
                  ? selectedBrand.name
                  : name
              }
              outletName={outletName}
              address={address}
              citys={citys}
              state={state}
              pincode={pincode}
              ownerContact={ownerContact}
              serviceType={serviceType}
              cuisines={cuisines}
              openTime={openTime}
              closeTime={closeTime}
              openDays={openDays}
              starterItems={starterItems}
              frontendImage={frontendImage}
              fssaiNumber={fssaiNumber}
              panNumber={panNumber}
              isGstRegistered={isGstRegistered}
              gstNumber={gstNumber}
              bankDetails={bankDetails}
              contractAccepted={contractAccepted}
              setContractAccepted={setContractAccepted}
              contractSignedBy={contractSignedBy}
              setContractSignedBy={setContractSignedBy}
              onJumpToStep={(step) => {
                setCurrentStep(step);
                scrollToTop();
              }}
              onBack={() => {
                setCurrentStep(3);
                scrollToTop();
              }}
            />
          )}
        </form>
      </div>
    </div>
  );
};

const CreateEditShop = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const modeParam = searchParams.get("mode");
  const shopIdParam = searchParams.get("shopId");

  const { myShopData, myShops } = useSelector((state) => state.owner);
  const { userData, city, theme } = useSelector((state) => state.user);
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

  const [draftVersion, setDraftVersion] = useState(0);
  const formKey = isNewMode ? "new" : currentEditShop?._id || "edit";

  return (
    <div className="min-h-full bg-[#F8FAFC] dark:bg-zinc-950 px-3 sm:px-6 pt-5 sm:pt-6 pb-12 relative font-sans transition-colors duration-200">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="relative z-10 w-full max-w-6xl mx-auto"
      >
        <ShopForm
          key={`${formKey}-${draftVersion}`}
          formKey={formKey}
          isNewMode={isNewMode}
          currentEditShop={currentEditShop}
          city={city}
          userData={userData}
          myShops={myShops}
          setSearchParams={setSearchParams}
          onResetDraft={() => setDraftVersion((v) => v + 1)}
        />
      </motion.div>
    </div>
  );
};

export default CreateEditShop;
