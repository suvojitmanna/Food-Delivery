import { useState, useEffect, useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import Nav from "./Nav";
import { serverUrl } from "../config";
import { setUserData } from "../redux/userSlice";
import {
  FiAlertTriangle,
  FiCheckCircle,
  FiClock,
  FiPower,
  FiShield,
  FiXCircle,
} from "react-icons/fi";
import DeliveryBoyTrackOrder from "./deliveryBoyTrackOrder";
import toast from "react-hot-toast";
import socket from "../socket";
import useUpdateLocation from "../hooks/useUpdateLocation";
import {
  DeliveryStatusHeader,
  EarningsSummaryCard,
  AssignmentSkeleton,
  AssignmentCard,
  OtpVerifyModal,
  RiderBottomNav,
} from "./deliveryBoyDashboard/index.js";

const calculateDistance = (lat1, lon1, lat2, lon2) => {
  if (!lat1 || !lon1 || !lat2 || !lon2) return 0;
  const R = 6371;
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) *
    Math.cos(lat2 * (Math.PI / 180)) *
    Math.sin(dLon / 2) *
    Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return parseFloat((R * c).toFixed(1));
};

const DeliveryBoyDashboard = () => {
  useUpdateLocation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { userData } = useSelector((state) => state.user);
  const onboardingStatus = userData?.deliveryOnboardingStatus || "not_submitted";
  const isVerified = onboardingStatus === "verified";
  const isDutyOnline = isVerified && userData?.isDutyOnline !== false;
  const [togglingDuty, setTogglingDuty] = useState(false);
  const [locationName, setLocationName] = useState("Locating...");
  const [currentOrder, setCurrentOrder] = useState(null);
  const lon = userData?.location?.coordinates?.[0];
  const lat = userData?.location?.coordinates?.[1];
  const [availableAssignments, setAvailableAssignments] = useState([]);
  const [loadingAssignments, setLoadingAssignments] = useState(true);
  const [acceptingId, setAcceptingId] = useState(null);
  const [showOtpBox, setShowOtpBox] = useState(false);
  const [otp, setOtp] = useState("");
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [earningsSummary, setEarningsSummary] = useState(null);

  useEffect(() => {
    let isMounted = true;
    const fetchLocationName = async () => {
      if (lat == null || lon == null) {
        if (isMounted) setLocationName("Location unavailable");
        return;
      }

      try {
        const { data } = await axios.get(
          `https://nominatim.openstreetmap.org/reverse`,
          {
            params: {
              format: "json",
              lat,
              lon,
              addressdetails: 1,
              email: "your-dev-email@example.com",
            },
            headers: { Accept: "application/json" },
          },
        );

        if (isMounted) {
          const address = data.address;
          if (address) {
            const zone =
              address.suburb ||
              address.neighbourhood ||
              address.city ||
              address.town;
            const state = address.state;
            setLocationName(zone ? `${zone}, ${state}` : data.display_name);
          } else {
            setLocationName(data.display_name);
          }
        }
      } catch (error) {
        console.error("Geocoding Error:", error);
        if (isMounted) setLocationName("Failed to get location");
      }
    };
    fetchLocationName();
    return () => {
      isMounted = false;
    };
  }, [lat, lon]);

  const getAssignments = useCallback(async () => {
    try {
      setLoadingAssignments(true);
      const result = await axios.get(`${serverUrl}/api/order/get-assignment`, {
        withCredentials: true,
      });
      const assignments = result.data.assignments || result.data || [];
      const activeAssignments = assignments.filter((assignment) => {
        const status = assignment.status?.toLowerCase();
        return (
          status !== "delivered" &&
          status !== "completed" &&
          status !== "cancelled"
        );
      });
      setAvailableAssignments(activeAssignments);
    } catch (error) {
      console.error("Failed to fetch assignments:", error);
    } finally {
      setLoadingAssignments(false);
    }
  }, []);

  const getCurrentOrder = useCallback(async () => {
    try {
      const { data } = await axios.get(
        `${serverUrl}/api/order/get-current-order`,
        { withCredentials: true },
      );
      setCurrentOrder(data);
    } catch (error) {
      setCurrentOrder(null);
      console.error(
        "No current order or failed to fetch:",
        error.response?.status,
      );
    }
  }, []);

  const handleToggleDuty = async () => {
    if (!isVerified) {
      toast.error("Complete Admin KYC verification before going On Duty");
      navigate("/partner-registration");
      return;
    }
    setTogglingDuty(true);
    try {
      const nextDuty = !isDutyOnline;
      const { data } = await axios.post(
        `${serverUrl}/api/user/toggle-duty`,
        { isDutyOnline: nextDuty },
        { withCredentials: true },
      );
      if (data?.success && data.user) {
        dispatch(setUserData(data.user));
        toast.success(
          data.isDutyOnline
            ? "You are now On Duty! Live delivery requests enabled."
            : "You are now Off Duty. New broadcasts paused.",
        );
        if (data.isDutyOnline) {
          getAssignments();
        } else {
          setAvailableAssignments([]);
        }
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to toggle duty status",
      );
    } finally {
      setTogglingDuty(false);
    }
  };

  const handleAcceptOrder = async (assignmentId) => {
    try {
      setAcceptingId(assignmentId);
      await axios.get(`${serverUrl}/api/order/accept-order/${assignmentId}`, {
        withCredentials: true,
      });
      await getCurrentOrder();
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to accept order",
      );
      console.error(
        "Failed to accept order:",
        error.response?.data || error.message,
      );
    } finally {
      setAcceptingId(null);
    }
  };

  useEffect(() => {
    let ignore = false;
    const fetchInitialData = async () => {
      if (isVerified && isDutyOnline) {
        try {
          const result = await axios.get(`${serverUrl}/api/order/get-assignment`, {
            withCredentials: true,
          });
          const assignments = result.data.assignments || result.data || [];
          const activeAssignments = assignments.filter((assignment) => {
            const status = assignment.status?.toLowerCase();
            return (
              status !== "delivered" &&
              status !== "completed" &&
              status !== "cancelled"
            );
          });
          if (!ignore) setAvailableAssignments(activeAssignments);
        } catch (error) {
          if (!ignore) console.error("Failed to fetch assignments:", error);
        } finally {
          if (!ignore) setLoadingAssignments(false);
        }
      } else {
        await Promise.resolve();
        if (!ignore) {
          setAvailableAssignments([]);
          setLoadingAssignments(false);
        }
      }

      try {
        const { data } = await axios.get(
          `${serverUrl}/api/order/get-current-order`,
          { withCredentials: true },
        );
        if (!ignore) setCurrentOrder(data);
      } catch (error) {
        if (!ignore) {
          setCurrentOrder(null);
          console.error(
            "No current order or failed to fetch:",
            error.response?.status,
          );
        }
      }
    };

    fetchInitialData();
    return () => {
      ignore = true;
    };
  }, [isVerified, isDutyOnline]);

  useEffect(() => {
    if (!userData?._id) return;
    let ignore = false;
    const fetchEarningsSummary = async () => {
      try {
        const { data } = await axios.get(`${serverUrl}/api/order/delivery-earnings`, {
          withCredentials: true,
        });
        if (!ignore && data?.success && data.summary) {
          setEarningsSummary(data.summary);
        }
      } catch (error) {
        if (!ignore) {
          console.error("Failed to fetch earnings summary:", error.response?.status);
        }
      }
    };
    fetchEarningsSummary();
    return () => {
      ignore = true;
    };
  }, [userData?._id, currentOrder]);

  useEffect(() => {
    if (!userData?._id) return;
    if (!socket.connected) {
      socket.connect();
    }
    const handleNewAssignment = (data) => {
      if (data.sentTo && data.sentTo.toString() !== userData._id.toString()) {
        return;
      }
      setAvailableAssignments((prev) => {
        const id = (data.assignmentId || data._id)?.toString();
        if (prev.some((item) => (item.assignmentId || item._id)?.toString() === id)) {
          return prev;
        }
        return [data, ...prev];
      });
    };

    const handleAssignmentTaken = (data) => {
      setAvailableAssignments((prev) =>
        prev.filter(
          (item) =>
            (item.assignmentId || item._id)?.toString() !== data.assignmentId?.toString() &&
            item.orderId?.toString() !== data.orderId?.toString()
        )
      );
    };

    const handleOrderCancelled = (data) => {
      setCurrentOrder((prev) => {
        if (
          prev &&
          (prev.orderId?.toString() === data.orderId?.toString() ||
            prev._id?.toString() === data.orderId?.toString())
        ) {
          toast.error("⚠️ Order was cancelled by customer or restaurant");
          return null;
        }
        return prev;
      });
      setAvailableAssignments((prev) =>
        prev.filter((item) => item.orderId?.toString() !== data.orderId?.toString())
      );
    };

    const handleUpdateStatus = (data) => {
      if (data.status === "delivered" || data.status === "cancelled") {
        setCurrentOrder((prev) => {
          if (
            prev &&
            (prev.orderId?.toString() === data.orderId?.toString() ||
              prev._id?.toString() === data.orderId?.toString())
          ) {
            return null;
          }
          return prev;
        });
        setAvailableAssignments((prev) =>
          prev.filter((item) => item.orderId?.toString() !== data.orderId?.toString())
        );
      }
    };

    socket?.on("newAssignment", handleNewAssignment);
    socket?.on("assignment-taken", handleAssignmentTaken);
    socket?.on("order-cancelled", handleOrderCancelled);
    socket?.on("update-status", handleUpdateStatus);

    return () => {
      socket?.off("newAssignment", handleNewAssignment);
      socket?.off("assignment-taken", handleAssignmentTaken);
      socket?.off("order-cancelled", handleOrderCancelled);
      socket?.off("update-status", handleUpdateStatus);
    };
  }, [userData?._id]);

  const sendDeliveryOtp = async () => {
    setIsSendingOtp(true);
    try {
      await axios.post(
        `${serverUrl}/api/order/send-delivery-otp`,
        {
          orderId: currentOrder.orderId,
          shopOrderId: currentOrder.shopOrder._id,
        },
        { withCredentials: true },
      );
      setShowOtpBox(true);
      toast.success("OTP sent to the customer");
    } catch (error) {
      console.error("Failed to send OTP:", error);
      toast.error(error.response?.data?.message || "Failed to send OTP");
    } finally {
      setIsSendingOtp(false);
    }
  };

  const sendVerifyOtp = async () => {
    if (!otp.trim()) {
      toast.error("Please enter the OTP");
      return;
    }
    setIsVerifyingOtp(true);
    try {
      await axios.post(
        `${serverUrl}/api/order/send-verify-otp`,
        {
          orderId: currentOrder.orderId,
          shopOrderId: currentOrder.shopOrder._id,
          otp,
        },
        { withCredentials: true },
      );

      setShowOtpBox(false);
      setOtp("");
      setCurrentOrder(null);
      await getAssignments();
      await getCurrentOrder();

      toast.success("Order delivered successfully!");
    } catch (error) {
      console.error("Failed to verify OTP:", error);
      toast.error(
        error.response?.data?.message || "Invalid OTP. Please try again.",
      );
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  return (
    <div className="w-full min-h-screen bg-[#F4F5F7] dark:bg-black text-slate-800 dark:text-zinc-100 overflow-y-auto pb-28 font-sans transition-colors duration-200">
      <Nav />
      <div className="w-full max-w-xl mx-auto pt-24 sm:pt-28 px-4 flex flex-col gap-4">
        {!currentOrder ? (
          <>
            <DeliveryStatusHeader
              riderName={userData?.fullName}
              riderPhoto={userData?.deliveryDocuments?.profilePhoto || userData?.profilePic}
              vehicleType={userData?.vehicleType}
              locationName={locationName}
              requestsCount={availableAssignments.length}
              deliveryOnboardingStatus={onboardingStatus}
              isDutyOnline={isDutyOnline}
              togglingDuty={togglingDuty}
              onToggleDuty={handleToggleDuty}
              onOpenRegistration={() => navigate("/partner-registration")}
            />

            {!isVerified && (
              <div
                className={`rounded-2xl p-5 border shadow-sm space-y-4 ${
                  onboardingStatus === "under_review"
                    ? "bg-amber-50/80 dark:bg-amber-950/25 border-amber-200 dark:border-amber-900/50"
                    : onboardingStatus === "rejected" ||
                        onboardingStatus === "suspended"
                      ? "bg-rose-50/80 dark:bg-rose-950/25 border-rose-200 dark:border-rose-900/50"
                      : "bg-white dark:bg-zinc-900 border-rose-200/80 dark:border-zinc-800"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                      onboardingStatus === "under_review"
                        ? "bg-amber-500 text-white"
                        : onboardingStatus === "rejected" ||
                            onboardingStatus === "suspended"
                          ? "bg-rose-600 text-white"
                          : "bg-[#E23744] text-white"
                    }`}
                  >
                    {onboardingStatus === "under_review" ? (
                      <FiClock size={22} />
                    ) : onboardingStatus === "rejected" ? (
                      <FiXCircle size={22} />
                    ) : onboardingStatus === "suspended" ? (
                      <FiAlertTriangle size={22} />
                    ) : (
                      <FiShield size={22} />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="text-[10px] font-black uppercase tracking-widest text-[#E23744] dark:text-rose-400">
                      Vingo Partner KYC Gate
                    </span>
                    <h2 className="text-base font-black text-gray-900 dark:text-white mt-0.5">
                      {onboardingStatus === "under_review"
                        ? "KYC Under Admin Review"
                        : onboardingStatus === "rejected"
                          ? "KYC Verification Rejected"
                          : onboardingStatus === "suspended"
                            ? "Partner Account Suspended"
                            : "Complete Partner Registration to Start Earning"}
                    </h2>
                    <p className="text-xs text-gray-600 dark:text-zinc-300 mt-1 leading-relaxed">
                      {onboardingStatus === "under_review"
                        ? "Our fleet operations team is reviewing your Aadhaar, PAN, vehicle, and bank details. Live customer orders will unlock as soon as you are verified."
                        : onboardingStatus === "rejected" ||
                            onboardingStatus === "suspended"
                          ? userData?.deliveryVerificationNote ||
                            "Please review and update your KYC documents and resubmit for Admin verification."
                          : "Submit your personal details, GPS work zone, vehicle & Driving License, Aadhaar/PAN KYC, and Bank payout account in 4 quick steps."}
                    </p>
                  </div>
                </div>

                {onboardingStatus === "not_submitted" && (
                  <div className="grid grid-cols-2 gap-2 text-[11px] font-bold text-gray-700 dark:text-zinc-300">
                    {[
                      "1. Personal & GPS Zone",
                      "2. Vehicle, DL & Shift",
                      "3. Aadhaar, PAN & Bank",
                      "4. Partner Contract",
                    ].map((stepText) => (
                      <div
                        key={stepText}
                        className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-gray-50 dark:bg-zinc-800/70 border border-gray-100 dark:border-zinc-800"
                      >
                        <FiCheckCircle
                          size={13}
                          className="text-emerald-600 shrink-0"
                        />
                        <span className="truncate">{stepText}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => navigate("/partner-registration")}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#E23744] hover:bg-rose-600 text-white text-xs font-extrabold shadow-sm cursor-pointer transition"
                  >
                    {onboardingStatus === "under_review"
                      ? "View / Edit Submitted Application"
                      : onboardingStatus === "not_submitted"
                        ? "Complete Delivery Partner KYC ->"
                        : "Fix Details & Resubmit KYC"}
                  </button>
                </div>
              </div>
            )}

            <EarningsSummaryCard
              summary={earningsSummary}
              onNavigate={() => navigate("/delivery-earnings")}
            />

            <div className="flex flex-col gap-4 w-full mt-2">
              {!isVerified ? (
                <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-gray-100 dark:border-zinc-800 p-8 text-center space-y-2">
                  <FiShield
                    size={28}
                    className="mx-auto text-gray-300 dark:text-zinc-600"
                  />
                  <p className="text-sm font-black text-gray-900 dark:text-white">
                    Live Order Requests Locked
                  </p>
                  <p className="text-xs text-gray-500 dark:text-zinc-400">
                    Orders broadcast automatically here once your partner profile is Verified by Vingo Admin.
                  </p>
                </div>
              ) : !isDutyOnline ? (
                <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-gray-100 dark:border-zinc-800 p-8 text-center space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center mx-auto">
                    <FiPower size={24} />
                  </div>
                  <p className="text-base font-black text-gray-900 dark:text-white">
                    You Are Currently Off Duty
                  </p>
                  <p className="text-xs text-gray-500 dark:text-zinc-400 max-w-xs mx-auto">
                    Switch back On Duty whenever you are ready to receive nearby restaurant delivery requests.
                  </p>
                  <button
                    type="button"
                    disabled={togglingDuty}
                    onClick={handleToggleDuty}
                    className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer transition disabled:opacity-60"
                  >
                    {togglingDuty ? "Switching..." : "Go On Duty Now"}
                  </button>
                </div>
              ) : loadingAssignments ? (
                <AssignmentSkeleton />
              ) : availableAssignments.length > 0 ? (
                availableAssignments.map((assignment, index) => (
                  <AssignmentCard
                    key={assignment.assignmentId || index}
                    assignment={assignment}
                    lat={lat}
                    lon={lon}
                    calculateDistance={calculateDistance}
                    isAccepting={acceptingId === assignment.assignmentId}
                    onAccept={handleAcceptOrder}
                  />
                ))
              ) : (
                <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-gray-200/80 dark:border-zinc-800 py-14 px-6 flex flex-col items-center justify-center text-center gap-3 shadow-sm">
                  <div className="relative flex items-center justify-center w-20 h-20">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#E23744]/20" />
                    <span className="animate-pulse absolute inline-flex h-14 w-14 rounded-full bg-[#E23744]/25" />
                    <div className="relative w-12 h-12 rounded-full bg-[#E23744] text-white flex items-center justify-center shadow-lg shadow-rose-500/30">
                      <FiClock size={22} />
                    </div>
                  </div>
                  <p className="text-gray-900 dark:text-white font-black text-lg mt-1 tracking-tight">
                    Scanning for nearby orders...
                  </p>
                  <p className="text-gray-500 dark:text-zinc-400 text-xs max-w-xs leading-relaxed">
                    You&apos;re live in <span className="font-bold text-gray-700 dark:text-zinc-200">{locationName}</span>. New restaurant pings will appear here automatically.
                  </p>
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            <DeliveryBoyTrackOrder
              currentOrder={currentOrder}
              refreshCurrentOrder={getCurrentOrder}
            />

            <OtpVerifyModal
              showOtpBox={showOtpBox}
              setShowOtpBox={setShowOtpBox}
              currentOrder={currentOrder}
              isSendingOtp={isSendingOtp}
              sendDeliveryOtp={sendDeliveryOtp}
              otp={otp}
              setOtp={setOtp}
              isVerifyingOtp={isVerifyingOtp}
              sendVerifyOtp={sendVerifyOtp}
            />
          </>
        )}
      </div>

      {!currentOrder && (
        <RiderBottomNav
          requestsCount={availableAssignments.length}
          isDutyOnline={isDutyOnline}
        />
      )}
    </div>
  );
};

export default DeliveryBoyDashboard;
