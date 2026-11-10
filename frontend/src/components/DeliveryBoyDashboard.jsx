import { useState, useEffect, useCallback } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import Nav from "./Nav";
import { serverUrl } from "../config";
import { FiClock } from "react-icons/fi";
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
  const navigate = useNavigate();
  const { userData } = useSelector((state) => state.user);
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

  const handleAcceptOrder = async (assignmentId) => {
    try {
      setAcceptingId(assignmentId);
      await axios.get(`${serverUrl}/api/order/accept-order/${assignmentId}`, {
        withCredentials: true,
      });
      await getCurrentOrder();
    } catch (error) {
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
  }, []);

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
      const result = await axios.post(
        `${serverUrl}/api/order/send-delivery-otp`,
        {
          orderId: currentOrder.orderId,
          shopOrderId: currentOrder.shopOrder._id,
        },
        { withCredentials: true },
      );
      console.log("OTP Sent:", result.data);
      setShowOtpBox(true);
      toast.success("OTP sent to the customer");
    } catch (error) {
      console.log("Failed to send OTP:", error);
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
      console.log("Failed to verify OTP:", error);
      toast.error(
        error.response?.data?.message || "Invalid OTP. Please try again.",
      );
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  return (
    <div className="w-full min-h-screen bg-[#FAF9F6] dark:bg-[#0c0c0e] text-slate-800 dark:text-zinc-100 overflow-y-auto pb-16 font-sans transition-colors duration-200">
      <Nav />
      <div className="w-full max-w-xl mx-auto pt-24 sm:pt-28 px-4 flex flex-col gap-5">
        {!currentOrder ? (
          <>
            <DeliveryStatusHeader
              locationName={locationName}
              requestsCount={availableAssignments.length}
            />

            <EarningsSummaryCard
              onNavigate={() => navigate("/delivery-earnings")}
            />

            <div className="flex flex-col gap-4 w-full mt-2">
              {loadingAssignments ? (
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
                <div className="flex flex-col items-center justify-center py-20 gap-3 opacity-70">
                  <div className="bg-white dark:bg-zinc-900 p-4 rounded-full shadow-sm border border-gray-100 dark:border-zinc-800">
                    <FiClock className="text-4xl text-gray-300 dark:text-zinc-600" />
                  </div>
                  <p className="text-gray-900 dark:text-white font-bold text-lg mt-2">
                    No incoming requests
                  </p>
                  <p className="text-gray-500 dark:text-zinc-400 text-sm text-center">
                    Stay in your zone. New delivery orders will ping here.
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
    </div>
  );
};

export default DeliveryBoyDashboard;
