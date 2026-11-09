import { useMemo, useEffect, useState, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  FiArrowLeft,
  FiPhone,
  FiMapPin,
  FiClock,
  FiBox,
  FiCheckCircle,
  FiHelpCircle,
  FiShoppingBag,
  FiUser,
} from "react-icons/fi";
import { FaMotorcycle } from "react-icons/fa";
import { IoIosArrowUp } from "react-icons/io";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import axios from "axios";
import { serverUrl } from "../config";
import { AnimatePresence, motion } from "framer-motion";

import Boy from "../assets/scooter.png";
import Home from "../assets/Home.png";
import Routing from "./routing";
import OrderDeliveredPopup from "./OrderDeliveredPopup";
import { useSelector } from "react-redux";
import socket from "../socket";

const deliveryIcon = new L.Icon({
  iconUrl: Boy,
  iconSize: [45, 45],
  iconAnchor: [22, 45],
});

const customerIcon = new L.Icon({
  iconUrl: Home,
  iconSize: [40, 40],
  iconAnchor: [20, 40],
});

const shopIcon = new L.divIcon({
  className: "custom-shop-marker",
  html: `<div style="background-color: #f97316; width: 40px; height: 40px; border-radius: 50%; display: flex; align-items: center; justify-content: center; border: 3px solid white; box-shadow: 0 4px 6px rgba(0,0,0,0.3);">
           <svg stroke="currentColor" fill="none" stroke-width="2" viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round" color="white" style="color:white; width: 20px; height: 20px;" xmlns="http://www.w3.org/2000/svg"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"></path><line x1="3" y1="6" x2="21" y2="6"></line><path d="M16 10a4 4 0 0 1-8 0"></path></svg>
         </div>`,
  iconSize: [40, 40],
  iconAnchor: [20, 40],
});

const MapUpdater = ({ center }) => {
  const map = useMap();
  useEffect(() => {
    if (center && center[0] !== 0 && center[1] !== 0) {
      map.flyTo(center, map.getZoom(), { animate: true });
    }
  }, [center, map]);
  return null;
};

const calculateDistance = (lat1, lon1, lat2, lon2) => {
  if (!lat1 || !lon1 || !lat2 || !lon2) return null;
  if (lat1 === lat2 && lon1 === lon2) return 0;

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
  return R * c;
};

const TrackOrder = () => {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);

  const [routeInfo, setRouteInfo] = useState({
    distance: 0,
    duration: 0,
  });

  const [showBill, setShowBill] = useState(false);
  const billRef = useRef(null);

  useEffect(() => {
    let ignore = false;
    const fetchOrder = async () => {
      try {
        const { data } = await axios.get(
          `${serverUrl}/api/order/get-order-by-id/${orderId}`,
          { withCredentials: true },
        );
        if (!ignore && data?.success) {
          setOrder(data.order);
        }
      } catch (error) {
        if (!ignore) {
          console.error("Error fetching order tracking details:", error);
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };

    if (orderId) {
      fetchOrder();
    }
    return () => {
      ignore = true;
    };
  }, [orderId]);

  const shopOrder = order?.shopOrders?.[0];
  const deliveryBoy = shopOrder?.assignDeliveryBoy;
  const shop = shopOrder?.shop;
  const deliveryAddress = order?.deliveryAddress;
  const isAddressObject =
    deliveryAddress && typeof deliveryAddress === "object";

  const currentStatus = (shopOrder?.status || "pending").toLowerCase();
  const isOutForDeliveryOrLater = ["out for delivery", "delivered"].includes(
    currentStatus,
  );
  const isAssigningPartner = isOutForDeliveryOrLater && !deliveryBoy;
  const showDeliveryBoyDetails = isOutForDeliveryOrLater && !!deliveryBoy;

  const itemTotal = order?.itemTotal ?? shopOrder?.subtotal ?? 0;
  const gstTotal = order?.gst ?? 0;
  const packingFeeTotal = order?.packingFee ?? 0;
  const platformFee = order?.platformFee ?? 0;
  const tipAmount = order?.tipAmount ?? 0;
  const couponDiscount = order?.couponDiscount ?? 0;
  const deliveryFee = order?.deliveryFee ?? 0;
  const grandTotal = order?.totalAmount ?? 0;
  const [showDeliveredPopup, setShowDeliveredPopup] = useState(false);
  const [hasPopupShown, setHasPopupShown] = useState(false);
  const [liveDeliveryBoyLocation, setLiveDeliveryBoyLocation] = useState(null);
  const deliveryBoyCoordinates = deliveryBoy?.location?.coordinates;
  const deliveryBoyLocation = useMemo(() => {
    if (deliveryBoyCoordinates?.length === 2) {
      return {
        lat: Number(deliveryBoyCoordinates[1]),
        lon: Number(deliveryBoyCoordinates[0]),
      };
    }
    return null;
  }, [deliveryBoyCoordinates]);
  const shopLat = Number(
    shop?.location?.coordinates?.[1] ||
    shop?.location?.latitude ||
    shop?.location?.lat ||
    0,
  );

  const shopLon = Number(
    shop?.location?.coordinates?.[0] ||
    shop?.location?.longitude ||
    shop?.location?.lng ||
    0,
  );

  const boyLat = Number(
    liveDeliveryBoyLocation?.lat ||
    deliveryBoyLocation?.lat ||
    deliveryBoy?.location?.coordinates?.[1] ||
    0
  );

  const boyLon = Number(
    liveDeliveryBoyLocation?.lon ||
    deliveryBoyLocation?.lon ||
    deliveryBoy?.location?.coordinates?.[0] ||
    0
  );

  const customerLat = Number(
    deliveryAddress?.location?.coordinates?.[1] ||
    deliveryAddress?.location?.lat ||
    deliveryAddress?.latitude ||
    deliveryAddress?.lat ||
    0,
  );

  const customerLon = Number(
    deliveryAddress?.location?.coordinates?.[0] ||
    deliveryAddress?.location?.lng ||
    deliveryAddress?.longitude ||
    deliveryAddress?.lon ||
    0,
  );

  const startLat = showDeliveryBoyDetails ? boyLat : shopLat;
  const startLon = showDeliveryBoyDetails ? boyLon : shopLon;
  const startPosition = [startLat, startLon];
  const customerPosition = [customerLat, customerLon];
  const [currentTime, setCurrentTime] = useState(new Date());

  const { userData } = useSelector((state) => state.user);

  const estimatedTime = useMemo(() => {
    const minsPerKm = 3;
    const distanceKm = calculateDistance(
      startLat,
      startLon,
      customerLat,
      customerLon,
    );
    if (distanceKm !== null && !isNaN(distanceKm)) {
      const mins = Math.ceil(distanceKm * minsPerKm);
      return mins <= 0 ? 1 : mins;
    }
    return "--";
  }, [startLat, startLon, customerLat, customerLon]);

  const orderCreatedAt = order?.createdAt;
  const shopOrderUpdatedAt = shopOrder?.updatedAt;

  const timeline = useMemo(() => {
    const steps = [
      { id: "pending", label: "Order Placed" },
      { id: "accepted", label: "Accepted" },
      { id: "preparing", label: "Preparing" },
      { id: "processing", label: "Processing" },
      { id: "out for delivery", label: "Out for Delivery" },
      { id: "delivered", label: "Delivered" },
    ];

    let currentIndex = steps.findIndex(
      (s) =>
        s.id === currentStatus ||
        (s.id === "picked" && currentStatus === "pickup"),
    );
    if (currentIndex === -1) currentIndex = 0;

    return steps.map((step, index) => {
      let stepTime = null;
      if (index === 0 && orderCreatedAt) {
        stepTime = new Date(orderCreatedAt);
      } else if (index === currentIndex && shopOrderUpdatedAt) {
        stepTime = new Date(shopOrderUpdatedAt);
      }

      return {
        ...step,
        completed: index < currentIndex,
        active: index === currentIndex,
        time: stepTime,
      };
    });
  }, [currentStatus, orderCreatedAt, shopOrderUpdatedAt]);

  const getProgressDetails = (status) => {
    const stat = status?.toLowerCase() || "processing";

    if (stat.includes("place") || stat === "pending") {
      return { width: 15, label: "Order Placed" };
    }
    if (stat.includes("accept")) {
      return { width: 45, label: "Order Accepted" };
    }
    if (stat.includes("prepar")) {
      return { width: 45, label: "Order preparing" };
    }
    if (stat.includes("out") || stat.includes("pick") || stat.includes("way")) {
      return { width: 75, label: "Out for Delivery" };
    }
    if (stat.includes("deliver") || stat.includes("complet")) {
      return { width: 100, label: "Delivered", isComplete: true };
    }
    if (stat.includes("cancel")) {
      return { width: 100, label: "Cancelled", isCancelled: true };
    }

    return { width: 25, label: "Processing" };
  };

  const {
    label: statusLabel,
    isComplete,
  } = getProgressDetails(shopOrder?.status);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const durationInMinutes =
    routeInfo?.duration > 0
      ? Math.ceil(routeInfo.duration)
      : estimatedTime || 0;

  const expectedDeliveryTime = new Date(
    currentTime.getTime() +
    (durationInMinutes === "--" ? 0 : durationInMinutes) * 60000,
  );

  const formatTime = (date) => {
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  useEffect(() => {
    if (currentStatus === "delivered" && !hasPopupShown) {
      const timer = setTimeout(() => {
        setShowDeliveredPopup(true);
        setHasPopupShown(true);
      }, 1500);

      return () => clearTimeout(timer);
    }
  }, [currentStatus, hasPopupShown]);

  useEffect(() => {
    const targetOrderId = (order?._id || orderId)?.toString();
    if (!targetOrderId || !socket) return;

    socket.emit("join-order", { orderId: targetOrderId });

    const handleUpdateStatus = (data) => {
      const { orderId: updatedOrderId, shopId, status, assignDeliveryBoy, orderStatus } = data;
      if (updatedOrderId?.toString() !== targetOrderId) return;

      setOrder((prev) => {
        if (!prev) return prev;

        return {
          ...prev,
          orderStatus: orderStatus || (status === "delivered" ? "delivered" : prev.orderStatus),
          shopOrders: prev.shopOrders.map((shopOrder) => {
            const currentShopId = (
              shopOrder.shop?._id || shopOrder.shop
            )?.toString();

            if (!shopId || currentShopId === shopId?.toString()) {
              return {
                ...shopOrder,
                status: status,
                assignDeliveryBoy: assignDeliveryBoy || shopOrder.assignDeliveryBoy,
                updatedAt: new Date(),
              };
            }

            return shopOrder;
          }),
        };
      });

      if (status === "delivered") {
        setShowDeliveredPopup(true);
      }
    };

    const handleDeliveryOtp = ({ orderId: otpOrderId, deliveryOtp }) => {
      if (otpOrderId?.toString() === targetOrderId) {
        setOrder((prev) => (prev ? { ...prev, deliveryOtp } : prev));
      }
    };

    const handleDeliveryBoyLocation = ({ orderId: locOrderId, location }) => {
      if (locOrderId?.toString() === targetOrderId && location?.lat && location?.lon) {
        setLiveDeliveryBoyLocation({
          lat: Number(location.lat),
          lon: Number(location.lon),
        });
      }
    };

    const handleOrderCancelled = ({ orderId: cancelOrderId }) => {
      if (cancelOrderId?.toString() === targetOrderId) {
        setOrder((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            orderStatus: "cancelled",
            shopOrders: prev.shopOrders.map((so) => ({ ...so, status: "cancelled" })),
          };
        });
      }
    };

    socket.on("update-status", handleUpdateStatus);
    socket.on("delivery-otp", handleDeliveryOtp);
    socket.on("delivery-boy-location", handleDeliveryBoyLocation);
    socket.on("order-cancelled", handleOrderCancelled);

    return () => {
      socket.emit("leave-order", { orderId: targetOrderId });
      socket.off("update-status", handleUpdateStatus);
      socket.off("delivery-otp", handleDeliveryOtp);
      socket.off("delivery-boy-location", handleDeliveryBoyLocation);
      socket.off("order-cancelled", handleOrderCancelled);
    };
  }, [userData?._id, order?._id, orderId]);

  const formatTimeWithSeconds = (date) => {
    return date.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center font-medium text-slate-500 dark:text-zinc-400 bg-slate-50 dark:bg-[#0c0c0e]">
        Loading live tracking details...
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center text-red-500 font-medium bg-slate-50 dark:bg-[#0c0c0e]">
        Order tracking information unavailable.
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-[#FAF9F6] dark:bg-[#0c0c0e] font-sans pb-8 overflow-x-hidden flex flex-col text-slate-800 dark:text-zinc-100 transition-colors duration-200">
      <div className="sticky top-0 z-50 w-full bg-[#FAF9F6]/95 dark:bg-[#0c0c0e]/95 backdrop-blur-md border-b border-slate-200 dark:border-zinc-800 px-4 py-3 sm:py-4 flex items-center justify-between shadow-sm dark:shadow-none">
        <div className="flex items-center gap-3 overflow-hidden">
          <button
            onClick={() => navigate("/")}
            aria-label="Go back"
            className="p-2 bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 rounded-full hover:bg-slate-200 dark:hover:bg-zinc-700 transition-colors cursor-pointer shrink-0"
          >
            <FiArrowLeft size={20} />
          </button>
          <div className="min-w-0">
            <h1 className="text-lg font-black text-slate-800 dark:text-white tracking-tight truncate">
              Track Order
            </h1>
            <p className="text-[10px] sm:text-xs text-slate-400 dark:text-zinc-500 font-medium uppercase tracking-wider">
              ID: {orderId?.slice(-8)}
            </p>
          </div>
        </div>
        <div className="flex flex-col items-end shrink-0 pl-2">
          <span className="text-[9px] sm:text-[10px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-widest">
            Status
          </span>
          <span className="text-xs sm:text-sm font-black text-orange-600 dark:text-orange-400 uppercase">
            {currentStatus}
          </span>
        </div>
      </div>

      <div className="w-full max-w-xl mx-auto px-3 sm:px-4 pt-4 pb-6 flex flex-col gap-4 sm:gap-5 flex-1">
        {order.isScheduled && (
          <div className="w-full bg-gradient-to-r from-indigo-900 via-purple-900 to-indigo-950 rounded-3xl p-5 text-white border border-indigo-700/50 shadow-lg relative overflow-hidden">
            <div className="flex items-start justify-between gap-3 relative z-10">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center text-amber-300">
                  <FiClock size={24} />
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30">
                    🕒 Scheduled Delivery
                  </span>
                  <h3 className="text-base sm:text-lg font-black mt-1">
                    {order.scheduledDate || "Scheduled Delivery"}
                  </h3>
                  <p className="text-xs text-indigo-200 font-bold">
                    Delivery Slot: {order.scheduledTimeSlot || "As per schedule"}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-indigo-300 font-semibold block">Kitchen Prep</span>
                <span className="text-xs font-black text-amber-300">Timed Fresh</span>
              </div>
            </div>
            <p className="text-[11px] text-indigo-200 mt-3 pt-3 border-t border-white/10 leading-relaxed">
              ✨ Your food will be freshly prepared and dispatched to arrive hot at your doorstep during your chosen slot (
              <span className="font-bold text-white">{order.scheduledTimeSlot}</span>).
            </p>
          </div>
        )}

        <div className="w-full bg-gradient-to-br from-orange-500 to-rose-600 rounded-[1.5rem] sm:rounded-[2rem] p-5 sm:p-6 text-white shadow-xl shadow-orange-200/50 dark:shadow-none relative overflow-hidden shrink-0">
          <div className="absolute top-0 right-0 w-32 h-32 sm:w-40 sm:h-40 bg-white/10 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none"></div>

          <div className="relative z-10">
            <div className="flex justify-between items-start mb-6">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <p className="text-orange-100 text-[13px] sm:text-sm font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <FiCheckCircle size={15} className="text-orange-200" />
                    {statusLabel}
                  </p>
                  {shopOrder?.updatedAt && (
                    <span className="text-orange-200 text-[10px] sm:text-[11px] font-semibold bg-white/10 px-2 py-0.5 rounded-full border border-white/10">
                      {new Date(shopOrder.updatedAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-6 sm:gap-8 mt-4">
                  <div>
                    <p className="text-[11px] sm:text-xs text-orange-200 uppercase tracking-wide">
                      Distance
                    </p>
                    <p className="text-base sm:text-lg font-bold">
                      {routeInfo.distance > 0
                        ? `${routeInfo.distance.toFixed(1)} km`
                        : `${calculateDistance(
                          startLat,
                          startLon,
                          customerLat,
                          customerLon,
                        )?.toFixed(1) || 0
                        } km`}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] sm:text-xs text-orange-200 uppercase tracking-wide">
                      ETA
                    </p>
                    <p className="text-base sm:text-lg font-bold">
                      {durationInMinutes} min
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col items-end gap-2 shrink-0">
                <p className="flex items-center gap-1 text-[10px] sm:text-[11px] text-orange-200 font-medium mr-1 font-mono">
                  <FiClock size={12} />
                  Current Time: {formatTimeWithSeconds(currentTime)}
                </p>
                <div className="bg-white/20 backdrop-blur-md rounded-2xl px-4 py-3 flex flex-col items-center justify-center shadow-inner border border-white/10 min-w-[100px] sm:min-w-[110px]">
                  <FaMotorcycle size={22} className="text-white mb-2" />
                  <p className="text-[9px] sm:text-[10px] text-orange-100 uppercase tracking-widest mb-0.5">
                    Expected By
                  </p>
                  <p className="text-sm sm:text-base font-bold text-white tracking-wide">
                    {durationInMinutes === "--"
                      ? "--:--"
                      : formatTime(expectedDeliveryTime)}
                  </p>
                </div>
              </div>
            </div>

            <div className="w-full mt-6 pt-4 border-t border-white/20">
              <div className="relative w-full flex justify-between">
                <div className="absolute top-1.5 left-0 w-full h-1 bg-black/20 rounded-full -z-0"></div>

                <div
                  className="absolute top-1.5 left-0 h-1 bg-white rounded-full -z-0 transition-all duration-700 ease-out"
                  style={{
                    width: `${timeline.findIndex((s) => s.active) > 0
                      ? (timeline.findIndex((s) => s.active) /
                        (timeline.length - 1)) *
                      100
                      : isComplete
                        ? 100
                        : 0
                      }%`,
                  }}
                ></div>

                {timeline.map((step) => (
                  <div
                    key={step.id}
                    className="flex flex-col items-center relative z-10 w-12 sm:w-16"
                  >
                    <div
                      className={`w-4 h-4 rounded-full flex items-center justify-center transition-colors duration-500 shadow-sm ${step.completed || step.active || isComplete
                        ? "bg-white"
                        : "bg-orange-400/50 border-2 border-white/40"
                        }`}
                    >
                      {(step.completed || isComplete) && (
                        <FiCheckCircle size={10} className="text-orange-500" />
                      )}
                      {step.active && !isComplete && (
                        <div className="w-2 h-2 rounded-full bg-orange-500 animate-pulse"></div>
                      )}
                    </div>

                    <span
                      className={`text-[8px] sm:text-[9px] text-center mt-1.5 font-bold uppercase tracking-wider ${step.completed || step.active || isComplete
                        ? "text-white"
                        : "text-white/60"
                        }`}
                    >
                      {step.label}
                    </span>

                    <span className="text-[8px] font-mono text-orange-200 mt-0.5 h-3">
                      {step.time
                        ? step.time.toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                        : ""}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {order?.deliveryOtp && currentStatus !== "delivered" && (
          <div className="w-full bg-[#FFF5F6] dark:bg-red-950/30 border border-[#E23744]/30 dark:border-red-900/40 rounded-2xl p-4 flex items-center justify-between shadow-sm">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#E23744]/10 dark:bg-red-950/60 text-[#E23744] flex items-center justify-center font-bold text-lg">
                🔐
              </div>
              <div>
                <span className="text-[11px] font-bold text-gray-500 dark:text-zinc-400 uppercase tracking-wider block">
                  Delivery PIN / OTP
                </span>
                <p className="text-xs text-gray-600 dark:text-zinc-300 font-medium mt-0.5">
                  Share this code with your delivery partner only at doorstep
                </p>
              </div>
            </div>
            <div className="bg-[#E23744] text-white px-4 py-2 rounded-xl text-lg font-black tracking-widest shadow-md">
              {order.deliveryOtp}
            </div>
          </div>
        )}

        <div className="w-full h-[35vh] min-h-[250px] sm:h-[400px] bg-slate-200 dark:bg-zinc-800 relative rounded-2xl sm:rounded-3xl overflow-hidden shadow-sm border border-slate-200 dark:border-zinc-800 shrink-0 z-0">
          <MapContainer
            center={startLat !== 0 ? startPosition : [22.5726, 88.3639]}
            zoom={14}
            style={{ width: "100%", height: "100%" }}
            zoomControl={false}
          >
            <MapUpdater
              center={startLat !== 0 ? startPosition : [22.5726, 88.3639]}
            />
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {Routing && startLat !== 0 && customerLat !== 0 && (
              <Routing
                start={startPosition}
                end={customerPosition}
                onRouteFound={setRouteInfo}
              />
            )}

            {startLat !== 0 && (
              <Marker
                position={startPosition}
                icon={showDeliveryBoyDetails ? deliveryIcon : shopIcon}
              >
                <Popup>
                  {showDeliveryBoyDetails
                    ? "Delivery Partner"
                    : "Shop Location"}
                </Popup>
              </Marker>
            )}

            {customerLat !== 0 && (
              <Marker position={customerPosition} icon={customerIcon}>
                <Popup>
                  {isAddressObject
                    ? deliveryAddress.receiverName
                    : order?.user?.fullName || "Delivery Location"}
                </Popup>
              </Marker>
            )}
          </MapContainer>
        </div>

        <div className="w-full space-y-4 relative z-10 flex-1">
          {isAssigningPartner ? (
            <div className="bg-white dark:bg-zinc-900 rounded-2xl p-5 shadow-sm border border-orange-100 dark:border-zinc-800 flex flex-col items-center justify-center text-center relative overflow-hidden">
              <div className="absolute inset-0 bg-orange-50/40 dark:bg-orange-950/20"></div>
              <div className="relative z-10 flex flex-col items-center">
                <div className="relative w-14 h-14 mb-3">
                  <div className="absolute inset-0 bg-orange-200 dark:bg-orange-800 rounded-full animate-ping opacity-60"></div>
                  <div
                    className="absolute inset-2 bg-orange-300 dark:bg-orange-700 rounded-full animate-ping opacity-60"
                    style={{ animationDelay: "0.5s" }}
                  ></div>
                  <div className="absolute inset-0 m-auto w-10 h-10 flex items-center justify-center bg-orange-500 rounded-full z-10 shadow-lg shadow-orange-500/30">
                    <FaMotorcycle size={18} className="text-white" />
                  </div>
                </div>
                <h3 className="font-bold text-slate-800 dark:text-zinc-100 text-base">
                  Assigning Delivery Partner...
                </h3>
                <p className="text-slate-500 dark:text-zinc-400 text-xs mt-1 px-4 leading-relaxed">
                  Hang tight! We are looking for the best delivery partner
                  nearby to pick up your order.
                </p>
              </div>
            </div>
          ) : showDeliveryBoyDetails ? (
            <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 shadow-sm border border-slate-100 dark:border-zinc-800 flex items-center justify-between">
              <div className="flex items-center gap-3 sm:gap-4 overflow-hidden">
                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 flex items-center justify-center text-slate-400 dark:text-zinc-400 shrink-0 overflow-hidden">
                  {deliveryBoy.profilePic ? (
                    <img
                      src={deliveryBoy.profilePic}
                      alt={deliveryBoy.fullName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <FiUser size={20} className="sm:w-6 sm:h-6" />
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-slate-900 dark:text-white text-base sm:text-lg leading-tight capitalize truncate">
                    Assigned Partner
                  </h3>
                  <p className="font-mono font-semibold text-slate-500 dark:text-zinc-400 text-[10px] sm:text-[11px] bg-slate-100 dark:bg-zinc-800 px-2 py-0.5 rounded uppercase mt-1 inline-block truncate">
                    Name:{" "}
                    <span className="text-orange-600 dark:text-orange-400 capitalize">
                      {deliveryBoy.fullName || "Delivery Partner"}
                    </span>
                  </p>
                </div>
              </div>

              {deliveryBoy.mobile && (
                <a
                  href={`tel:${deliveryBoy.mobile}`}
                  aria-label="Call delivery partner"
                  className="w-10 h-10 shrink-0 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors"
                >
                  <FiPhone size={18} />
                </a>
              )}
            </div>
          ) : null}

          {isAddressObject ? (
            <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 sm:p-5 shadow-sm border border-slate-100 dark:border-zinc-800 flex items-start gap-3 sm:gap-4">
              <div className="w-10 h-10 bg-rose-50 dark:bg-rose-950/50 text-rose-500 dark:text-rose-400 rounded-xl flex items-center justify-center shrink-0">
                <FiMapPin size={20} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex justify-between items-center mb-1">
                  <h4 className="text-[10px] sm:text-xs font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider">
                    Delivery Address
                  </h4>
                  {deliveryAddress.addressType && (
                    <span className="text-[9px] sm:text-[10px] font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60 px-2 py-0.5 rounded uppercase">
                      {deliveryAddress.addressType}
                    </span>
                  )}
                </div>

                <p className="font-bold text-slate-800 dark:text-zinc-100 text-sm sm:text-base capitalize mb-0.5 truncate">
                  {deliveryAddress.receiverName}
                </p>
                <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-zinc-400 leading-snug break-words">
                  {deliveryAddress.flatNo && `${deliveryAddress.flatNo}, `}
                  {deliveryAddress.buildingName &&
                    `${deliveryAddress.buildingName}, `}
                  {deliveryAddress.streetArea || deliveryAddress.address}
                </p>
                {deliveryAddress.mobileNumber && (
                  <p className="text-xs sm:text-sm font-semibold text-slate-600 dark:text-zinc-300 mt-2 flex items-center gap-1.5">
                    <FiPhone size={12} /> +91 {deliveryAddress.mobileNumber}
                  </p>
                )}
              </div>
            </div>
          ) : order?.user ? (
            <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 sm:p-5 shadow-sm border border-slate-100 dark:border-zinc-800 flex items-start gap-3 sm:gap-4">
              <div className="w-10 h-10 bg-rose-50 dark:bg-rose-950/50 text-rose-500 dark:text-rose-400 rounded-xl flex items-center justify-center shrink-0">
                <FiMapPin size={20} />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex justify-between items-center mb-1">
                  <h4 className="text-[10px] sm:text-xs font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider">
                    Delivery Address
                  </h4>

                  {deliveryAddress?.addressType && (
                    <span className="text-[9px] sm:text-[10px] font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60 px-2 py-0.5 rounded uppercase">
                      {deliveryAddress.addressType}
                    </span>
                  )}
                </div>

                <p className="font-bold text-slate-800 dark:text-zinc-100 text-sm sm:text-base capitalize mb-0.5">
                  {deliveryAddress?.receiverName || "Delivery Location"}
                </p>

                <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-zinc-400 leading-snug">
                  {deliveryAddress?.flatNo && `${deliveryAddress.flatNo}, `}

                  {deliveryAddress?.buildingName &&
                    `${deliveryAddress.buildingName}, `}

                  {deliveryAddress?.streetArea ||
                    deliveryAddress?.address ||
                    deliveryAddress?.areaName ||
                    deliveryAddress?.city ||
                    "Address not available"}
                </p>

                {deliveryAddress?.mobileNumber && (
                  <p className="text-xs sm:text-sm font-semibold text-slate-600 dark:text-zinc-300 mt-2 flex items-center gap-1.5">
                    <FiPhone size={12} />
                    +91 {deliveryAddress.mobileNumber}
                  </p>
                )}
              </div>
            </div>
          ) : null}

          <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 sm:p-5 shadow-sm border border-slate-100 dark:border-zinc-800">
            <div className="flex items-center gap-3 mb-4 pb-4 border-b border-slate-100 dark:border-zinc-800 w-full">
              <div className="w-10 h-10 sm:w-12 sm:h-12 bg-slate-50 dark:bg-zinc-800 rounded-xl overflow-hidden border border-slate-100 dark:border-zinc-800 shrink-0 flex items-center justify-center">
                {shop?.image ? (
                  <img
                    src={shop.image}
                    alt={shop.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <FiShoppingBag
                    size={18}
                    className="text-slate-400 sm:text-[20px]"
                  />
                )}
              </div>

              <div className="flex-1 min-w-0">
                <h3 className="font-bold text-slate-900 dark:text-white text-base sm:text-lg capitalize truncate">
                  {shop?.name || "Store"}
                </h3>

                <p className="text-[10px] sm:text-xs font-mono text-slate-500 dark:text-zinc-400 mt-0.5 uppercase tracking-wider">
                  Order #{orderId?.slice(-8)}
                </p>
              </div>

              {shopOrder?.owner?.mobile && (
                <a
                  href={`tel:${shopOrder.owner.mobile}`}
                  aria-label="Call shop owner"
                  className="w-10 h-10 shrink-0 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors"
                >
                  <FiPhone size={18} />
                </a>
              )}
            </div>

            <div className="space-y-3 mb-4">
              <h4 className="text-[10px] sm:text-xs font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider mb-2 flex items-center gap-2">
                <FiBox /> Ordered Items
              </h4>

              {shopOrder?.items?.map((item, index) => (
                <div
                  key={index}
                  className="flex justify-between items-center border-b border-dashed border-slate-100 dark:border-zinc-800 pb-3 mb-3 last:border-0 last:pb-0 last:mb-0 gap-2"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {item.image && (
                      <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0 bg-slate-50 dark:bg-zinc-800 border border-slate-100 dark:border-zinc-800">
                        <img
                          src={item.image}
                          alt={item.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="flex flex-col min-w-0">
                      <span className="font-semibold text-sm text-slate-700 dark:text-zinc-200 capitalize truncate">
                        {item.name}
                      </span>
                      <span className="text-xs text-slate-400 dark:text-zinc-500 font-medium">
                        ₹{item.price}
                      </span>
                    </div>
                  </div>

                  <span className="font-bold text-slate-900 dark:text-zinc-100 bg-slate-50 dark:bg-zinc-800 px-2 py-1 sm:px-2.5 sm:py-1 rounded-lg text-xs sm:text-sm border border-slate-100 dark:border-zinc-700 shrink-0">
                    ×{item.quantity}
                  </span>
                </div>
              ))}
            </div>

            <div
              className="relative w-full overflow-hidden bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-2xl shadow-sm"
              ref={billRef}
            >
              <button
                onClick={() => setShowBill(!showBill)}
                className="w-full flex items-center justify-between px-5 py-4 hover:bg-gray-50 dark:hover:bg-zinc-800/60 transition-colors z-10 relative bg-white dark:bg-zinc-900 cursor-pointer"
              >
                <span className="font-semibold text-gray-800 dark:text-zinc-100 tracking-wide">
                  View Bill Details
                </span>
                <div className="flex items-center gap-2">
                  {!showBill && (
                    <span className="font-bold text-lg text-[#ff4d2d]">
                      ₹{grandTotal.toLocaleString("en-IN")}
                    </span>
                  )}
                  <IoIosArrowUp
                    className={`text-gray-500 dark:text-zinc-400 transition-transform duration-300 ${showBill ? "rotate-180" : ""
                      }`}
                  />
                </div>
              </button>

              <AnimatePresence>
                {showBill && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="border-t border-gray-100 dark:border-zinc-800 bg-white dark:bg-zinc-900"
                  >
                    <div className="p-4 space-y-3 text-sm">
                      <div className="flex justify-between text-gray-600 dark:text-zinc-400">
                        <span>Item Total</span>
                        <span>₹{itemTotal.toLocaleString("en-IN")}</span>
                      </div>

                      {gstTotal > 0 && (
                        <div className="flex justify-between text-gray-600 dark:text-zinc-400">
                          <span>GST</span>
                          <span>
                            ₹{Math.round(gstTotal).toLocaleString("en-IN")}
                          </span>
                        </div>
                      )}

                      {packingFeeTotal > 0 && (
                        <div className="flex justify-between text-gray-600 dark:text-zinc-400">
                          <span>Packing</span>
                          <span>
                            ₹{packingFeeTotal.toLocaleString("en-IN")}
                          </span>
                        </div>
                      )}

                      <div className="flex justify-between text-gray-600 dark:text-zinc-400">
                        <span>Platform Fee</span>
                        <span>₹{platformFee.toLocaleString("en-IN")}</span>
                      </div>

                      <div className="flex justify-between text-gray-600 dark:text-zinc-400">
                        <span>Delivery Fee</span>

                        <span className="text-blue-600 dark:text-blue-400 font-bold">
                          {deliveryFee > 0
                            ? `₹${deliveryFee.toLocaleString("en-IN")}`
                            : "FREE"}
                        </span>
                      </div>

                      {tipAmount > 0 && (
                        <div className="flex justify-between text-gray-600 dark:text-zinc-400">
                          <span>Delivery Tip</span>
                          <span>₹{tipAmount.toLocaleString("en-IN")}</span>
                        </div>
                      )}

                      {couponDiscount > 0 && (
                        <div className="flex justify-between text-green-600 dark:text-green-400">
                          <span>Coupon Discount</span>
                          <span>
                            -₹{couponDiscount.toLocaleString("en-IN")}
                          </span>
                        </div>
                      )}

                      <div className="border-t border-dashed border-gray-200 dark:border-zinc-800 mt-4 pt-4 flex justify-between items-center">
                        <span className="font-black text-gray-900 dark:text-white text-base">
                          Total
                        </span>

                        <span className="font-black text-xl text-red-600 dark:text-red-400">
                          ₹{grandTotal.toLocaleString("en-IN")}
                        </span>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          <div className="flex items-center justify-between bg-slate-900 dark:bg-zinc-850 text-white rounded-2xl p-4 shadow-lg border border-transparent dark:border-zinc-800 mt-2">
            <div className="flex items-center gap-3">
              <FiHelpCircle
                size={22}
                className="text-slate-400 sm:text-[24px]"
              />
              <div>
                <h4 className="font-bold text-sm sm:text-base">Need Help?</h4>
                <p className="text-[10px] sm:text-xs text-slate-400 font-medium">
                  Contact customer support anytime
                </p>
              </div>
            </div>
            <button className="px-4 py-2 bg-white/10 hover:bg-white/20 transition-colors rounded-xl font-bold text-xs sm:text-sm cursor-pointer shrink-0">
              Support
            </button>
          </div>
        </div>
      </div>
      <OrderDeliveredPopup
        isOpen={showDeliveredPopup}
        onClose={() => setShowDeliveredPopup(false)}
        deliveryBoy={deliveryBoy}
        shopName={shop?.name}
        shopImage={shop?.image}
      />
      <style
        dangerouslySetInnerHTML={{
          __html: `
        @keyframes shimmer {
          100% { transform: translateX(100%); }
        }
      `,
        }}
      />
    </div>
  );
};

export default TrackOrder;
