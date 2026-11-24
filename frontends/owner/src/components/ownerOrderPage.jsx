import { useState, useMemo, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  FiSearch,
  FiCheckCircle,
  FiClock,
  FiXCircle,
  FiShoppingBag,
  FiPackage,
  FiSettings,
  FiBox,
  FiTruck,
  FiTrendingUp,
  FiPieChart,
  FiX,
  FiMic,
  FiMicOff,
  FiNavigation,
  FiUser,
  FiArrowLeft,
} from "react-icons/fi";
import {
  MdPhone,
  MdLocationOn,
  MdHomeWork,
  MdDirectionsBike,
} from "react-icons/md";
import axios from "axios";
import { serverUrl, glassToast } from "../config";
import { useDispatch } from "react-redux";
import { updateRealtimeOrderStatus } from "../redux/userSlice";
import { calculateDistance } from "../utils/location";

const calculateTime = (distanceKm, avgSpeedKmh = 30) => {
  if (!distanceKm) return null;
  const timeHours = distanceKm / avgSpeedKmh;
  return Math.round(timeHours * 60);
};

const StatusBadge = ({ status }) => {
  const baseClass =
    "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold tracking-wide capitalize";

  switch (status?.toLowerCase()) {
    case "accepted":
      return (
        <span className={`${baseClass} bg-blue-50 text-blue-600 border border-blue-200/70 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-900/40`}>
          <FiCheckCircle size={13} /> Accepted
        </span>
      );
    case "preparing":
      return (
        <span className={`${baseClass} bg-purple-50 text-purple-600 border border-purple-200/70 dark:bg-purple-950/40 dark:text-purple-400 dark:border-purple-900/40`}>
          <FiSettings size={13} /> Preparing
        </span>
      );
    case "processing":
      return (
        <span className={`${baseClass} bg-teal-50 text-teal-600 border border-teal-200/70 dark:bg-teal-950/40 dark:text-teal-400 dark:border-teal-900/40`}>
          <FiPackage size={13} /> Processing
        </span>
      );
    case "ready":
      return (
        <span className={`${baseClass} bg-violet-50 text-violet-600 border border-violet-200/70 dark:bg-violet-950/40 dark:text-violet-400 dark:border-violet-900/40`}>
          <FiBox size={13} /> Food Ready
        </span>
      );
    case "picked":
      return (
        <span className={`${baseClass} bg-indigo-50 text-indigo-600 border border-indigo-200/70 dark:bg-indigo-950/40 dark:text-indigo-400 dark:border-indigo-900/40`}>
          <FiBox size={13} /> Picked
        </span>
      );
    case "out for delivery":
      return (
        <span className={`${baseClass} bg-orange-50 text-[#ff4d2d] border border-orange-200/70 dark:bg-orange-950/40 dark:text-orange-400 dark:border-orange-900/40`}>
          <FiTruck size={13} /> Out for Delivery
        </span>
      );
    case "delivered":
      return (
        <span className={`${baseClass} bg-emerald-50 text-emerald-600 border border-emerald-200/70 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-900/40`}>
          <FiCheckCircle size={13} /> Delivered
        </span>
      );
    case "cancelled":
      return (
        <span className={`${baseClass} bg-rose-50 text-rose-600 border border-rose-200/70 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-900/40`}>
          <FiXCircle size={13} /> Cancelled
        </span>
      );
    case "pending":
    default:
      return (
        <span className={`${baseClass} bg-amber-50 text-amber-600 border border-amber-200/70 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-900/40`}>
          <FiClock size={13} /> Pending
        </span>
      );
  }
};

const getAvailableStatusOptions = (currentStatus) => {
  const status = (currentStatus || "pending").toLowerCase();

  const allStatuses = [
    { value: "pending", label: "Step 1: Placed (Pending)" },
    { value: "accepted", label: "Step 2: Confirmed (Accepted)" },
    { value: "preparing", label: "Step 3: Preparing (Kitchen)" },
    { value: "ready", label: "Step 4: Food Ready (For Pickup)" },
    { value: "out for delivery", label: "Step 5: Out for Delivery" },
    { value: "delivered", label: "Step 6: Delivered" },
    { value: "cancelled", label: "Cancelled" },
  ];

  if (status === "delivered")
    return [{ value: "delivered", label: "Step 6: Delivered" }];
  if (status === "cancelled")
    return allStatuses.filter((s) => s.value === "cancelled");
  if (status === "out for delivery")
    return allStatuses.filter(
      (s) => s.value === "out for delivery" || s.value === "delivered"
    );

  const flow = [
    "pending",
    "accepted",
    "preparing",
    "processing",
    "ready",
    "picked",
    "out for delivery",
    "delivered",
  ];
  const currentIndex = flow.indexOf(status);

  return allStatuses.filter((s) => {
    if (s.value === "cancelled") return true;
    const index = flow.indexOf(s.value);
    return index >= currentIndex;
  });
};

const OwnerOrderPage = ({ orders = [] }) => {
  const safeOrders = useMemo(
    () => (Array.isArray(orders) ? orders : []),
    [orders]
  );
  const [availableBoysMap, setAvailableBoysMap] = useState({});
  const [searchTerm, setSearchTerm] = useState("");
  const [activeFilter, setActiveFilter] = useState("All");

  const [isListening, setIsListening] = useState(false);
  const hasSpeechSupport =
    typeof window !== "undefined" &&
    !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  const recognitionRef = useRef(null);

  const dispatch = useDispatch();
  const navigate = useNavigate();

  useEffect(() => {
    if (typeof window !== "undefined") {
      const SpeechRecognition =
        window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRecognition) {
        recognitionRef.current = new SpeechRecognition();
        recognitionRef.current.continuous = false;
        recognitionRef.current.interimResults = false;
        recognitionRef.current.lang = "en-US";

        recognitionRef.current.onresult = (event) => {
          const transcript = event.results[0][0].transcript;
          setSearchTerm(transcript);
          setIsListening(false);
        };

        recognitionRef.current.onerror = (event) => {
          console.error("Speech recognition error", event.error);
          setIsListening(false);
        };

        recognitionRef.current.onend = () => {
          setIsListening(false);
        };
      }
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }
    };
  }, []);

  const toggleListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    } else {
      setSearchTerm("");
      recognitionRef.current?.start();
      setIsListening(true);
    }
  };

  const summaryStats = useMemo(() => {
    let totalOrders = safeOrders.length;
    let deliveredCount = 0;
    let cancelledCount = 0;
    let totalRevenue = 0;

    safeOrders.forEach((order) => {
      const status = order.shopOrders?.[0]?.status?.toLowerCase() || "pending";
      if (status === "delivered") {
        deliveredCount++;
        totalRevenue += Number(order.shopOrders?.[0]?.subtotal || 0);
      }
      if (status === "cancelled") {
        cancelledCount++;
      }
    });

    const deliveredPct =
      totalOrders === 0 ? 0 : Math.round((deliveredCount / totalOrders) * 100);
    const cancelledPct =
      totalOrders === 0 ? 0 : Math.round((cancelledCount / totalOrders) * 100);

    return { totalOrders, deliveredPct, cancelledPct, totalRevenue };
  }, [safeOrders]);

  const filteredOrders = useMemo(() => {
    return safeOrders.filter((order) => {
      const status = order.shopOrders?.[0]?.status?.toLowerCase() || "pending";
      const matchesFilter =
        activeFilter === "All" ||
        (activeFilter === "scheduled"
          ? Boolean(order.isScheduled)
          : status === activeFilter.toLowerCase());
      const searchLower = searchTerm.toLowerCase();
      const customerName =
        order.deliveryAddress?.receiverName?.toLowerCase() ||
        order.user?.fullName?.toLowerCase() ||
        "";
      const orderId = order._id?.toLowerCase() || "";

      const matchesSearch =
        orderId.includes(searchLower) || customerName.includes(searchLower);
      return matchesFilter && matchesSearch;
    });
  }, [safeOrders, activeFilter, searchTerm]);

  const handleClearFilters = () => {
    setSearchTerm("");
    setActiveFilter("All");
  };

  const isFiltering = searchTerm !== "" || activeFilter !== "All";

  const getStatusStyle = (status) => {
    switch (status?.toLowerCase()) {
      case "accepted":
        return { text: "text-blue-600", border: "border-blue-200" };
      case "preparing":
        return { text: "text-purple-600", border: "border-purple-200" };
      case "processing":
        return { text: "text-teal-600", border: "border-teal-200" };
      case "ready":
      case "picked":
        return { text: "text-violet-600", border: "border-violet-200" };
      case "out for delivery":
        return { text: "text-[#ff4d2d]", border: "border-orange-200" };
      case "delivered":
        return { text: "text-emerald-600", border: "border-emerald-200" };
      case "cancelled":
        return { text: "text-rose-600", border: "border-rose-200" };
      case "pending":
      default:
        return { text: "text-amber-600", border: "border-amber-200" };
    }
  };

  const handleUpdateStatus = async (orderId, shopId, status) => {
    try {
      const result = await axios.post(
        `${serverUrl}/api/order/update-status/${orderId}/${shopId}`,
        { status },
        { withCredentials: true }
      );
      if (result.data?.success) {
        const actualStatus = result.data.shopOrder?.status || status;
        dispatch(
          updateRealtimeOrderStatus({
            orderId,
            shopId,
            status: actualStatus,
            assignDeliveryBoy:
              result.data.assignDeliveryBoy ||
              result.data.shopOrder?.assignDeliveryBoy ||
              null,
          })
        );

        const boys =
          result.data.availableBoys ||
          result.data.assignment?.broadcastedTo ||
          result.data.shopOrder?.assignment?.broadcastedTo;

        if (Array.isArray(boys) && boys.length > 0) {
          setAvailableBoysMap((prev) => ({
            ...prev,
            [orderId]: boys,
          }));
        }
        glassToast(
          `Order #${orderId.slice(-6).toUpperCase()} updated to ${actualStatus}`,
          actualStatus === "cancelled" ? "error" : "success"
        );
      }
    } catch (error) {
      console.error("Order status update error:", error);
      glassToast("Failed to update order status", "error");
    }
  };

  const getAssignment = async (assignmentId, orderId) => {
    try {
      const cleanId =
        typeof assignmentId === "object" ? assignmentId?._id : assignmentId;
      if (!cleanId) return;

      const { data } = await axios.get(
        `${serverUrl}/api/order/assignment/${cleanId}`,
        { withCredentials: true }
      );
      if (data.success && data.assignment) {
        setAvailableBoysMap((prev) => ({
          ...prev,
          [orderId]: data.assignment.broadcastedTo || [],
        }));
      }
    } catch (error) {
      console.error("Get assignment error:", error);
    }
  };

  useEffect(() => {
    const loadAssignments = async () => {
      for (const order of safeOrders) {
        const shopOrder = order.shopOrders?.[0];
        const status = (shopOrder?.status || "").toLowerCase();

        if (
          (status === "out for delivery" ||
            status === "ready" ||
            status === "picked") &&
          shopOrder?.assignment
        ) {
          if (
            typeof shopOrder.assignment === "object" &&
            Array.isArray(shopOrder.assignment.broadcastedTo) &&
            shopOrder.assignment.broadcastedTo.length > 0
          ) {
            setAvailableBoysMap((prev) => ({
              ...prev,
              [order._id]: shopOrder.assignment.broadcastedTo,
            }));
            continue;
          }

          const assignmentId =
            typeof shopOrder.assignment === "object"
              ? shopOrder.assignment._id
              : shopOrder.assignment;

          if (assignmentId) {
            await getAssignment(assignmentId, order._id);
          }
        }
      }
    };

    if (safeOrders.length > 0) {
      loadAssignments();
    }
  }, [safeOrders]);

  return (
    <div className="w-full max-w-6xl mx-auto min-h-screen text-slate-800 dark:text-zinc-100 px-4 sm:px-6 py-6 sm:py-8 space-y-6 font-sans transition-colors duration-200">
      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate("/")}
            className="p-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 text-slate-600 dark:text-zinc-300 hover:border-[#ff4d2d] hover:text-[#ff4d2d] transition cursor-pointer"
            title="Back to Dashboard"
          >
            <FiArrowLeft size={18} />
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2.5 tracking-tight">
              <div className="p-2 bg-gradient-to-br from-[#ff4d2d] to-orange-500 rounded-xl shadow-sm">
                <FiShoppingBag className="text-white" size={18} />
              </div>
              Store Orders
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mt-0.5 font-medium">
              Manage, track, and dispatch all customer orders across your outlets.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-2.5 w-full xl:w-auto">
          {isFiltering && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="flex items-center gap-1.5 px-3.5 h-10 w-full sm:w-auto justify-center text-xs font-bold text-slate-600 dark:text-zinc-300 bg-white dark:bg-zinc-900 hover:bg-rose-50 hover:text-rose-600 rounded-xl transition border border-slate-200 dark:border-zinc-800 cursor-pointer"
            >
              <FiX size={15} /> Clear
            </button>
          )}

          <div className="relative w-full sm:w-64 group">
            <FiSearch
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-[#ff4d2d] transition-colors"
              size={16}
            />
            <input
              type="text"
              placeholder="Search ID or Name..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className={`w-full h-10 pl-9 ${
                hasSpeechSupport ? "pr-11" : "pr-4"
              } bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-800 dark:text-white rounded-xl focus:outline-none focus:border-[#ff4d2d] text-xs font-medium transition-all`}
            />
            {hasSpeechSupport && (
              <button
                type="button"
                onClick={toggleListening}
                className={`absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg transition-all ${
                  isListening
                    ? "bg-rose-100 dark:bg-rose-950/50 text-rose-600 animate-pulse"
                    : "text-slate-400 hover:text-[#ff4d2d] cursor-pointer"
                }`}
                title={isListening ? "Listening..." : "Search by voice"}
              >
                {isListening ? <FiMicOff size={14} /> : <FiMic size={14} />}
              </button>
            )}
          </div>

          <select
            value={activeFilter}
            onChange={(e) => setActiveFilter(e.target.value)}
            className="w-full sm:w-44 h-10 px-3.5 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl focus:outline-none focus:border-[#ff4d2d] text-xs font-bold text-slate-700 dark:text-zinc-200 cursor-pointer"
          >
            <option value="All">All Status</option>
            <option value="scheduled">🕒 Scheduled Orders</option>
            <option value="pending">Pending</option>
            <option value="accepted">Accepted</option>
            <option value="preparing">Preparing</option>
            <option value="ready">Food Ready / Picked</option>
            <option value="out for delivery">Out for Delivery</option>
            <option value="delivered">Delivered</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-zinc-900 p-4 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-zinc-800 shadow-xs">
          <div className="flex items-center gap-2 text-slate-500 dark:text-zinc-400 mb-2">
            <div className="p-1.5 bg-orange-50 dark:bg-orange-950/40 rounded-lg">
              <FiPackage className="text-[#ff4d2d]" size={15} />
            </div>
            <span className="text-xs font-bold">Total Orders</span>
          </div>
          <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tabular-nums">
            {summaryStats.totalOrders}
          </span>
        </div>

        <div className="bg-white dark:bg-zinc-900 p-4 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-zinc-800 shadow-xs">
          <div className="flex items-center gap-2 text-slate-500 dark:text-zinc-400 mb-2">
            <div className="p-1.5 bg-emerald-50 dark:bg-emerald-950/40 rounded-lg">
              <FiPieChart className="text-emerald-600 dark:text-emerald-400" size={15} />
            </div>
            <span className="text-xs font-bold">Delivered</span>
          </div>
          <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tabular-nums">
            {summaryStats.deliveredPct}%
          </span>
        </div>

        <div className="bg-white dark:bg-zinc-900 p-4 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-zinc-800 shadow-xs">
          <div className="flex items-center gap-2 text-slate-500 dark:text-zinc-400 mb-2">
            <div className="p-1.5 bg-rose-50 dark:bg-rose-950/40 rounded-lg">
              <FiXCircle className="text-rose-600 dark:text-rose-400" size={15} />
            </div>
            <span className="text-xs font-bold">Cancelled</span>
          </div>
          <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tabular-nums">
            {summaryStats.cancelledPct}%
          </span>
        </div>

        <div className="bg-white dark:bg-zinc-900 p-4 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-zinc-800 shadow-xs">
          <div className="flex items-center gap-2 text-slate-500 dark:text-zinc-400 mb-2">
            <div className="p-1.5 bg-amber-50 dark:bg-amber-950/40 rounded-lg">
              <FiTrendingUp className="text-amber-600 dark:text-amber-400" size={15} />
            </div>
            <span className="text-xs font-bold">Revenue</span>
          </div>
          <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white truncate tabular-nums">
            ₹{summaryStats.totalRevenue.toLocaleString()}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5">
        {filteredOrders.length > 0 ? (
          filteredOrders.map((order, index) => {
            const shopOrder = order.shopOrders?.[0] || {};
            const status = shopOrder.status || "pending";
            const date = order.createdAt ? new Date(order.createdAt) : null;
            const address = order.deliveryAddress || {};
            const items = shopOrder.items || [];
            const { text: statusTextColor, border: statusBorderColor } =
              getStatusStyle(status);

            const availableOptions = getAvailableStatusOptions(shopOrder.status);
            const isLocked = availableOptions.length <= 1;
            const orderAvailableBoys =
              availableBoysMap[order._id] && availableBoysMap[order._id].length > 0
                ? availableBoysMap[order._id]
                : Array.isArray(shopOrder?.assignment?.broadcastedTo)
                ? shopOrder.assignment.broadcastedTo
                : [];
            const assignedBoy =
              shopOrder?.assignDeliveryBoy ||
              shopOrder?.assignment?.assignedTo ||
              null;
            const shopLat = shopOrder?.shop?.location?.latitude;
            const shopLng = shopOrder?.shop?.location?.longitude;

            const customerLat =
              address?.latitude ||
              address?.location?.coordinates?.[1] ||
              address?.location?.lat;
            const customerLng =
              address?.longitude ||
              address?.location?.coordinates?.[0] ||
              address?.location?.lng;

            let distanceKm = null;
            let estimatedMins = null;

            if (shopLat && shopLng && customerLat && customerLng) {
              distanceKm = calculateDistance(shopLat, shopLng, customerLat, customerLng);
              if (distanceKm !== null) {
                estimatedMins = calculateTime(distanceKm);
              }
            }

            return (
              <div
                key={order._id || `fallback-order-${index}`}
                className="flex flex-col p-5 bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-2xl shadow-xs hover:shadow-md transition-all duration-200 gap-4"
              >
                <div className="flex flex-wrap justify-between items-start pb-3 border-b border-slate-100 dark:border-zinc-800 gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-[#ff4d2d] font-black uppercase tracking-widest bg-orange-50 dark:bg-orange-950/40 px-2.5 py-1 rounded-lg">
                        #{order._id?.slice(-6).toUpperCase() || "N/A"}
                      </span>
                      {shopOrder?.shop?.name && (
                        <span className="text-xs font-bold text-slate-600 dark:text-zinc-300">
                          {shopOrder.shop.name}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 dark:text-zinc-500 mt-1.5 font-medium">
                      {date ? date.toLocaleString() : "Just now"}
                    </p>
                  </div>
                  <StatusBadge status={status} />
                </div>

                {order.isScheduled && (
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 font-black text-amber-900 dark:text-amber-200">
                      <FiClock className="text-amber-600 shrink-0" size={15} />
                      <span>
                        🕒 SCHEDULED FOR: {order.scheduledDate || "Upcoming"} •{" "}
                        {order.scheduledTimeSlot}
                      </span>
                    </div>
                    <span className="text-[11px] font-bold text-amber-700 dark:text-amber-300 bg-amber-100/80 dark:bg-amber-900/60 px-2.5 py-0.5 rounded-full w-fit">
                      Timed for freshness
                    </span>
                  </div>
                )}

                {(order.cookingInstruction || shopOrder?.cookingInstruction) && (
                  <div className="p-3 rounded-xl bg-orange-50/80 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-800/50 flex items-start gap-2.5 text-xs">
                    <span className="text-base leading-none">👨‍🍳</span>
                    <div className="min-w-0">
                      <span className="font-black text-orange-900 dark:text-orange-300 uppercase tracking-wider text-[10px] block">
                        Kitchen Cooking Instructions
                      </span>
                      <p className="text-slate-800 dark:text-zinc-200 font-bold mt-0.5 break-words">
                        {order.cookingInstruction || shopOrder?.cookingInstruction}
                      </p>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50/70 dark:bg-zinc-800/40 p-4 rounded-xl border border-slate-200/50 dark:border-zinc-800">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white flex flex-wrap items-center gap-2 mb-2 capitalize">
                      <MdHomeWork className="text-slate-400 shrink-0" size={17} />
                      <span>{address?.receiverName || order.user?.fullName || "Unknown Customer"}</span>
                      <span className="text-[10px] px-2 py-0.5 bg-white dark:bg-zinc-700 text-slate-600 dark:text-zinc-200 rounded-full font-bold uppercase border border-slate-200/70 dark:border-zinc-600">
                        {address?.addressType || "Other"}
                      </span>
                    </h2>

                    <div className="text-xs text-slate-500 dark:text-zinc-400 space-y-1.5 ml-6 font-medium border-l-2 border-slate-200 dark:border-zinc-700 pl-3">
                      <p className="flex items-start gap-2">
                        <MdLocationOn className="mt-0.5 text-slate-400 shrink-0" size={15} />
                        <span className="break-words">
                          {[address?.flatNo, address?.buildingName, address?.streetArea, address?.areaName]
                            .filter(Boolean)
                            .join(", ") || "Address provided"}
                        </span>
                      </p>
                      <p className="flex items-center gap-2">
                        <MdPhone className="text-slate-400 shrink-0" size={15} />
                        +91 {address?.mobileNumber || order.user?.mobile || "N/A"}
                      </p>

                      {distanceKm !== null && (
                        <div className="flex flex-wrap items-center gap-2.5 mt-2 text-[11px] font-bold text-[#ff4d2d] bg-orange-50 dark:bg-orange-950/40 w-fit px-2.5 py-1 rounded-lg border border-orange-100 dark:border-orange-900/40">
                          <span className="flex items-center gap-1">
                            <FiNavigation size={12} /> {distanceKm.toFixed(1)} km away
                          </span>
                          <span>•</span>
                          <span className="flex items-center gap-1">
                            <MdDirectionsBike size={13} /> ~{estimatedMins} mins
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="md:border-l md:border-slate-200 dark:md:border-zinc-700 md:pl-4 pt-3 md:pt-0 border-t border-slate-200 dark:border-zinc-700 md:border-t-0 flex flex-col">
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-2">
                      <MdDirectionsBike className="text-[#ff4d2d] shrink-0" size={17} />
                      Delivery Partner
                    </h2>

                    {assignedBoy ? (
                      <div className="text-xs text-slate-500 dark:text-zinc-400 space-y-1.5 ml-6 font-medium border-l-2 border-orange-100 dark:border-zinc-700 pl-3">
                        <p className="flex items-center gap-2">
                          <FiUser className="text-slate-400 shrink-0" size={14} />
                          <span className="text-slate-800 dark:text-zinc-100 font-bold">
                            {assignedBoy.name || assignedBoy.fullName || "Assigned Partner"}
                          </span>
                        </p>
                        <p className="flex items-center gap-2">
                          <MdPhone className="text-slate-400 shrink-0" size={14} />
                          +91{" "}
                          {assignedBoy.mobileNumber ||
                            assignedBoy.mobile ||
                            assignedBoy.phone ||
                            "N/A"}
                        </p>
                        {assignedBoy.vehicleNumber && (
                          <p className="flex items-center gap-2">
                            <FiTruck className="text-slate-400 shrink-0" size={14} />
                            <span className="uppercase text-slate-600 dark:text-zinc-300 bg-slate-100 dark:bg-zinc-800 px-2 py-0.5 rounded text-[10px] font-bold">
                              {assignedBoy.vehicleNumber}
                            </span>
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center h-full min-h-[76px] ml-6 text-slate-400 dark:text-zinc-500 bg-white/70 dark:bg-zinc-900/40 rounded-xl border border-dashed border-slate-200 dark:border-zinc-700 p-3">
                        <FiClock size={15} className="opacity-60 mb-1" />
                        <span className="text-xs font-medium">Not Assigned Yet</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex overflow-x-auto gap-3 pb-1">
                  {items.map((item, idx) => (
                    <div
                      key={item.id || item.name || idx}
                      className="border border-slate-200/80 dark:border-zinc-800 rounded-xl overflow-hidden min-w-[140px] max-w-[155px] shrink-0 bg-white dark:bg-zinc-800"
                    >
                      <div className="p-1.5">
                        <img
                          src={item.image}
                          alt={item.name}
                          className="w-full h-24 object-cover bg-slate-100 dark:bg-zinc-700 rounded-lg"
                        />
                      </div>
                      <div className="px-2.5 pb-2.5 pt-1">
                        <h3 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {item.name || "Item"}
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                          Qty: {item.quantity}{" "}
                          <span className="font-extrabold text-[#ff4d2d]">
                            ₹{item.price || 199}
                          </span>
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-col gap-3 pt-3 border-t border-slate-100 dark:border-zinc-800">
                  <div className="flex flex-col sm:flex-row justify-between sm:items-center bg-slate-50/80 dark:bg-zinc-800/50 p-3.5 rounded-xl border border-slate-200/60 dark:border-zinc-700/60 gap-3">
                    <div className="text-xs font-bold text-slate-600 dark:text-zinc-300 flex flex-wrap items-center gap-2">
                      <span>Payment:</span>
                      <div className="flex items-center gap-2 capitalize px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-800 dark:text-white">
                        <span>
                          {order.paymentMethod?.toLowerCase() === "cod"
                            ? "Cash on Delivery"
                            : "Online"}
                        </span>
                        <span className="text-slate-300">|</span>
                        <span
                          className={
                            order.paymentStatus?.toLowerCase() === "paid" ||
                            order.paymentStatus?.toLowerCase() === "success"
                              ? "text-emerald-600"
                              : "text-amber-500"
                          }
                        >
                          {order.paymentStatus || "Pending"}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <span className="text-xs text-slate-500 font-bold hidden sm:inline">
                        Status:
                      </span>
                      <select
                        value={shopOrder.status}
                        disabled={isLocked}
                        onChange={(e) =>
                          handleUpdateStatus(
                            order._id,
                            shopOrder.shop?._id || shopOrder.shop,
                            e.target.value
                          )
                        }
                        className={`w-full sm:w-auto px-3.5 py-2 border ${statusBorderColor} ${statusTextColor} rounded-xl text-xs bg-white dark:bg-zinc-800 dark:border-zinc-700 focus:outline-none capitalize font-bold transition-all ${
                          isLocked ? "cursor-not-allowed opacity-70" : "cursor-pointer"
                        }`}
                      >
                        {availableOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap justify-between items-center gap-3">
                    <p className="font-semibold text-xs sm:text-sm text-slate-500 dark:text-zinc-400">
                      Total Amount:{" "}
                      <span className="text-slate-900 dark:text-white font-black text-lg ml-1 tabular-nums">
                        ₹{order.totalAmount}
                      </span>
                    </p>

                    <button
                      type="button"
                      onClick={() => navigate(`/track-order/${order._id}`)}
                      className="text-xs font-extrabold text-white bg-gradient-to-r from-[#ff4d2d] to-orange-500 px-5 py-2.5 rounded-xl hover:from-[#e63e20] hover:to-orange-600 transition flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                    >
                      <FiTruck size={15} />
                      <span>Track Order</span>
                    </button>
                  </div>
                </div>

                {shopOrder.status === "out for delivery" && (
                  <div className="mt-1 p-3.5 border rounded-xl text-xs bg-orange-50/70 dark:bg-orange-950/20 border-orange-200/80 dark:border-orange-900/40">
                    <div className="flex items-center justify-between mb-2">
                      <p className="font-bold text-orange-900 dark:text-orange-200 flex items-center gap-2">
                        <MdDirectionsBike className="text-[#ff4d2d]" size={17} />
                        {assignedBoy
                          ? "Assigned Delivery Partner"
                          : `Delivery Broadcast (${orderAvailableBoys.length} partners notified)`}
                      </p>
                      {!assignedBoy && (
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateStatus(
                              order._id,
                              shopOrder.shop?._id || shopOrder.shop,
                              "out for delivery"
                            )
                          }
                          className="text-[11px] font-bold text-orange-700 dark:text-orange-300 bg-orange-100 dark:bg-orange-900/50 hover:bg-orange-200 px-2.5 py-1 rounded-lg transition cursor-pointer flex items-center gap-1"
                        >
                          <FiTruck size={12} />
                          Re-broadcast
                        </button>
                      )}
                    </div>

                    {assignedBoy ? (
                      <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 text-emerald-900 dark:text-emerald-100">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-xs">
                            {(assignedBoy.fullName || assignedBoy.name || "D")[0]}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold">
                                {assignedBoy.fullName || assignedBoy.name || "Delivery Partner"}
                              </span>
                              <span className="bg-emerald-600 text-white text-[9px] font-black px-2 py-0.5 rounded-full uppercase">
                                On The Way
                              </span>
                            </div>
                            <p className="text-[11px] text-emerald-700 dark:text-emerald-300 mt-0.5">
                              📞 +91 {assignedBoy.mobile || assignedBoy.mobileNumber || "N/A"}
                              {assignedBoy.vehicleNumber && ` • 🛵 ${assignedBoy.vehicleNumber}`}
                            </p>
                          </div>
                        </div>
                      </div>
                    ) : orderAvailableBoys.length > 0 ? (
                      <div className="space-y-1.5">
                        {orderAvailableBoys.map((b, bIdx) => {
                          const isAssigned =
                            (b._id || b.id)?.toString() ===
                            (shopOrder?.assignDeliveryBoy?._id ||
                              shopOrder?.assignDeliveryBoy)?.toString();
                          const boyLat =
                            b?.location?.coordinates?.[1] ?? b?.latitude ?? b?.lat;
                          const boyLng =
                            b?.location?.coordinates?.[0] ?? b?.longitude ?? b?.lng;

                          const boyDistance = calculateDistance(
                            shopOrder?.shop?.location?.latitude,
                            shopOrder?.shop?.location?.longitude,
                            boyLat,
                            boyLng
                          );

                          return (
                            <div
                              key={b._id || b.id || bIdx}
                              className={`flex items-center justify-between py-2 border-b last:border-0 ${
                                isAssigned
                                  ? "border-emerald-200/60 bg-emerald-50/50 dark:bg-emerald-950/30 px-2 rounded-lg"
                                  : "border-orange-200/60 dark:border-orange-900/30"
                              }`}
                            >
                              <div>
                                <p className="font-bold capitalize flex items-center gap-2">
                                  {bIdx + 1}. {b.fullName || b.name}
                                  <span
                                    className={`text-[9px] px-2 py-0.5 rounded-full font-bold ${
                                      isAssigned
                                        ? "bg-emerald-600 text-white"
                                        : "bg-orange-200 dark:bg-orange-900/60 text-orange-800 dark:text-orange-300"
                                    }`}
                                  >
                                    {isAssigned ? "ASSIGNED" : "Notified"}
                                  </span>
                                </p>
                                <p className="text-[11px] opacity-80 ml-4">
                                  {b.mobile || "N/A"}
                                </p>
                              </div>

                              {boyDistance != null && !isNaN(boyDistance) && (
                                <div className="text-[11px] px-2.5 py-1 rounded-md font-bold flex items-center gap-1 bg-white dark:bg-zinc-800 border border-orange-200 dark:border-zinc-700">
                                  <FiNavigation size={11} className="text-[#ff4d2d]" />
                                  {boyDistance.toFixed(1)} km
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="flex items-center justify-between p-2.5 rounded-lg bg-orange-100/50 dark:bg-orange-900/30 text-orange-800 dark:text-orange-300">
                        <span className="font-semibold">
                          Searching for nearby delivery partners...
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateStatus(
                              order._id,
                              shopOrder.shop?._id || shopOrder.shop,
                              "out for delivery"
                            )
                          }
                          className="font-bold underline cursor-pointer"
                        >
                          Retry Search
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        ) : (
          <div className="py-16 flex flex-col items-center justify-center text-slate-400 dark:text-zinc-500 bg-white dark:bg-zinc-900 rounded-3xl border border-dashed border-slate-200 dark:border-zinc-800 px-4 text-center">
            <div className="p-4 bg-slate-50 dark:bg-zinc-800 rounded-2xl mb-3">
              <FiPackage size={36} className="text-slate-300 dark:text-zinc-600" />
            </div>
            <p className="text-lg font-extrabold text-slate-800 dark:text-white mb-1">
              No orders found
            </p>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400">
              We couldn't find any orders matching your criteria.
            </p>
            {isFiltering && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="mt-5 px-5 py-2.5 bg-[#ff4d2d] text-white rounded-xl text-xs font-bold shadow-sm hover:bg-[#e53e1f] transition cursor-pointer"
              >
                Clear All Filters
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default OwnerOrderPage;
