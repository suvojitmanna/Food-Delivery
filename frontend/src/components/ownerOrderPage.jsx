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
} from "react-icons/fi";
import {
  MdPhone,
  MdLocationOn,
  MdHomeWork,
  MdDirectionsBike,
} from "react-icons/md";
import axios from "axios";
import { serverUrl } from "../config";
import { useDispatch } from "react-redux";
import { updateRealtimeOrderStatus } from "../redux/userSlice";
import { calculateDistance } from "../../utils/location";

const calculateTime = (distanceKm, avgSpeedKmh = 30) => {
  if (!distanceKm) return null;
  const timeHours = distanceKm / avgSpeedKmh;
  return Math.round(timeHours * 60);
};

const StatusBadge = ({ status }) => {
  const baseClass = "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold tracking-wide shadow-sm capitalize transition-colors";

  switch (status?.toLowerCase()) {
    case "accepted":
      return (
        <span
          className={`${baseClass} bg-blue-50 text-blue-600 border border-blue-100 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-900/40`}
        >
          <FiCheckCircle size={14} /> Accepted
        </span>
      );
    case "preparing":
      return (
        <span
          className={`${baseClass} bg-purple-50 text-purple-600 border border-purple-100 dark:bg-purple-950/40 dark:text-purple-400 dark:border-purple-900/40`}
        >
          <FiSettings size={14} /> Preparing
        </span>
      );
    case "processing":
      return (
        <span
          className={`${baseClass} bg-teal-50 text-teal-600 border border-teal-100 dark:bg-teal-950/40 dark:text-teal-400 dark:border-teal-900/40`}
        >
          <FiPackage size={14} /> Processing
        </span>
      );
    case "ready":
      return (
        <span
          className={`${baseClass} bg-violet-50 text-violet-600 border border-violet-100 dark:bg-violet-950/40 dark:text-violet-400 dark:border-violet-900/40`}
        >
          <FiBox size={14} /> Food Ready
        </span>
      );
    case "picked":
      return (
        <span
          className={`${baseClass} bg-indigo-50 text-indigo-600 border border-indigo-100 dark:bg-indigo-950/40 dark:text-indigo-400 dark:border-indigo-900/40`}
        >
          <FiBox size={14} /> Picked
        </span>
      );
    case "out for delivery":
      return (
        <span
          className={`${baseClass} bg-orange-50 text-orange-600 border border-orange-100 dark:bg-orange-950/40 dark:text-orange-400 dark:border-orange-900/40`}
        >
          <FiTruck size={14} /> Out for Delivery
        </span>
      );
    case "delivered":
      return (
        <span
          className={`${baseClass} bg-green-50 text-green-600 border border-green-100 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-900/40`}
        >
          <FiCheckCircle size={14} /> Delivered
        </span>
      );
    case "cancelled":
      return (
        <span
          className={`${baseClass} bg-rose-50 text-rose-600 border border-rose-100 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-900/40`}
        >
          <FiXCircle size={14} /> Cancelled
        </span>
      );
    case "pending":
    default:
      return (
        <span
          className={`${baseClass} bg-amber-50 text-amber-600 border border-amber-100 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-900/40`}
        >
          <FiClock size={14} /> Pending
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
    return allStatuses.filter((s) => s.value === "out for delivery" || s.value === "delivered");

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
    [orders],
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
    const safeOrders = Array.isArray(orders) ? orders : [];

    let totalOrders = safeOrders.length;
    let deliveredCount = 0;
    let cancelledCount = 0;
    let totalRevenue = 0;

    safeOrders.forEach((order) => {
      const status = order.shopOrders?.[0]?.status?.toLowerCase() || "pending";
      if (status === "delivered") {
        deliveredCount++;
      }
      if (status === "cancelled") {
        cancelledCount++;
      }
      if (status === "delivered") {
        totalRevenue += Number(order.shopOrders?.[0]?.subtotal || 0);
      }
    });
    const deliveredPct =
      totalOrders === 0 ? 0 : Math.round((deliveredCount / totalOrders) * 100);

    const cancelledPct =
      totalOrders === 0 ? 0 : Math.round((cancelledCount / totalOrders) * 100);

    return { totalOrders, deliveredPct, cancelledPct, totalRevenue };
  }, [orders]);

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
        order.deliveryAddress?.receiverName?.toLowerCase() || "";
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
        return { text: "text-orange-600", border: "border-orange-200" };
      case "delivered":
        return { text: "text-green-600", border: "border-green-200" };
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
        { withCredentials: true },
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
          }),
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
      }
    } catch (error) {
      console.error("Order status update error:", error);
    }
  };

  const getAssignment = async (assignmentId, orderId) => {
    try {
      const cleanId =
        typeof assignmentId === "object" ? assignmentId?._id : assignmentId;
      if (!cleanId) return;

      const { data } = await axios.get(
        `${serverUrl}/api/order/assignment/${cleanId}`,
        { withCredentials: true },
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
    <div className="w-full max-w-5xl mx-auto min-h-screen bg-[#f8fafc] dark:bg-[#0c0c0e] text-slate-800 dark:text-zinc-100 p-4 md:p-8 space-y-6 sm:space-y-8 font-sans transition-colors duration-200">

      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white flex items-center gap-3 tracking-tight">
            <div className="p-2 sm:p-2.5 bg-indigo-600 rounded-xl shadow-lg shadow-indigo-200 dark:shadow-none">
              <FiShoppingBag className="text-white" size={20} />
            </div>
            Store Orders
          </h1>
          <p className="text-sm text-gray-500 dark:text-zinc-400 mt-1.5 font-medium ml-1">
            Manage, track, and update customer orders efficiently.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-3 w-full xl:w-auto">
          {isFiltering && (
            <button
              onClick={handleClearFilters}
              className="flex items-center gap-1.5 px-4 py-2.5 w-full sm:w-auto justify-center text-sm font-semibold text-gray-600 dark:text-zinc-300 bg-white dark:bg-zinc-800 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 rounded-xl transition-all shadow-sm border border-gray-200 dark:border-zinc-700 hover:border-rose-200 cursor-pointer"
            >
              <FiX size={16} /> Clear
            </button>
          )}

          <div className="relative w-full sm:w-72 group">
            <FiSearch
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 dark:text-zinc-500 group-focus-within:text-indigo-500 transition-colors"
              size={18}
            />
            <input
              type="text"
              placeholder="Search ID or Name..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className={`w-full pl-10 ${
                hasSpeechSupport ? "pr-12" : "pr-4"
              } py-2.5 bg-white dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 text-gray-800 dark:text-white rounded-xl shadow-sm focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-400 text-sm font-medium transition-all placeholder:text-gray-400 dark:placeholder:text-zinc-500`}
            />
            {hasSpeechSupport && (
              <button
                onClick={toggleListening}
                className={`absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg transition-all duration-300 ${
                  isListening
                    ? "bg-rose-100 dark:bg-rose-950/50 text-rose-600 animate-pulse"
                    : "text-gray-400 dark:text-zinc-500 hover:bg-gray-100 dark:hover:bg-zinc-700 hover:text-indigo-600 cursor-pointer"
                }`}
                title={isListening ? "Listening..." : "Search by voice"}
              >
                {isListening ? <FiMicOff size={16} /> : <FiMic size={16} />}
              </button>
            )}
          </div>

          <select
            value={activeFilter}
            onChange={(e) => setActiveFilter(e.target.value)}
            className="w-full sm:w-40 px-4 py-2.5 bg-white dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 rounded-xl shadow-sm focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-400 text-sm font-semibold text-gray-700 dark:text-zinc-200 cursor-pointer transition-all appearance-none"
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

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 md:gap-6">
        <div className="bg-white dark:bg-zinc-900 p-4 sm:p-5 rounded-2xl shadow-[0_2px_10px_-3px_rgba(6,81,237,0.1)] border border-gray-100 dark:border-zinc-800 flex flex-col justify-center hover:-translate-y-1 transition-transform duration-300">
          <div className="flex items-center gap-2 text-gray-500 dark:text-zinc-400 mb-2">
            <div className="p-1.5 bg-indigo-50 dark:bg-indigo-950/40 rounded-lg">
              <FiPackage className="text-indigo-600 dark:text-indigo-400" size={16} />
            </div>
            <span className="text-xs sm:text-sm font-semibold">
              Total Orders
            </span>
          </div>
          <span className="text-2xl sm:text-3xl font-black text-gray-800 dark:text-white">
            {summaryStats.totalOrders}
          </span>
        </div>

        <div className="bg-white dark:bg-zinc-900 p-4 sm:p-5 rounded-2xl shadow-[0_2px_10px_-3px_rgba(6,81,237,0.1)] border border-gray-100 dark:border-zinc-800 flex flex-col justify-center hover:-translate-y-1 transition-transform duration-300">
          <div className="flex items-center gap-2 text-gray-500 dark:text-zinc-400 mb-2">
            <div className="p-1.5 bg-green-50 dark:bg-emerald-950/40 rounded-lg">
              <FiPieChart className="text-green-600 dark:text-emerald-400" size={16} />
            </div>
            <span className="text-xs sm:text-sm font-semibold">Delivered</span>
          </div>
          <span className="text-2xl sm:text-3xl font-black text-gray-800 dark:text-white">
            {summaryStats.deliveredPct}%
          </span>
        </div>

        <div className="bg-white dark:bg-zinc-900 p-4 sm:p-5 rounded-2xl shadow-[0_2px_10px_-3px_rgba(6,81,237,0.1)] border border-gray-100 dark:border-zinc-800 flex flex-col justify-center hover:-translate-y-1 transition-transform duration-300">
          <div className="flex items-center gap-2 text-gray-500 dark:text-zinc-400 mb-2">
            <div className="p-1.5 bg-rose-50 dark:bg-rose-950/40 rounded-lg">
              <FiXCircle className="text-rose-600 dark:text-rose-400" size={16} />
            </div>
            <span className="text-xs sm:text-sm font-semibold">Cancelled</span>
          </div>
          <span className="text-2xl sm:text-3xl font-black text-gray-800 dark:text-white">
            {summaryStats.cancelledPct}%
          </span>
        </div>

        <div className="bg-white dark:bg-zinc-900 p-4 sm:p-5 rounded-2xl shadow-[0_2px_10px_-3px_rgba(6,81,237,0.1)] border border-gray-100 dark:border-zinc-800 flex flex-col justify-center hover:-translate-y-1 transition-transform duration-300">
          <div className="flex items-center gap-2 text-gray-500 dark:text-zinc-400 mb-2">
            <div className="p-1.5 bg-amber-50 dark:bg-amber-950/40 rounded-lg">
              <FiTrendingUp className="text-amber-600 dark:text-amber-400" size={16} />
            </div>
            <span className="text-xs sm:text-sm font-semibold">Revenue</span>
          </div>
          <span className="text-2xl sm:text-3xl font-black text-gray-800 dark:text-white truncate">
            ₹{summaryStats.totalRevenue.toLocaleString()}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6">
        {filteredOrders.length > 0 ? (
          filteredOrders.map((order, index) => {
            const shopOrder = order.shopOrders?.[0] || {};
            const status = shopOrder.status || "pending";
            const date = order.createdAt ? new Date(order.createdAt) : null;
            const address = order.deliveryAddress || {};
            const items = shopOrder.items || [];
            const { text: statusTextColor, border: statusBorderColor } =
              getStatusStyle(status);

            const availableOptions = getAvailableStatusOptions(
              shopOrder.status,
            );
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
              distanceKm = calculateDistance(
                shopLat,
                shopLng,
                customerLat,
                customerLng,
              );
              if (distanceKm !== null) {
                estimatedMins = calculateTime(distanceKm);
              }
            }
            return (
              <div
                key={order._id || `fallback-order-${index}`}
                className="flex flex-col p-4 sm:pl-6 sm:pr-6 bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-2xl shadow-sm hover:shadow-md transition-all duration-300 gap-4 sm:gap-2"
              >

                <div className="flex flex-wrap sm:flex-nowrap justify-between items-start pb-3 border-b border-gray-100 dark:border-zinc-800 gap-3">
                  <div>
                    <span className="text-xs text-indigo-500 dark:text-indigo-400 font-black uppercase tracking-widest bg-indigo-50 dark:bg-indigo-950/40 px-2 py-1 rounded-md inline-block">
                      #{order._id?.slice(-6) || "N/A"}
                    </span>
                    <p className="text-xs sm:text-sm text-gray-400 dark:text-zinc-500 mt-2 font-medium">
                      {date ? date.toLocaleString() : "Just now"}
                    </p>
                  </div>
                  <div className="shrink-0">
                    <StatusBadge status={status} />
                  </div>
                </div>

                {order.isScheduled && (
                  <div className="p-3 rounded-xl bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/40 dark:to-orange-950/30 border border-amber-200 dark:border-amber-800/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 font-black text-amber-900 dark:text-amber-200">
                      <FiClock className="text-amber-600 dark:text-amber-400 shrink-0" size={16} />
                      <span>🕒 SCHEDULED FOR: {order.scheduledDate || "Upcoming"} • {order.scheduledTimeSlot}</span>
                    </div>
                    <span className="text-[11px] font-bold text-amber-700 dark:text-amber-300 bg-amber-100/80 dark:bg-amber-900/60 px-2.5 py-0.5 rounded-full border border-amber-300/60 w-fit">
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
                      <p className="text-gray-800 dark:text-zinc-200 font-bold mt-0.5 break-words">
                        {order.cookingInstruction || shopOrder?.cookingInstruction}
                      </p>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-gray-50/50 dark:bg-zinc-800/40 p-4 rounded-xl border border-transparent dark:border-zinc-700/50">

                  <div>
                    <h2 className="text-sm font-bold text-gray-900 dark:text-white flex flex-wrap items-center gap-2 mb-2.5 capitalize">
                      <MdHomeWork
                        className="text-gray-400 dark:text-zinc-500 shrink-0"
                        size={18}
                      />
                      <span>{address?.receiverName || "Unknown Customer"}</span>
                      {address?.addressType === "Home" ? (
                        <span className="ml-1 text-[10px] px-2.5 py-0.5 bg-gray-100 dark:bg-zinc-700 text-green-600 dark:text-green-400 rounded-full font-bold uppercase tracking-wider shrink-0">
                          {address.addressType}
                        </span>
                      ) : (
                        <span className="ml-1 text-[10px] px-2.5 py-0.5 bg-gray-100 dark:bg-zinc-700 text-red-600 dark:text-red-400 rounded-full font-bold uppercase tracking-wider shrink-0">
                          {address?.addressType || "Other"}
                        </span>
                      )}
                    </h2>

                    <div className="text-xs sm:text-sm text-gray-500 dark:text-zinc-400 space-y-2 ml-7 font-medium border-l-2 border-gray-200 dark:border-zinc-700 pl-3">
                      <p className="flex items-start gap-2">
                        <MdLocationOn
                          className="mt-0.5 text-gray-400 dark:text-zinc-500 shrink-0"
                          size={16}
                        />
                        <span className="break-words">
                          {address?.flatNo}, {address?.buildingName}
                          <br />
                          {address?.streetArea}, {address?.areaName}
                        </span>
                      </p>

                      <p className="flex items-center gap-2">
                        <MdPhone className="text-gray-400 dark:text-zinc-500 shrink-0" size={16} />
                        +91 {address?.mobileNumber}
                      </p>

                      {distanceKm !== null && (
                        <div className="flex flex-wrap items-center gap-2 sm:gap-3 mt-3 mb-1 text-[10px] sm:text-[11px] font-bold text-indigo-700 dark:text-indigo-400 bg-indigo-50/70 dark:bg-indigo-950/40 w-fit px-3 py-1.5 rounded-lg border border-indigo-100 dark:border-indigo-900/40">
                          <span className="flex items-center gap-1">
                            <FiNavigation
                              size={13}
                              className="text-indigo-500 dark:text-indigo-400"
                            />{" "}
                            {distanceKm.toFixed(1)} km away
                          </span>
                          <span className="hidden sm:block w-1 h-1 rounded-full bg-indigo-300 dark:bg-indigo-600"></span>
                          <span className="flex items-center gap-1">
                            <MdDirectionsBike
                              size={14}
                              className="text-indigo-500 dark:text-indigo-400"
                            />{" "}
                            ~{estimatedMins} mins
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="md:border-l md:border-gray-200 dark:md:border-zinc-700 md:pl-4 pt-4 md:pt-0 border-t border-gray-200 dark:border-zinc-700 md:border-t-0 flex flex-col">
                    <h2 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2 mb-2.5">
                      <MdDirectionsBike
                        className="text-indigo-500 dark:text-indigo-400 shrink-0"
                        size={18}
                      />
                      Delivery Partner
                    </h2>

                    {assignedBoy ? (
                      <div className="text-xs sm:text-sm text-gray-500 dark:text-zinc-400 space-y-2 ml-7 font-medium border-l-2 border-indigo-100 dark:border-indigo-900/60 pl-3">
                        <p className="flex items-center gap-2">
                          <FiUser
                            className="text-gray-400 dark:text-zinc-500 shrink-0"
                            size={16}
                          />
                          <span className="text-gray-800 dark:text-zinc-100 font-bold">
                            {assignedBoy.name ||
                              assignedBoy.fullName ||
                              "Assigned Partner"}
                          </span>
                        </p>
                        <p className="flex items-center gap-2">
                          <MdPhone
                            className="text-gray-400 dark:text-zinc-500 shrink-0"
                            size={16}
                          />
                          +91{" "}
                          {assignedBoy.mobileNumber ||
                            assignedBoy.mobile ||
                            assignedBoy.phone ||
                            "N/A"}
                        </p>
                        {assignedBoy.vehicleNumber && (
                          <p className="flex items-center gap-2">
                            <FiTruck
                              className="text-gray-400 dark:text-zinc-500 shrink-0"
                              size={16}
                            />
                            <span className="uppercase text-gray-600 dark:text-zinc-300 bg-gray-100 dark:bg-zinc-800 px-2 py-0.5 rounded text-[10px] font-bold">
                              {assignedBoy.vehicleNumber}
                            </span>
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center h-full min-h-[80px] ml-7 text-gray-400 dark:text-zinc-500 bg-gray-50/50 dark:bg-zinc-800/30 rounded-lg border border-dashed border-gray-200 dark:border-zinc-700 p-3">
                        <FiClock size={16} className="opacity-50 mb-1" />
                        <span className="text-xs font-medium">
                          Not Assigned Yet
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-1">
                  <div className="flex overflow-x-auto gap-3 sm:gap-4 scrollbar-hide pb-2">
                    {items.map((item, index) => (
                      <div
                        key={item.id || item.name || index}
                        className="border border-gray-200 dark:border-zinc-700 shadow-sm rounded-xl overflow-hidden min-w-[130px] sm:min-w-[150px] max-w-[140px] sm:max-w-[160px] flex-shrink-0 bg-white dark:bg-zinc-800"
                      >
                        <div className="p-2">
                          <img
                            src={item.image}
                            alt={item.name}
                            className="w-full h-24 sm:h-28 object-cover bg-gray-100 dark:bg-zinc-700 rounded-lg"
                          />
                        </div>
                        <div className="px-3 pb-3 pt-1 border-t border-gray-100 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800/80">
                          <h3 className="text-[14px] sm:text-[15px] font-semibold text-gray-900 dark:text-white truncate tracking-tight">
                            {item.name || "Item"}
                          </h3>
                          <p className="text-[12px] sm:text-[13px] text-gray-500 dark:text-zinc-400 mt-0.5">
                            Qty: {item.quantity}{" "}
                            <span className="font-bold">
                              ₹{item.price || 199}
                            </span>
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-4 pt-4 border-t border-gray-100 dark:border-zinc-800">
                  <div className="flex flex-col sm:flex-row justify-between sm:items-center bg-gray-50/80 dark:bg-zinc-800/50 p-3.5 rounded-xl border border-gray-100 dark:border-zinc-700/60 gap-3">
                    <div className="text-sm font-bold text-gray-600 dark:text-zinc-300 flex flex-wrap sm:flex-nowrap items-center gap-2">
                      Payment Method:
                      <div className="flex flex-wrap items-center gap-2 capitalize px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-700 border border-gray-200 dark:border-zinc-600 shadow-sm text-gray-800 dark:text-white mt-1 sm:mt-0">
                        <span className="text-indigo-400">
                          {order.paymentMethod?.toLowerCase() === "cod"
                            ? "Cash on Delivery"
                            : "Online"}
                        </span>
                        <span className="text-gray-300">|</span>
                        <span
                          className={
                            order.paymentStatus?.toLowerCase() === "paid" ||
                            order.paymentStatus?.toLowerCase() === "success"
                              ? "text-green-600"
                              : "text-amber-500"
                          }
                        >
                          {order.paymentStatus || "Pending"}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center gap-3 w-full sm:w-auto mt-2 sm:mt-0">
                      <div className="text-sm text-gray-500 font-semibold hidden sm:block">
                        Action:
                      </div>

                      <select
                        value={shopOrder.status}
                        disabled={isLocked}
                        onChange={(e) =>
                          handleUpdateStatus(
                            order._id,
                            shopOrder.shop?._id || shopOrder.shop,
                            e.target.value,
                          )
                        }
                        className={`w-full sm:w-auto px-4 py-2 border ${statusBorderColor} ${statusTextColor} rounded-lg text-sm bg-white dark:bg-zinc-800 dark:border-zinc-700 focus:outline-none focus:ring-4 focus:ring-opacity-20 capitalize font-bold shadow-sm transition-all ${
                          isLocked
                            ? "cursor-not-allowed opacity-70"
                            : "cursor-pointer"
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

                  <div className="flex flex-wrap sm:flex-nowrap justify-between items-center px-1 gap-4 mt-2 sm:mt-0">
                    <p className="font-medium text-gray-500 dark:text-zinc-400 w-full sm:w-auto text-center sm:text-left">
                      Total Amount:{" "}
                      <span className="text-gray-900 dark:text-white font-black text-xl ml-1 tracking-tight">
                        ₹{order.totalAmount}
                      </span>
                    </p>

                    <button
                      onClick={() => navigate(`/track-order/${order._id}`)}
                      className="w-full sm:w-auto text-sm font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 px-5 py-2.5 rounded-xl hover:bg-indigo-600 hover:text-white dark:hover:bg-indigo-600 dark:hover:text-white transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                    >
                      <FiTruck size={16} />
                      Track Order
                    </button>
                  </div>
                </div>

                {shopOrder.status === "out for delivery" && (
                  <div className="mt-3 p-3.5 border rounded-xl text-sm bg-orange-50/70 dark:bg-orange-950/20 border-orange-200/80 dark:border-orange-900/40">
                    <div className="flex items-center justify-between mb-2.5">
                      <p className="font-bold text-orange-900 dark:text-orange-200 flex items-center gap-2">
                        <MdDirectionsBike className="text-orange-600 dark:text-orange-400" size={18} />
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
                              "out for delivery",
                            )
                          }
                          className="text-[11px] font-bold text-orange-700 dark:text-orange-300 hover:text-orange-800 bg-orange-100 dark:bg-orange-900/50 hover:bg-orange-200 px-2.5 py-1 rounded-lg transition-colors cursor-pointer flex items-center gap-1"
                          title="Re-broadcast order to all delivery partners"
                        >
                          <FiTruck size={12} />
                          Re-broadcast
                        </button>
                      )}
                    </div>

                    {assignedBoy ? (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 text-emerald-900 dark:text-emerald-100">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-sm">
                            {(assignedBoy.fullName || assignedBoy.name || "D")[0]}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-sm">
                                {assignedBoy.fullName || assignedBoy.name || "Delivery Partner"}
                              </span>
                              <span className="bg-emerald-600 text-white text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider">
                                Accepted & On The Way
                              </span>
                            </div>
                            <p className="text-xs text-emerald-700 dark:text-emerald-300 font-medium mt-0.5">
                              📞 +91 {assignedBoy.mobile || assignedBoy.mobileNumber || "N/A"}
                              {assignedBoy.vehicleNumber && ` • 🛵 ${assignedBoy.vehicleNumber}`}
                            </p>
                          </div>
                        </div>
                      </div>
                    ) : orderAvailableBoys.length > 0 ? (
                      <div className="space-y-2">
                        {orderAvailableBoys.map((b, bIdx) => {
                          const isAssigned =
                            (b._id || b.id)?.toString() ===
                            (shopOrder?.assignDeliveryBoy?._id || shopOrder?.assignDeliveryBoy)?.toString();
                          const boyLat =
                            b?.location?.coordinates?.[1] ??
                            b?.latitude ??
                            b?.lat;
                          const boyLng =
                            b?.location?.coordinates?.[0] ??
                            b?.longitude ??
                            b?.lng;

                          const boyDistance = calculateDistance(
                            shopOrder?.shop?.location?.latitude,
                            shopOrder?.shop?.location?.longitude,
                            boyLat,
                            boyLng,
                          );

                          return (
                            <div
                              key={b._id || b.id || bIdx}
                              className={`flex items-center justify-between py-2 border-b last:border-0 ${
                                isAssigned
                                  ? "border-green-200/60 dark:border-emerald-800/40 bg-green-50/50 dark:bg-emerald-950/30 -mx-2 px-2 rounded-lg"
                                  : "border-orange-200/60 dark:border-orange-900/30"
                              }`}
                            >
                              <div>
                                <p
                                  className={`${isAssigned ? "text-green-800 dark:text-emerald-300" : "text-orange-900 dark:text-orange-200"} font-bold capitalize flex items-center gap-2`}
                                >
                                  {bIdx + 1}. {b.fullName || b.name}
                                  {isAssigned ? (
                                    <span className="bg-green-600 text-white text-[9px] px-2 py-0.5 rounded-full tracking-wide">
                                      ASSIGNED
                                    </span>
                                  ) : (
                                    <span className="bg-orange-200 dark:bg-orange-900/60 text-orange-800 dark:text-orange-300 text-[9px] px-2 py-0.5 rounded-full font-bold">
                                      Notified
                                    </span>
                                  )}
                                </p>
                                <p
                                  className={`${isAssigned ? "text-green-600/80 dark:text-emerald-400/80" : "text-orange-700/80 dark:text-orange-400/80"} font-medium ml-4 text-xs`}
                                >
                                  {b.mobile || "N/A"}
                                </p>
                              </div>

                              {boyDistance != null && !isNaN(boyDistance) && (
                                <div
                                  className={`${isAssigned ? "bg-green-100 dark:bg-emerald-900/40 text-green-800 dark:text-emerald-300" : "bg-orange-100 dark:bg-orange-900/40 text-orange-800 dark:text-orange-300"} text-xs px-2.5 py-1 rounded-md font-bold flex items-center gap-1.5 shadow-sm justify-center whitespace-nowrap`}
                                >
                                  <p
                                    className={`${isAssigned ? "text-green-600 dark:text-emerald-400" : "text-indigo-500 dark:text-indigo-400"}`}
                                  >
                                    Distance{" "}
                                    <span className="text-sm font-bold">:</span>
                                  </p>
                                  <FiNavigation
                                    size={12}
                                    className={`${isAssigned ? "text-green-600 dark:text-emerald-400" : "text-orange-600 dark:text-orange-400"}`}
                                  />
                                  {boyDistance.toFixed(1)} km
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="flex items-center justify-between p-3 rounded-lg bg-orange-100/50 dark:bg-orange-900/30 text-orange-800 dark:text-orange-300 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="relative flex h-2.5 w-2.5">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-orange-500"></span>
                          </span>
                          <span className="font-semibold">
                            Searching for nearby delivery partners...
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateStatus(
                              order._id,
                              shopOrder.shop?._id || shopOrder.shop,
                              "out for delivery",
                            )
                          }
                          className="font-bold underline cursor-pointer text-orange-900 dark:text-orange-200 hover:text-orange-950"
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
          <div className="col-span-full py-20 flex flex-col items-center justify-center text-gray-400 dark:text-zinc-500 bg-white dark:bg-zinc-900 rounded-2xl border-2 border-gray-100 dark:border-zinc-800 border-dashed shadow-sm px-4 text-center">
            <div className="p-4 bg-gray-50 dark:bg-zinc-800 rounded-full mb-4">
              <FiPackage size={40} className="text-gray-300 dark:text-zinc-600" />
            </div>
            <p className="text-xl font-bold text-gray-800 dark:text-white mb-1">
              No orders found
            </p>
            <p className="text-sm font-medium text-gray-500 dark:text-zinc-400">
              We couldn't find any orders matching your criteria.
            </p>
            {isFiltering && (
              <button
                onClick={handleClearFilters}
                className="mt-6 px-6 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-bold shadow-md hover:bg-indigo-700 transition-colors hover:shadow-lg w-full sm:w-auto cursor-pointer"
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
