import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import axios from "axios";
import { AnimatePresence, motion } from "framer-motion";
import {
  FiAlertTriangle,
  FiArrowLeft,
  FiArrowRight,
  FiCheckCircle,
  FiClock,
  FiSave,
  FiShield,
} from "react-icons/fi";
import { MdOutlineDeliveryDining } from "react-icons/md";
import { serverUrl, glassToast } from "../config";
import { setUserData } from "../redux/userSlice";
import Nav from "../components/Nav";
import { RiderBottomNav } from "../components/deliveryBoyDashboard/index.js";
import DeliveryOnboardingStepper from "../components/partner/DeliveryOnboardingStepper";
import PartnerPersonalStep from "../components/partner/PartnerPersonalStep";
import PartnerVehicleStep from "../components/partner/PartnerVehicleStep";
import PartnerDocumentsStep from "../components/partner/PartnerDocumentsStep";
import PartnerContractStep from "../components/partner/PartnerContractStep";
import {
  DELIVERY_STEPS,
  isAdultDob,
  isValidAadhaar,
  isValidIfsc,
  isValidPan,
  isValidPhone,
  isValidPincode,
} from "../components/partner/deliveryOnboardingConstants";
import {
  clearDraft,
  getDraftKey,
  loadDraft,
  saveDraft,
} from "../utils/draftStorage";

const buildInitialFormState = (userData, draft) => {
  const savedCoords = userData?.location?.coordinates;
  const hasSavedCoords =
    Array.isArray(savedCoords) &&
    savedCoords.length === 2 &&
    (Number(savedCoords[0]) !== 0 || Number(savedCoords[1]) !== 0);

  const baseForm = {
    fullName: userData?.fullName || "",
    mobile: (userData?.mobile || "").replace(/\D/g, "").slice(-10),
    alternateMobile: userData?.alternateMobile || "",
    contactEmail: userData?.riderContact?.email || userData?.email || "",
    dateOfBirth: userData?.dateOfBirth || "",
    gender: userData?.gender || "Male",
    address: userData?.address || "",
    city: userData?.city || "",
    state: userData?.state || "",
    pincode: userData?.pincode || "",
    workZone: userData?.workZone || userData?.city || "",
    latitude: hasSavedCoords ? savedCoords[1] : 22.5726,
    longitude: hasSavedCoords ? savedCoords[0] : 88.3639,
    emergencyContact: {
      name: userData?.emergencyContact?.name || "",
      relation: userData?.emergencyContact?.relation || "Father",
      phone: userData?.emergencyContact?.phone || "",
    },
    vehicleType: userData?.vehicleType || "motorcycle",
    vehicleNumber: userData?.vehicleNumber || "",
    vehicleModel: userData?.vehicleModel || "",
    vehicleColor: userData?.vehicleColor || "",
    drivingLicenseNumber: userData?.drivingLicenseNumber || "",
    drivingLicenseExpiry: userData?.drivingLicenseExpiry || "",
    rcNumber: userData?.rcNumber || "",
    workType: userData?.workType || "full_time",
    preferredShift: userData?.preferredShift || "flexible",
    languagesKnown:
      Array.isArray(userData?.languagesKnown) &&
      userData.languagesKnown.length > 0
        ? userData.languagesKnown
        : ["English", "Hindi"],
    tshirtSize: userData?.tshirtSize || "L",
    hasHelmet: userData?.hasHelmet ?? true,
    hasThermalBag: userData?.hasThermalBag ?? false,
    aadhaarNumber: userData?.aadhaarNumber || "",
    panNumber: userData?.panNumber || "",
    panName: userData?.panName || userData?.fullName || "",
    bankDetails: {
      accountHolderName:
        userData?.bankDetails?.accountHolderName || userData?.fullName || "",
      bankName: userData?.bankDetails?.bankName || "",
      accountNumber: userData?.bankDetails?.accountNumber || "",
      ifscCode: userData?.bankDetails?.ifscCode || "",
      upiId: userData?.bankDetails?.upiId || "",
    },
    contractAccepted: Boolean(userData?.contractAccepted),
    contractSignedBy: userData?.contractSignedBy || userData?.fullName || "",
  };

  if (!draft?.form) return baseForm;
  return {
    ...baseForm,
    ...draft.form,
    emergencyContact: {
      ...baseForm.emergencyContact,
      ...(draft.form.emergencyContact || {}),
    },
    bankDetails: {
      ...baseForm.bankDetails,
      ...(draft.form.bankDetails || {}),
    },
  };
};

const buildInitialVerifiedEmail = (userData, draft) => {
  if (draft?.verifiedEmail) return draft.verifiedEmail;
  if (userData?.riderContact?.email && userData?.riderContact?.emailVerified) {
    return userData.riderContact.email.trim().toLowerCase();
  }
  if (userData?.email && userData?.isEmailVerified !== false) {
    return userData.email.trim().toLowerCase();
  }
  return "";
};

const PartnerRegistrationStudio = ({ userData }) => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const draftKey = useMemo(
    () => getDraftKey(userData?._id, "partner"),
    [userData?._id]
  );

  const initialDraft = useMemo(() => loadDraft(draftKey), [draftKey]);

  const [step, setStep] = useState(
    () => initialDraft?.step && initialDraft.step >= 1 && initialDraft.step <= 4
      ? initialDraft.step
      : 1
  );
  const [completedSteps, setCompletedSteps] = useState(
    () => (Array.isArray(initialDraft?.completedSteps) ? initialDraft.completedSteps : [])
  );
  const [form, setForm] = useState(() =>
    buildInitialFormState(userData, initialDraft)
  );
  const [verifiedEmail, setVerifiedEmail] = useState(() =>
    buildInitialVerifiedEmail(userData, initialDraft)
  );
  const [docFiles, setDocFiles] = useState({
    profilePhoto: null,
    aadhaarFrontDoc: null,
    aadhaarBackDoc: null,
    panDoc: null,
    drivingLicenseDoc: null,
    vehicleRcDoc: null,
    vehiclePhotoDoc: null,
    bankDoc: null,
    policeVerificationDoc: null,
  });

  const [submitting, setSubmitting] = useState(false);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  const onboardingStatus = userData?.deliveryOnboardingStatus || "not_submitted";
  const verificationNote = userData?.deliveryVerificationNote || "";
  const existingDocs = userData?.deliveryDocuments || {};

  useEffect(() => {
    const timer = setTimeout(() => {
      saveDraft(draftKey, {
        step,
        completedSteps,
        form,
        verifiedEmail,
      });
    }, 350);
    return () => clearTimeout(timer);
  }, [draftKey, step, completedSteps, form, verifiedEmail]);

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const updateNestedField = (parentKey, childKey, value) => {
    setForm((prev) => ({
      ...prev,
      [parentKey]: {
        ...prev[parentKey],
        [childKey]: value,
      },
    }));
  };

  const handleCoordsChange = (lat, lon) => {
    setForm((prev) => ({
      ...prev,
      latitude: lat,
      longitude: lon,
    }));
  };

  const handleSelectFile = (field, file) => {
    setDocFiles((prev) => ({ ...prev, [field]: file }));
  };

  const handleClearFile = (field) => {
    setDocFiles((prev) => ({ ...prev, [field]: null }));
  };

  const validateStep = (targetStep) => {
    if (targetStep === 1) {
      if (!form.fullName.trim()) {
        glassToast("Please enter your full legal name", "error");
        return false;
      }
      if (!isAdultDob(form.dateOfBirth)) {
        glassToast("You must be at least 18 years old", "error");
        return false;
      }
      if (!["Male", "Female", "Other"].includes(form.gender)) {
        glassToast("Please select your gender", "error");
        return false;
      }
      if (!isValidPhone(form.mobile)) {
        glassToast("Enter a valid 10-digit primary mobile number", "error");
        return false;
      }
      if (
        form.alternateMobile.trim() &&
        !isValidPhone(form.alternateMobile)
      ) {
        glassToast("Alternate mobile must be 10 digits", "error");
        return false;
      }
      const cleanEmail = (form.contactEmail || "").trim().toLowerCase();
      if (!cleanEmail) {
        glassToast("Enter your contact email address", "error");
        return false;
      }
      if (!verifiedEmail || verifiedEmail.trim().toLowerCase() !== cleanEmail) {
        glassToast("Please verify your contact email via OTP first", "error");
        return false;
      }
      if (!form.emergencyContact?.name?.trim()) {
        glassToast("Emergency contact name is required", "error");
        return false;
      }
      if (!isValidPhone(form.emergencyContact?.phone)) {
        glassToast("Emergency contact mobile must be 10 digits", "error");
        return false;
      }
      if (!form.city.trim() || !form.state.trim()) {
        glassToast("Please enter your city and state", "error");
        return false;
      }
      if (!isValidPincode(form.pincode)) {
        glassToast("Please enter a valid 6-digit pincode", "error");
        return false;
      }
      if (!form.address.trim()) {
        glassToast("Complete residential address is required", "error");
        return false;
      }
      return true;
    }

    if (targetStep === 2) {
      if (form.vehicleType !== "bicycle") {
        if ((form.vehicleNumber || "").trim().length < 6) {
          glassToast(
            "Enter a valid vehicle registration number (e.g. WB02AB1234)",
            "error"
          );
          return false;
        }
        if ((form.drivingLicenseNumber || "").trim().length < 8) {
          glassToast("Enter a valid Driving License number", "error");
          return false;
        }
      }
      return true;
    }

    if (targetStep === 3) {
      if (!isValidAadhaar(form.aadhaarNumber)) {
        glassToast("Enter a valid 12-digit Aadhaar number", "error");
        return false;
      }
      if (!isValidPan(form.panNumber)) {
        glassToast(
          "Enter a valid 10-character PAN number (e.g. ABCDE1234F)",
          "error"
        );
        return false;
      }
      if (!form.panName.trim()) {
        glassToast("Enter your exact full name printed on PAN card", "error");
        return false;
      }
      if (!form.bankDetails?.accountHolderName?.trim()) {
        glassToast("Bank account holder name is required", "error");
        return false;
      }
      if (!form.bankDetails?.bankName?.trim()) {
        glassToast("Bank name is required", "error");
        return false;
      }
      if (
        (form.bankDetails?.accountNumber || "").replace(/\D/g, "").length < 9
      ) {
        glassToast("Enter a valid 9–18 digit bank account number", "error");
        return false;
      }
      if (!isValidIfsc(form.bankDetails?.ifscCode)) {
        glassToast("Enter a valid 11-character IFSC code", "error");
        return false;
      }
      return true;
    }

    if (targetStep === 4) {
      if (!form.contractSignedBy.trim()) {
        glassToast("Type your full name for authorized e-signature", "error");
        return false;
      }
      if (!form.contractAccepted) {
        glassToast("Please accept the Delivery Partner Agreement", "error");
        return false;
      }
      return true;
    }

    return true;
  };

  const handleNext = () => {
    if (!validateStep(step)) return;
    setCompletedSteps((prev) =>
      prev.includes(step) ? prev : [...prev, step]
    );
    setStep((prev) => Math.min(4, prev + 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleBack = () => {
    setStep((prev) => Math.max(1, prev - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSaveManualDraft = () => {
    saveDraft(draftKey, { step, completedSteps, form, verifiedEmail });
    glassToast("Application draft saved locally", "success");
  };

  const handleSubmitApplication = async () => {
    if (!validateStep(1)) {
      setStep(1);
      return;
    }
    if (!validateStep(2)) {
      setStep(2);
      return;
    }
    if (!validateStep(3)) {
      setStep(3);
      return;
    }
    if (!validateStep(4)) {
      setStep(4);
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("fullName", form.fullName.trim());
      fd.append("mobile", form.mobile.trim());
      fd.append("alternateMobile", (form.alternateMobile || "").trim());
      fd.append("contactEmail", (form.contactEmail || "").trim().toLowerCase());
      fd.append("dateOfBirth", form.dateOfBirth);
      fd.append("gender", form.gender);
      fd.append("address", form.address.trim());
      fd.append("city", form.city.trim());
      fd.append("state", form.state.trim());
      fd.append("pincode", form.pincode.trim());
      fd.append("workZone", (form.workZone || form.city || "").trim());
      fd.append("latitude", String(form.latitude));
      fd.append("longitude", String(form.longitude));
      fd.append("emergencyContact", JSON.stringify(form.emergencyContact));

      fd.append("vehicleType", form.vehicleType);
      fd.append("vehicleNumber", (form.vehicleNumber || "").trim().toUpperCase());
      fd.append("vehicleModel", (form.vehicleModel || "").trim());
      fd.append("vehicleColor", (form.vehicleColor || "").trim());
      fd.append(
        "drivingLicenseNumber",
        (form.drivingLicenseNumber || "").trim().toUpperCase()
      );
      fd.append("drivingLicenseExpiry", form.drivingLicenseExpiry || "");
      fd.append("rcNumber", (form.rcNumber || "").trim().toUpperCase());
      fd.append("workType", form.workType);
      fd.append("preferredShift", form.preferredShift);
      fd.append("languagesKnown", JSON.stringify(form.languagesKnown || []));
      fd.append("tshirtSize", form.tshirtSize);
      fd.append("hasHelmet", String(Boolean(form.hasHelmet)));
      fd.append("hasThermalBag", String(Boolean(form.hasThermalBag)));

      fd.append("aadhaarNumber", form.aadhaarNumber.trim());
      fd.append("panNumber", form.panNumber.trim().toUpperCase());
      fd.append("panName", form.panName.trim());
      fd.append("bankDetails", JSON.stringify(form.bankDetails));

      fd.append("contractAccepted", "true");
      fd.append("contractSignedBy", form.contractSignedBy.trim());

      Object.entries(docFiles).forEach(([field, file]) => {
        if (file) {
          fd.append(field, file);
        }
      });

      const { data } = await axios.post(
        `${serverUrl}/api/user/delivery-onboarding`,
        fd,
        {
          withCredentials: true,
          headers: { "Content-Type": "multipart/form-data" },
        }
      );

      if (data?.success && data.user) {
        dispatch(setUserData(data.user));
        clearDraft(draftKey);
        setSubmittedSuccess(true);
        glassToast(
          data.message || "Delivery Partner KYC submitted to Admin!",
          "success"
        );
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    } catch (error) {
      glassToast(
        error.response?.data?.message ||
          "Failed to submit Delivery Partner application",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedSuccess) {
    return (
      <div className="min-h-screen bg-[#F4F5F7] dark:bg-[black] pb-28">
        <Nav />
        <div className="max-w-2xl mx-auto px-4 pt-24">
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-zinc-900 rounded-3xl border border-gray-100 dark:border-zinc-800 p-6 sm:p-8 shadow-lg text-center space-y-5"
          >
            <div className="w-16 h-16 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
              <FiClock size={30} />
            </div>
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/50">
                <FiShield size={12} /> Under Admin Review
              </span>
              <h2 className="text-2xl font-black text-gray-900 dark:text-white mt-3">
                Partner KYC Submitted Successfully!
              </h2>
              <p className="text-sm text-gray-500 dark:text-zinc-400 mt-2 leading-relaxed">
                Our Vingo HQ Fleet team is verifying your Aadhaar, PAN, vehicle, and bank payout credentials. Live order broadcasts unlock automatically once Admin approves your account.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-gray-50 dark:bg-zinc-800/60 border border-gray-100 dark:border-zinc-800 text-left space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-gray-500">Rider Name</span>
                <span className="font-bold text-gray-900 dark:text-white">
                  {form.fullName}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Vehicle</span>
                <span className="font-bold text-gray-900 dark:text-white uppercase">
                  {form.vehicleType === "bicycle"
                    ? "Bicycle / E-Cycle"
                    : `${form.vehicleType} • ${form.vehicleNumber}`}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Riding Hub</span>
                <span className="font-bold text-gray-900 dark:text-white">
                  {[form.workZone, form.city].filter(Boolean).join(", ")}
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigate("/")}
                className="flex-1 py-3 rounded-xl bg-[#E23744] hover:bg-rose-600 text-white font-bold text-sm shadow-sm cursor-pointer transition"
              >
                Go to Rider Dashboard
              </button>
              <button
                type="button"
                onClick={() => setSubmittedSuccess(false)}
                className="flex-1 py-3 rounded-xl bg-gray-100 dark:bg-zinc-800 text-gray-800 dark:text-zinc-200 font-bold text-sm hover:bg-gray-200 dark:hover:bg-zinc-700 cursor-pointer transition"
              >
                Review Submitted Details
              </button>
            </div>
          </motion.div>
        </div>
        <RiderBottomNav isDutyOnline={userData?.deliveryOnboardingStatus === "verified" && userData?.isDutyOnline !== false} />
      </div>
    );
  }

  const currentStepMeta = DELIVERY_STEPS[step - 1] || DELIVERY_STEPS[0];

  return (
    <div className="min-h-screen bg-[#F4F5F7] dark:bg-[black] pb-28">
      <Nav />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-20 sm:pt-20 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate("/")}
              className="w-10 h-10 rounded-xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 flex items-center justify-center text-gray-700 dark:text-zinc-200 hover:border-[#E23744] cursor-pointer transition"
              title="Back to Dashboard"
            >
              <FiArrowLeft size={18} />
            </button>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-[#E23744]">
                  <MdOutlineDeliveryDining size={14} />
                  Vingo Fleet Studio
                </span>
                {onboardingStatus === "verified" && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                    Verified Partner
                  </span>
                )}
                {onboardingStatus === "under_review" && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                    Under Review
                  </span>
                )}
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white">
                Delivery Partner Onboarding & KYC
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSaveManualDraft}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 text-xs font-bold text-gray-700 dark:text-zinc-200 hover:border-gray-300 cursor-pointer self-start sm:self-auto"
          >
            <FiSave size={14} />
            <span>Save Draft</span>
          </button>
        </div>

        {(onboardingStatus === "rejected" ||
          onboardingStatus === "suspended") && (
          <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 flex items-start gap-3">
            <FiAlertTriangle
              size={18}
              className="text-rose-600 shrink-0 mt-0.5"
            />
            <div className="text-xs space-y-1">
              <p className="font-black text-rose-800 dark:text-rose-200">
                {onboardingStatus === "rejected"
                  ? "Your previous KYC submission was rejected by Vingo Admin"
                  : "Your delivery partner account is currently suspended"}
              </p>
              <p className="text-rose-700 dark:text-rose-300">
                {verificationNote ||
                  "Please review and update your KYC documents, vehicle details, or bank info, then resubmit for Admin review."}
              </p>
            </div>
          </div>
        )}

        <DeliveryOnboardingStepper
          currentStep={step}
          completedSteps={completedSteps}
          onStepClick={(s) => setStep(s)}
        />

        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
          >
            {step === 1 && (
              <PartnerPersonalStep
                form={form}
                updateField={updateField}
                updateNestedField={updateNestedField}
                verifiedEmail={verifiedEmail}
                onEmailVerified={(email, updatedUser) => {
                  setVerifiedEmail((email || "").trim().toLowerCase());
                  if (updatedUser) dispatch(setUserData(updatedUser));
                }}
                profilePhotoFile={docFiles.profilePhoto}
                existingProfilePhoto={
                  existingDocs.profilePhoto || userData?.profilePic || ""
                }
                onSelectProfilePhoto={(file) =>
                  handleSelectFile("profilePhoto", file)
                }
                onClearProfilePhoto={() => handleClearFile("profilePhoto")}
                onCoordsChange={handleCoordsChange}
              />
            )}

            {step === 2 && (
              <PartnerVehicleStep form={form} updateField={updateField} />
            )}

            {step === 3 && (
              <PartnerDocumentsStep
                form={form}
                updateField={updateField}
                updateNestedField={updateNestedField}
                docFiles={docFiles}
                existingDocs={existingDocs}
                onSelectFile={handleSelectFile}
                onClearFile={handleClearFile}
              />
            )}

            {step === 4 && (
              <PartnerContractStep
                form={form}
                updateField={updateField}
                docFiles={docFiles}
                existingDocs={existingDocs}
                onJumpStep={(target) => setStep(target)}
              />
            )}
          </motion.div>
        </AnimatePresence>

        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-gray-100 dark:border-zinc-800 p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs text-gray-500 dark:text-zinc-400">
            <span className="font-bold text-gray-800 dark:text-zinc-200">
              {currentStepMeta.title}:
            </span>{" "}
            {currentStepMeta.subtitle}
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
            {step > 1 && (
              <button
                type="button"
                onClick={handleBack}
                className="px-4 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 text-xs font-bold text-gray-700 dark:text-zinc-200 hover:bg-gray-50 dark:hover:bg-zinc-800 inline-flex items-center gap-1.5 cursor-pointer transition"
              >
                <FiArrowLeft size={14} />
                <span>Previous</span>
              </button>
            )}

            {step < 4 ? (
              <button
                type="button"
                onClick={handleNext}
                className="px-5 py-2.5 rounded-xl bg-[#E23744] hover:bg-rose-600 text-white text-xs font-bold shadow-sm inline-flex items-center gap-1.5 cursor-pointer transition"
              >
                <span>Save & Continue</span>
                <FiArrowRight size={14} />
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmitApplication}
                className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-extrabold shadow-sm inline-flex items-center gap-1.5 cursor-pointer transition"
              >
                <FiCheckCircle size={15} />
                <span>
                  {submitting
                    ? "Submitting KYC..."
                    : onboardingStatus === "verified"
                      ? "Update Rider Profile"
                      : "Submit for Admin Verification"}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
      <RiderBottomNav isDutyOnline={onboardingStatus === "verified" && userData?.isDutyOnline !== false} />
    </div>
  );
};

const PartnerRegistration = () => {
  const { userData } = useSelector((state) => state.user);
  return (
    <PartnerRegistrationStudio
      key={userData?._id || "guest"}
      userData={userData}
    />
  );
};

export default PartnerRegistration;
