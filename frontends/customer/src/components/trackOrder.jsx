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
  FiCopy,
  FiCheck,
  FiMaximize2,
  FiShield,
  FiAlertCircle,
  FiPlus,
  FiMinus,
} from "react-icons/fi";
import { FaMotorcycle, FaStore, FaUtensils } from "react-icons/fa";
import { IoIosArrowUp } from "react-icons/io";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import axios from "axios";
import { serverUrl, glassToast } from "../config";
import { AnimatePresence, motion } from "framer-motion";

import Boy from "../assets/scooter.png";
import Home from "../assets/home.png";
import Routing from "./routing";
import OrderDeliveredPopup from "./OrderDeliveredPopup";
import { useSelector } from "react-redux";
import socket from "../socket";

const deliveryIcon = new L.Icon({
  iconUrl: Boy,
  iconSize: [46, 46],
  iconAnchor: [23, 46],
  popupAnchor: [0, -40],
});

const customerIcon = new L.Icon({
  iconUrl: Home,
  iconSize: [42, 42],
  iconAnchor: [21, 42],
  popupAnchor: [0, -36],
});

const shopIcon = new L.divIcon({
  className: "custom-shop-marker",
  html: `<div style="background: linear-gradient(135deg, #ff5722, #ea580c); width: 42px; height: 42px; border-radius: 50%; display: flex; align-items: center; justify-content: center; border: 3px solid white; box-shadow: 0 8px 16px rgba(234, 88, 12, 0.35);">
           <svg stroke="currentColor" fill="none" stroke-width="2.2" viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round" style="color:white; width: 20px; height: 20px;" xmlns="http://www.w3.org/2000/svg"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"></path><line x1="3" y1="6" x2="21" y2="6"></line><path d="M16 10a4 4 0 0 1-8 0"></path></svg>
         </div>`,
  iconSize: [42, 42],
  iconAnchor: [21, 42],
  popupAnchor: [0, -36],
});

const ExpectedDeliveryTime = ({ durationInMinutes }) => {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);

  const offsetMins = durationInMinutes === "--" ? 0 : Number(durationInMinutes) || 0;
  return new Date(nowMs + offsetMins * 60000).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
};

const MapBoundsFitter = ({ start, end, trigger }) => {
  const map = useMap();
  const initialFittedRef = useRef(false);
  const prevTriggerRef = useRef(trigger);

  useEffect(() => {
    if (!start || !end || start[0] === 0 || end[0] === 0) return;

    const isInitial = !initialFittedRef.current;
    const isTriggered = trigger !== prevTriggerRef.current;

    if (isInitial || isTriggered) {
      initialFittedRef.current = true;
      prevTriggerRef.current = trigger;
      const bounds = L.latLngBounds([start, end]);
      map.fitBounds(bounds, { padding: [60, 60], animate: true, maxZoom: 16 });
    }
  }, [trigger, start, end, map]);

  return null;
};

const MapControlButtons = ({ start, end }) => {
  const map = useMap();

  const handleZoomIn = () => {
    map.zoomIn();
  };

  const handleZoomOut = () => {
    map.zoomOut();
  };

  const handleFit = () => {
    if (start && end && start[0] !== 0 && end[0] !== 0) {
      const bounds = L.latLngBounds([start, end]);
      map.fitBounds(bounds, { padding: [60, 60], animate: true, maxZoom: 16 });
    }
  };

  return (
    <div className="absolute top-4 right-4 z-[400] flex flex-col gap-2 pointer-events-auto">
      <button
        type="button"
        onClick={handleZoomIn}
        aria-label="Zoom in"
        title="Zoom In (+)"
        className="w-10 h-10 rounded-2xl bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md text-slate-700 dark:text-zinc-200 flex items-center justify-center shadow-lg border border-white/60 dark:border-zinc-700/60 hover:bg-white dark:hover:bg-zinc-800 transition-all cursor-pointer active:scale-95"
      >
        <FiPlus size={18} />
      </button>
      <button
        type="button"
        onClick={handleZoomOut}
        aria-label="Zoom out"
        title="Zoom Out (-)"
        className="w-10 h-10 rounded-2xl bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md text-slate-700 dark:text-zinc-200 flex items-center justify-center shadow-lg border border-white/60 dark:border-zinc-700/60 hover:bg-white dark:hover:bg-zinc-800 transition-all cursor-pointer active:scale-95"
      >
        <FiMinus size={18} />
      </button>
      <button
        type="button"
        onClick={handleFit}
        aria-label="Fit entire route"
        title="Fit Whole Route"
        className="w-10 h-10 rounded-2xl bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md text-slate-700 dark:text-zinc-200 flex items-center justify-center shadow-lg border border-white/60 dark:border-zinc-700/60 hover:bg-white dark:hover:bg-zinc-800 transition-all cursor-pointer active:scale-95"
      >
        <FiMaximize2 size={16} />
      </button>
    </div>
  );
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

  const [copiedOtp, setCopiedOtp] = useState(false);
  const [copiedOrderId, setCopiedOrderId] = useState(false);
  const [fitTrigger] = useState(1);
  const [isPayingOnline, setIsPayingOnline] = useState(false);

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
  const isCancelled = currentStatus.includes("cancel");
  const isDelivered = currentStatus === "delivered";
  const isOutForDeliveryOrLater = [
    "ready",
    "picked",
    "picked_up",
    "out for delivery",
    "out_for_delivery",
    "delivered",
  ].includes(currentStatus);
  const isAssigningPartner = isOutForDeliveryOrLater && !deliveryBoy;
  const showDeliveryBoyDetails = isOutForDeliveryOrLater && !!deliveryBoy;

  const itemTotal = order?.itemTotal ?? shopOrder?.subtotal ?? 0;
  const gstTotal = order?.gst ?? 0;
  const packingFeeTotal = order?.packingFee ?? 0;
  const platformFee = order?.platformFee ?? 0;
  const tipAmount = order?.tipAmount ?? 0;
  const couponDiscount = order?.couponDiscount ?? 0;
  const goldDiscount = order?.goldDiscount ?? 0;
  const goldDeliverySaved = order?.goldDeliverySaved ?? 0;
  const isGoldOrder = Boolean(order?.isGoldOrder);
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
    0,
  );

  const boyLon = Number(
    liveDeliveryBoyLocation?.lon ||
    deliveryBoyLocation?.lon ||
    deliveryBoy?.location?.coordinates?.[0] ||
    0,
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
  const startPosition = useMemo(
    () => [startLat, startLon],
    [startLat, startLon],
  );
  const customerPosition = useMemo(
    () => [customerLat, customerLon],
    [customerLat, customerLon],
  );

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
      { id: "pending", label: "Placed" },
      { id: "accepted", label: "Confirmed" },
      { id: "preparing", label: "Preparing" },
      { id: "picked", label: "Picked Up" },
      { id: "out for delivery", label: "On The Way" },
      { id: "delivered", label: "Delivered" },
    ];

    let currentIndex = 0;
    if (
      currentStatus === "pending" ||
      currentStatus === "placed" ||
      currentStatus === "payment_pending"
    ) {
      currentIndex = 0;
    } else if (
      currentStatus === "accepted" ||
      currentStatus === "confirmed"
    ) {
      currentIndex = 1;
    } else if (
      currentStatus === "preparing" ||
      currentStatus === "processing"
    ) {
      currentIndex = 2;
    } else if (
      currentStatus === "ready" ||
      currentStatus === "picked" ||
      currentStatus === "picked_up"
    ) {
      currentIndex = 3;
    } else if (
      currentStatus === "out for delivery" ||
      currentStatus === "out_for_delivery" ||
      currentStatus === "pickup" ||
      currentStatus === "way"
    ) {
      currentIndex = 4;
    } else if (currentStatus === "delivered") {
      currentIndex = 5;
    }

    return steps.map((step, index) => {
      let stepTime = null;
      if (index === 0 && orderCreatedAt) {
        stepTime = new Date(orderCreatedAt);
      } else if (index === currentIndex && shopOrderUpdatedAt) {
        stepTime = new Date(shopOrderUpdatedAt);
      }

      return {
        ...step,
        completed: index < currentIndex || isDelivered,
        active: index === currentIndex && !isDelivered && !isCancelled,
        time: stepTime,
      };
    });
  }, [currentStatus, orderCreatedAt, shopOrderUpdatedAt, isDelivered, isCancelled]);

  const getStatusPresentation = (status) => {
    const stat = status?.toLowerCase() || "pending";
    if (stat.includes("cancel")) {
      return {
        badgeText: "Cancelled",
        heroTitle: "Order Was Cancelled",
        heroSub: "This order has been cancelled and will not be delivered.",
        themeColor: "from-zinc-800 to-zinc-950",
        accentColor: "text-red-400",
        badgeBg: "bg-red-500/20 text-red-300 border-red-500/30",
      };
    }
    if (stat.includes("deliver")) {
      return {
        badgeText: "Delivered",
        heroTitle: "Order Delivered!",
        heroSub: "Order delivered! Enjoy your meal.",
        themeColor: "from-emerald-600 via-teal-600 to-emerald-700",
        accentColor: "text-emerald-200",
        badgeBg: "bg-emerald-400/20 text-emerald-100 border-emerald-400/30",
      };
    }
    if (stat.includes("out") || stat.includes("way")) {
      return {
        badgeText: "Out For Delivery",
        heroTitle: "Rider Is On The Way!",
        heroSub: "Rider is heading to your delivery location.",
        themeColor: "from-orange-500 via-rose-500 to-amber-600",
        accentColor: "text-orange-100",
        badgeBg: "bg-white/20 text-white border-white/30",
      };
    }
    if (stat.includes("ready") || stat.includes("pick")) {
      return {
        badgeText: "Order Picked Up",
        heroTitle: "Rider Picked Up Food",
        heroSub: "Rider has arrived at the restaurant and collected your food.",
        themeColor: "from-violet-600 via-purple-600 to-indigo-700",
        accentColor: "text-purple-100",
        badgeBg: "bg-white/20 text-white border-white/30",
      };
    }
    if (stat.includes("prepar") || stat.includes("process")) {
      return {
        badgeText: "Preparing Food",
        heroTitle: "Kitchen Is Preparing Food",
        heroSub: "The kitchen is cooking and packing your meal fresh.",
        themeColor: "from-amber-500 via-orange-500 to-rose-600",
        accentColor: "text-amber-100",
        badgeBg: "bg-white/20 text-white border-white/30",
      };
    }
    if (stat.includes("accept") || stat.includes("confirm")) {
      return {
        badgeText: "Order Confirmed",
        heroTitle: "Restaurant Confirmed",
        heroSub: "Restaurant has confirmed your order and sent to the kitchen.",
        themeColor: "from-blue-600 via-indigo-600 to-purple-600",
        accentColor: "text-indigo-100",
        badgeBg: "bg-white/20 text-white border-white/30",
      };
    }
    return {
      badgeText: "Order Placed",
      heroTitle: "We've Received Your Order",
      heroSub: "Waiting for the restaurant to confirm your order.",
      themeColor: "from-orange-500 via-rose-500 to-orange-600",
      accentColor: "text-orange-100",
      badgeBg: "bg-white/20 text-white border-white/30",
    };
  };

  const statusMeta = getStatusPresentation(currentStatus);

  const durationInMinutes =
    routeInfo?.duration > 0
      ? Math.ceil(routeInfo.duration)
      : estimatedTime || 0;

  const formatTime = (date) => {
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  const handleCopy = (text, type) => {
    if (!text) return;
    navigator.clipboard.writeText(String(text));
    if (type === "otp") {
      setCopiedOtp(true);
      setTimeout(() => setCopiedOtp(false), 2000);
    } else {
      setCopiedOrderId(true);
      setTimeout(() => setCopiedOrderId(false), 2000);
    }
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
      const {
        orderId: updatedOrderId,
        shopId,
        status,
        assignDeliveryBoy,
        orderStatus,
      } = data;
      if (updatedOrderId?.toString() !== targetOrderId) return;

      setOrder((prev) => {
        if (!prev) return prev;

        return {
          ...prev,
          orderStatus:
            orderStatus ||
            (status === "delivered" ? "delivered" : prev.orderStatus),
          shopOrders: prev.shopOrders.map((so) => {
            const currentShopId = (so.shop?._id || so.shop)?.toString();

            if (!shopId || currentShopId === shopId?.toString()) {
              return {
                ...so,
                status: status,
                assignDeliveryBoy:
                  assignDeliveryBoy || so.assignDeliveryBoy,
                updatedAt: new Date(),
              };
            }

            return so;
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
      if (
        locOrderId?.toString() === targetOrderId &&
        location?.lat &&
        location?.lon
      ) {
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
            shopOrders: prev.shopOrders.map((so) => ({
              ...so,
              status: "cancelled",
            })),
          };
        });
      }
    };

    const handlePaymentUpdated = (data) => {
      if (data?.orderId === targetOrderId || data?._id === targetOrderId) {
        setOrder((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            paymentMethod: "online",
            paymentStatus: "paid",
            payment: true,
          };
        });
      }
    };

    socket.on("update-status", handleUpdateStatus);
    socket.on("delivery-otp", handleDeliveryOtp);
    socket.on("delivery-boy-location", handleDeliveryBoyLocation);
    socket.on("order-cancelled", handleOrderCancelled);
    socket.on("orderPaymentUpdated", handlePaymentUpdated);

    return () => {
      socket.emit("leave-order", { orderId: targetOrderId });
      socket.off("update-status", handleUpdateStatus);
      socket.off("delivery-otp", handleDeliveryOtp);
      socket.off("delivery-boy-location", handleDeliveryBoyLocation);
      socket.off("order-cancelled", handleOrderCancelled);
      socket.off("orderPaymentUpdated", handlePaymentUpdated);
    };
  }, [userData?._id, order?._id, orderId]);

  const handlePayOnline = async () => {
    if (!order?._id || isPayingOnline) return;
    try {
      setIsPayingOnline(true);
      const { data } = await axios.post(
        `${serverUrl}/api/order/create-razorpay-order/${order._id}`,
        {},
        { withCredentials: true },
      );
      if (!data?.success || !data?.razorpay) {
        glassToast(
          data?.message || "Failed to initialize online payment",
          "error",
        );
        setIsPayingOnline(false);
        return;
      }

      const razorpayOptions = {
        key: data.razorpay.key,
        amount: data.razorpay.amount,
        currency: data.razorpay.currency,
        name: "Food Delivery",
        description: `Pay Online for Order #${order._id.toString().slice(-6).toUpperCase()}`,
        order_id: data.razorpay.orderId,
        prefill: {
          name: userData?.fullName || order?.user?.fullName || "",
          contact: userData?.mobile || order?.user?.mobile || "",
          email: userData?.email || order?.user?.email || "",
        },
        theme: {
          color: "#059669",
        },
        handler: async function (response) {
          try {
            const verifyRes = await axios.post(
              `${serverUrl}/api/order/verify-payment`,
              {
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                orderId: order._id,
              },
              { withCredentials: true },
            );
            if (verifyRes?.data?.success) {
              setOrder((prev) => ({
                ...prev,
                paymentMethod: "online",
                paymentStatus: "paid",
                payment: true,
              }));
              glassToast(
                "Payment successful! Order marked as Paid Online.",
                "success",
              );
            }
          } catch (err) {
            console.error("Payment verification error:", err);
            glassToast(
              err.response?.data?.message || "Payment verification failed",
              "error",
            );
          } finally {
            setIsPayingOnline(false);
          }
        },
        modal: {
          ondismiss: function () {
            setIsPayingOnline(false);
          },
        },
      };

      const rzp = new window.Razorpay(razorpayOptions);
      rzp.on("payment.failed", function (response) {
        console.error("Razorpay payment failed:", response);
        glassToast(
          "Payment was cancelled. Order remains as Cash on Delivery.",
          "error",
        );
        setIsPayingOnline(false);
      });
      rzp.open();
    } catch (err) {
      console.error("Initiate payment error:", err);
      glassToast(
        err.response?.data?.message ||
          "Could not start payment. Please try again.",
        "error",
      );
      setIsPayingOnline(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-[#FAF9F6] dark:bg-[black] text-slate-600 dark:text-zinc-400">
        <div className="w-16 h-16 rounded-full border-4 border-orange-500/20 border-t-orange-500 animate-spin mb-4"></div>
        <p className="text-base font-bold tracking-wide">
          Connecting to live order tracking...
        </p>
        <p className="text-xs text-slate-400 dark:text-zinc-500 mt-1">
          Preparing map and partner coordinates
        </p>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-[#FAF9F6] dark:bg-[black] px-4 text-center">
        <div className="w-16 h-16 rounded-3xl bg-red-500/10 text-red-500 flex items-center justify-center text-2xl mb-4">
          <FiAlertCircle />
        </div>
        <h2 className="text-xl font-black text-slate-900 dark:text-white">
          Order Details Unavailable
        </h2>
        <p className="text-sm text-slate-500 dark:text-zinc-400 max-w-sm mt-1.5 mb-6">
          We could not locate this order or the tracking link has expired.
        </p>
        <button
          onClick={() => navigate("/my-orders")}
          className="px-6 py-3 bg-[#ff4d2d] text-white rounded-2xl font-bold text-sm shadow-lg shadow-orange-500/20 hover:bg-[#e03d1e] transition-colors cursor-pointer"
        >
          View My Orders
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-[#FAF9F6] dark:bg-[black] font-sans text-slate-800 dark:text-zinc-100 transition-colors duration-200">
      <header className="sticky top-0 z-40 w-full bg-white/80 dark:bg-zinc-900/80 backdrop-blur-xl border-b border-slate-200/80 dark:border-zinc-800/80 shadow-sm transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-18 flex items-center justify-between">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <button
              onClick={() => navigate("/my-orders")}
              aria-label="Back to Orders"
              className="w-10 h-10 rounded-2xl bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-zinc-700 transition-colors cursor-pointer shrink-0"
            >
              <FiArrowLeft size={18} />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight truncate">
                  Live Order Tracking
                </h1>
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  Live
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-slate-400 dark:text-zinc-500 mt-0.5">
                <span className="font-mono">#{orderId?.slice(-8)}</span>
                <button
                  onClick={() => handleCopy(orderId, "orderId")}
                  className="hover:text-slate-600 dark:hover:text-zinc-300 transition-colors cursor-pointer p-0.5"
                  title="Copy full order ID"
                >
                  {copiedOrderId ? (
                    <FiCheck className="text-emerald-500" size={13} />
                  ) : (
                    <FiCopy size={12} />
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex flex-col items-end">
              <span className="text-[10px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider">
                Current Status
              </span>
              <span className="text-xs sm:text-sm font-black text-[#ff4d2d] uppercase tracking-wide">
                {currentStatus}
              </span>
            </div>
            {shop?.image && (
              <img
                src={shop.image}
                alt={shop?.name || "Shop"}
                className="w-10 h-10 rounded-2xl object-cover border border-slate-200 dark:border-zinc-800 shadow-sm shrink-0 hidden sm:block"
              />
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          <div className="lg:col-span-7 xl:col-span-7 order-1 lg:order-1 lg:sticky lg:top-24 space-y-4">
            <div className="w-full h-[320px] sm:h-[420px] lg:h-[calc(100vh-140px)] lg:min-h-[540px] max-h-[750px] bg-slate-200 dark:bg-zinc-800 relative rounded-3xl overflow-hidden shadow-xl border border-slate-200/80 dark:border-zinc-800 z-0">
              <MapContainer
                center={startLat !== 0 ? startPosition : [22.5726, 88.3639]}
                zoom={14}
                minZoom={3}
                maxZoom={19}
                scrollWheelZoom={true}
                doubleClickZoom={true}
                touchZoom={true}
                dragging={true}
                style={{ width: "100%", height: "100%" }}
                zoomControl={false}
              >
                <MapBoundsFitter
                  start={startPosition}
                  end={customerPosition}
                  trigger={fitTrigger}
                />
                <MapControlButtons
                  start={startPosition}
                  end={customerPosition}
                />
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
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
                      <div className="p-1 font-sans">
                        <p className="font-black text-sm text-slate-900">
                          {showDeliveryBoyDetails
                            ? deliveryBoy?.fullName || "Delivery Partner"
                            : shop?.name || "Restaurant"}
                        </p>
                        <p className="text-xs text-slate-500 font-medium">
                          {showDeliveryBoyDetails
                            ? "On the route with your order"
                            : "Food is being prepared here"}
                        </p>
                      </div>
                    </Popup>
                  </Marker>
                )}

                {customerLat !== 0 && (
                  <Marker position={customerPosition} icon={customerIcon}>
                    <Popup>
                      <div className="p-1 font-sans">
                        <p className="font-black text-sm text-slate-900">
                          {isAddressObject
                            ? deliveryAddress.receiverName
                            : order?.user?.fullName || "Your Location"}
                        </p>
                        <p className="text-xs text-slate-500 font-medium">
                          Delivery Destination
                        </p>
                      </div>
                    </Popup>
                  </Marker>
                )}
              </MapContainer>

              <div className="absolute top-4 left-4 z-[400] flex items-center gap-2 pointer-events-auto">
                <div className="bg-white/90 dark:bg-zinc-900/90 backdrop-blur-md px-3.5 py-2 rounded-2xl shadow-lg border border-white/60 dark:border-zinc-700/60 flex items-center gap-2.5">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                  </span>
                  <span className="text-xs font-black text-slate-800 dark:text-zinc-100 uppercase tracking-wider">
                    {showDeliveryBoyDetails ? "Rider Moving" : "Live GPS"}
                  </span>
                </div>
              </div>

              <div className="absolute bottom-4 inset-x-4 z-[400] pointer-events-none">
                <div className="bg-white/90 dark:bg-zinc-900/90 backdrop-blur-xl rounded-2xl sm:rounded-3xl p-3.5 sm:p-4 shadow-2xl border border-white/60 dark:border-zinc-800/80 pointer-events-auto flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-orange-500 to-rose-500 text-white flex items-center justify-center shrink-0 shadow-md shadow-orange-500/20">
                      <FaMotorcycle size={20} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                        Estimated Arrival
                      </p>
                      <h4 className="text-sm sm:text-base font-black text-slate-900 dark:text-white truncate">
                        {isDelivered
                          ? "Order Delivered"
                          : isCancelled
                          ? "Cancelled"
                          : durationInMinutes === "--"
                          ? "Calculating..."
                          : `${durationInMinutes} mins away`}
                      </h4>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 sm:gap-4 shrink-0 text-right">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                        Distance
                      </p>
                      <p className="text-xs sm:text-sm font-black text-slate-800 dark:text-zinc-200">
                        {routeInfo.distance > 0
                          ? `${routeInfo.distance.toFixed(1)} km`
                          : `${
                              calculateDistance(
                                startLat,
                                startLon,
                                customerLat,
                                customerLon,
                              )?.toFixed(1) || 0
                            } km`}
                      </p>
                    </div>
                    <div className="border-l border-slate-200 dark:border-zinc-800 pl-3 sm:pl-4">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                        Expected By
                      </p>
                      <p className="text-xs sm:text-sm font-black text-[#ff4d2d]">
                        {isDelivered
                          ? "Completed"
                          : isCancelled
                          ? "--:--"
                          : <ExpectedDeliveryTime durationInMinutes={durationInMinutes} />}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 xl:col-span-5 order-2 lg:order-2 space-y-4">
            {shop?.rushMode && !isDelivered && !isCancelled && (
              <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800/60 rounded-3xl p-4 flex items-center gap-3 text-amber-800 dark:text-amber-200 shadow-sm">
                <span className="text-2xl animate-bounce">⚡</span>
                <div className="text-xs">
                  <p className="font-extrabold text-sm text-amber-900 dark:text-amber-100 flex items-center gap-1.5">
                    <span>Delivery Partner Busy</span>
                    <span className="text-[10px] font-black uppercase tracking-wider bg-amber-200/80 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 px-2 py-0.5 rounded-full">
                      Rush Hour
                    </span>
                  </p>
                  <p className="mt-0.5 font-medium text-amber-700 dark:text-amber-300">
                    Delivery partner is busy right now. Your order may take a little longer than usual to arrive.
                  </p>
                </div>
              </div>
            )}

            <div
              className={`w-full bg-gradient-to-br ${statusMeta.themeColor} rounded-3xl p-5 sm:p-6 text-white shadow-xl relative overflow-hidden`}
            >
              <div className="absolute top-0 right-0 w-44 h-44 bg-white/10 rounded-full blur-3xl -mr-12 -mt-12 pointer-events-none"></div>

              <div className="relative z-10">
                <div className="flex items-center justify-between gap-3 mb-4">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider border backdrop-blur-md ${statusMeta.badgeBg}`}
                  >
                    <FiCheckCircle size={14} />
                    {statusMeta.badgeText}
                  </span>
                  {shopOrder?.updatedAt && (
                    <span className="text-[11px] font-semibold text-white/80 bg-white/10 backdrop-blur-md px-2.5 py-0.5 rounded-full border border-white/10">
                      Updated {formatTime(new Date(shopOrder.updatedAt))}
                    </span>
                  )}
                </div>

                <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white leading-tight">
                  {statusMeta.heroTitle}
                </h2>
                <p className="text-xs sm:text-sm text-white/85 font-medium mt-1 leading-relaxed">
                  {statusMeta.heroSub}
                </p>

                <div className="w-full mt-6 pt-5 border-t border-white/20">
                  <div className="relative w-full flex justify-between items-center">
                    <div className="absolute top-2 left-0 w-full h-1 bg-black/20 rounded-full -z-0"></div>

                    <div
                      className="absolute top-2 left-0 h-1 bg-white rounded-full -z-0 transition-all duration-700 ease-out"
                      style={{
                        width: `${
                          timeline.findIndex((s) => s.active) >= 0
                            ? (timeline.findIndex((s) => s.active) /
                                (timeline.length - 1)) *
                              100
                            : isDelivered
                            ? 100
                            : 0
                        }%`,
                      }}
                    ></div>

                    {timeline.map((step) => (
                      <div
                        key={step.id}
                        className="flex flex-col items-center relative z-10"
                      >
                        <div
                          className={`w-5 h-5 rounded-full flex items-center justify-center transition-all duration-300 shadow-md ${
                            step.completed || isDelivered
                              ? "bg-white text-emerald-600 scale-105"
                              : step.active
                              ? "bg-white text-orange-500 ring-4 ring-white/30 scale-110"
                              : "bg-white/30 border border-white/50 text-transparent"
                          }`}
                        >
                          {(step.completed || isDelivered) && (
                            <FiCheck size={12} className="stroke-[3]" />
                          )}
                          {step.active && !isDelivered && (
                            <div className="w-2 h-2 rounded-full bg-orange-600 animate-pulse"></div>
                          )}
                        </div>

                        <span
                          className={`text-[9px] sm:text-[10px] text-center mt-2 font-black uppercase tracking-wider ${
                            step.completed || step.active || isDelivered
                              ? "text-white"
                              : "text-white/60"
                          }`}
                        >
                          {step.label}
                        </span>

                        <span className="text-[8px] font-mono text-white/70 mt-0.5 h-3">
                          {step.time ? formatTime(step.time) : ""}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {order?.deliveryOtp && !isDelivered && (
              <div className="w-full bg-rose-50 dark:bg-rose-950/20 border-2 border-dashed border-rose-300 dark:border-rose-900/60 rounded-3xl p-4 sm:p-5 flex items-center justify-between gap-4 shadow-sm">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-12 h-12 rounded-2xl bg-rose-500/10 dark:bg-rose-500/20 text-[#ff4d2d] flex items-center justify-center text-2xl shrink-0">
                    <FiShield />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider text-rose-700 dark:text-rose-400">
                        Delivery PIN / OTP
                      </span>
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300">
                        Confidential
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-zinc-300 font-medium mt-0.5 leading-snug">
                      Share this code with the rider only at your doorstep.
                      {order?.paymentMethod?.toLowerCase() === "online" || order?.paymentStatus === "paid" ? (
                        <span className="block text-emerald-600 dark:text-emerald-400 font-bold text-[11px] mt-0.5">
                          ✓ Paid via Online • No payment needed at delivery
                        </span>
                      ) : (
                        <span className="block text-amber-700 dark:text-amber-400 font-bold text-[11px] mt-0.5">
                          💵 Pay on Delivery • Pay via Online (UPI) or Cash (₹{grandTotal.toLocaleString("en-IN")})
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="bg-[#ff4d2d] text-white px-4 py-2 rounded-2xl text-lg sm:text-xl font-mono font-black tracking-widest shadow-md shadow-orange-500/20">
                    {order.deliveryOtp}
                  </div>
                  <button
                    onClick={() => handleCopy(order.deliveryOtp, "otp")}
                    aria-label="Copy OTP"
                    className="p-2.5 rounded-xl bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-700 transition-colors cursor-pointer"
                    title="Copy PIN"
                  >
                    {copiedOtp ? (
                      <FiCheck className="text-emerald-500" size={16} />
                    ) : (
                      <FiCopy size={16} />
                    )}
                  </button>
                </div>
              </div>
            )}

            {isAssigningPartner ? (
              <div className="bg-white dark:bg-zinc-900 rounded-3xl p-6 shadow-sm border border-orange-100 dark:border-zinc-800 text-center relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-b from-orange-50/50 dark:from-orange-950/20 to-transparent pointer-events-none"></div>
                <div className="relative z-10 flex flex-col items-center">
                  <div className="relative w-16 h-16 mb-4">
                    <div className="absolute inset-0 bg-orange-400/20 rounded-full animate-ping"></div>
                    <div
                      className="absolute inset-2 bg-orange-500/30 rounded-full animate-ping"
                      style={{ animationDelay: "0.4s" }}
                    ></div>
                    <div className="absolute inset-0 m-auto w-12 h-12 rounded-2xl bg-gradient-to-tr from-orange-500 to-rose-500 text-white flex items-center justify-center shadow-lg shadow-orange-500/30">
                      <FaMotorcycle size={22} />
                    </div>
                  </div>
                  <h3 className="font-black text-slate-900 dark:text-white text-base sm:text-lg">
                    Assigning Nearby Partner...
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mt-1 max-w-sm leading-relaxed">
                    We are dispatching the best delivery specialist nearby to
                    pick up your warm meal.
                  </p>
                </div>
              </div>
            ) : showDeliveryBoyDetails ? (
              <div className="bg-white dark:bg-zinc-900 rounded-3xl p-4 sm:p-5 shadow-sm border border-slate-200/80 dark:border-zinc-800 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="relative shrink-0">
                    <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 flex items-center justify-center overflow-hidden">
                      {deliveryBoy.profilePic ? (
                        <img
                          src={deliveryBoy.profilePic}
                          alt={deliveryBoy.fullName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <FiUser
                          size={24}
                          className="text-slate-400 dark:text-zinc-500"
                        />
                      )}
                    </div>
                    <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center text-[10px] border-2 border-white dark:border-zinc-900">
                      <FiCheck />
                    </span>
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                        Delivery Partner
                      </span>
                      <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
                        Verified
                      </span>
                    </div>
                    <h3 className="font-black text-slate-900 dark:text-white text-base sm:text-lg capitalize truncate mt-0.5">
                      {deliveryBoy.fullName || "Delivery Partner"}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-zinc-400 font-medium">
                      On scooter • Fast delivery
                    </p>
                  </div>
                </div>

                {deliveryBoy.mobile && (
                  <a
                    href={`tel:${deliveryBoy.mobile}`}
                    aria-label="Call delivery partner"
                    className="h-11 px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs sm:text-sm flex items-center gap-2 shadow-lg shadow-emerald-500/20 transition-all cursor-pointer shrink-0 active:scale-95"
                  >
                    <FiPhone size={15} />
                    <span>Call</span>
                  </a>
                )}
              </div>
            ) : null}

            {order.isScheduled && (
              <div className="w-full bg-gradient-to-r from-indigo-900 via-purple-900 to-indigo-950 rounded-3xl p-5 text-white border border-indigo-700/50 shadow-lg relative overflow-hidden">
                <div className="flex items-start justify-between gap-3 relative z-10">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center text-amber-300 shrink-0">
                      <FiClock size={24} />
                    </div>
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30">
                        Scheduled Delivery
                      </span>
                      <h3 className="text-base sm:text-lg font-black mt-1">
                        {order.scheduledDate || "Scheduled Delivery"}
                      </h3>
                      <p className="text-xs text-indigo-200 font-bold">
                        Slot: {order.scheduledTimeSlot || "As per schedule"}
                      </p>
                    </div>
                  </div>
                </div>
                <p className="text-[11px] text-indigo-200 mt-3 pt-3 border-t border-white/10 leading-relaxed">
                  Food will be freshly prepared and dispatched for your slot (
                  <span className="font-bold text-white">
                    {order.scheduledTimeSlot}
                  </span>
                  ).
                </p>
              </div>
            )}

            {(order.cookingInstruction || shopOrder?.cookingInstruction) && (
              <div className="w-full bg-amber-50/70 dark:bg-amber-950/20 rounded-3xl p-4 sm:p-5 border border-amber-200/80 dark:border-amber-800/40 shadow-sm flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 flex items-center justify-center text-lg shrink-0">
                  <FaUtensils size={16} />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-400 block">
                    Special Cooking Instruction
                  </span>
                  <p className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-zinc-200 mt-0.5 break-words">
                    &ldquo;
                    {order.cookingInstruction ||
                      shopOrder?.cookingInstruction}
                    &rdquo;
                  </p>
                </div>
              </div>
            )}

            {order?.paymentMethod?.toLowerCase() === "cod" &&
              !isDelivered &&
              !isCancelled &&
              order?.paymentStatus !== "paid" ? (
                <div className="bg-gradient-to-br from-amber-50/90 via-orange-50/60 to-white dark:from-zinc-900 dark:via-zinc-900/95 dark:to-zinc-900 border border-amber-200/90 dark:border-amber-500/20 rounded-3xl p-5 shadow-sm space-y-3.5 transition-all">
                  <div className="flex items-start gap-3.5">
                    <div className="w-11 h-11 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center text-xl shrink-0 shadow-inner">
                      💳
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white">
                          Cash on Delivery • ₹{grandTotal.toLocaleString("en-IN")}
                        </h4>
                        <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                          Payment Pending
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-zinc-300 mt-1 leading-relaxed">
                        Avoid looking for exact change at your doorstep. You can switch and pay online right now with UPI, Google Pay, PhonePe, Cards, or Netbanking.
                      </p>
                    </div>
                  </div>

                  <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                    <button
                      type="button"
                      disabled={isPayingOnline}
                      onClick={handlePayOnline}
                      className="flex-1 inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 active:scale-[0.99] text-white font-extrabold text-sm shadow-md shadow-emerald-600/20 transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      {isPayingOnline ? (
                        <>
                          <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                          <span>Opening Online Payment...</span>
                        </>
                      ) : (
                        <>
                          <span className="text-base">⚡</span>
                          <span>Pay ₹{grandTotal.toLocaleString("en-IN")} Online Now</span>
                        </>
                      )}
                    </button>
                    <div className="flex items-center justify-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-zinc-400 py-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                      <span>UPI / Cards / NetBanking</span>
                    </div>
                  </div>
                </div>
              ) : (order?.paymentMethod?.toLowerCase() === "online" || order?.paymentStatus === "paid") && (
                <div className="bg-gradient-to-br from-emerald-50/90 via-teal-50/50 to-white dark:from-zinc-900 dark:via-zinc-900 dark:to-zinc-900 border border-emerald-200/90 dark:border-emerald-500/25 rounded-3xl p-5 shadow-sm flex items-start gap-3.5 transition-all">
                  <div className="w-11 h-11 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-xl shrink-0 shadow-inner">
                    <FiCheckCircle size={22} className="stroke-[2.5]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white">
                        Paid via Online • ₹{grandTotal.toLocaleString("en-IN")}
                      </h4>
                      <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                        Prepaid Verified
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-zinc-300 mt-1 leading-relaxed">
                      Payment received successfully. No cash payment needed at your doorstep! Simply share your delivery PIN with the rider when they arrive.
                    </p>
                  </div>
                </div>
              )}

            <div className="bg-white dark:bg-zinc-900 rounded-3xl p-5 shadow-sm border border-slate-200/80 dark:border-zinc-800">
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-2xl bg-rose-50 dark:bg-rose-950/50 text-[#ff4d2d] flex items-center justify-center shrink-0">
                  <FiMapPin size={20} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-center mb-1">
                    <h4 className="text-[10px] sm:text-xs font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider">
                      Delivery Address
                    </h4>
                    {deliveryAddress?.addressType && (
                      <span className="text-[9px] font-black text-[#ff4d2d] bg-rose-50 dark:bg-rose-950/60 px-2 py-0.5 rounded-full uppercase">
                        {deliveryAddress.addressType}
                      </span>
                    )}
                  </div>

                  <p className="font-bold text-slate-900 dark:text-zinc-100 text-sm sm:text-base capitalize mb-0.5 truncate">
                    {deliveryAddress?.receiverName ||
                      order?.user?.fullName ||
                      "Delivery Location"}
                  </p>

                  <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-zinc-400 leading-snug break-words">
                    {deliveryAddress?.flatNo && `${deliveryAddress.flatNo}, `}
                    {deliveryAddress?.buildingName &&
                      `${deliveryAddress.buildingName}, `}
                    {deliveryAddress?.streetArea ||
                      deliveryAddress?.address ||
                      deliveryAddress?.areaName ||
                      deliveryAddress?.city ||
                      "Address details saved"}
                  </p>

                  {deliveryAddress?.mobileNumber && (
                    <p className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-zinc-300 mt-2 flex items-center gap-1.5">
                      <FiPhone size={12} className="text-[#ff4d2d]" />
                      +91 {deliveryAddress.mobileNumber}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-zinc-900 rounded-3xl p-5 shadow-sm border border-slate-200/80 dark:border-zinc-800 space-y-4">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-zinc-800">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 overflow-hidden shrink-0 flex items-center justify-center">
                    {shop?.image ? (
                      <img
                        src={shop.image}
                        alt={shop.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <FaStore
                        size={18}
                        className="text-slate-400 dark:text-zinc-500"
                      />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-black text-slate-900 dark:text-white text-base capitalize truncate">
                      {shop?.name || "Restaurant"}
                    </h3>
                    <p className="text-xs text-slate-400 dark:text-zinc-500 font-mono mt-0.5">
                      {shopOrder?.items?.length || 0} items ordered
                    </p>
                  </div>
                </div>

                {shopOrder?.owner?.mobile && (
                  <a
                    href={`tel:${shopOrder.owner.mobile}`}
                    aria-label="Call restaurant"
                    className="w-10 h-10 rounded-2xl bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 hover:text-emerald-500 dark:hover:text-emerald-400 flex items-center justify-center transition-colors shrink-0"
                    title="Call Store"
                  >
                    <FiPhone size={16} />
                  </a>
                )}
              </div>

              <div className="space-y-3">
                <h4 className="text-[10px] sm:text-xs font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider flex items-center gap-1.5">
                  <FiBox size={13} />
                  Items in this order
                </h4>

                <div className="space-y-2.5">
                  {shopOrder?.items?.map((item, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between gap-3 p-2.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/40 border border-slate-100 dark:border-zinc-800/60"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {item.image ? (
                          <img
                            src={item.image}
                            alt={item.name}
                            className="w-10 h-10 rounded-xl object-cover shrink-0 border border-slate-200 dark:border-zinc-700"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-xl bg-slate-200 dark:bg-zinc-700 flex items-center justify-center text-slate-400 shrink-0">
                            <FiShoppingBag size={16} />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-bold text-xs sm:text-sm text-slate-800 dark:text-zinc-100 capitalize truncate">
                            {item.name}
                          </p>
                          <p className="text-xs text-slate-400 dark:text-zinc-500 font-medium">
                            ₹{item.price}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-black text-xs px-2.5 py-1 rounded-xl bg-white dark:bg-zinc-700 border border-slate-200 dark:border-zinc-600 text-slate-800 dark:text-zinc-200">
                          ×{item.quantity}
                        </span>
                        <span className="font-black text-xs sm:text-sm text-slate-900 dark:text-white min-w-[50px] text-right">
                          ₹{item.price * item.quantity}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div
                className="w-full bg-slate-50 dark:bg-zinc-800/50 rounded-2xl border border-slate-200/80 dark:border-zinc-800 overflow-hidden"
                ref={billRef}
              >
                <button
                  onClick={() => setShowBill(!showBill)}
                  className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-slate-100/70 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs sm:text-sm text-slate-800 dark:text-zinc-100">
                      Payment & Bill Receipt
                    </span>
                    {order?.paymentMethod && (
                      <span
                        className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border ${
                          order.paymentMethod?.toLowerCase() === "online" || order?.paymentStatus === "paid"
                            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                            : "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20"
                        }`}
                      >
                        {order.paymentMethod?.toLowerCase() === "online" || order?.paymentStatus === "paid"
                          ? "Paid via Online"
                          : "Cash"}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-black text-sm sm:text-base text-[#ff4d2d]">
                      ₹{grandTotal.toLocaleString("en-IN")}
                    </span>
                    <IoIosArrowUp
                      className={`text-slate-400 dark:text-zinc-400 transition-transform duration-300 ${
                        showBill ? "rotate-180" : ""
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
                      className="border-t border-slate-200/80 dark:border-zinc-800 p-4 space-y-2.5 text-xs text-slate-600 dark:text-zinc-400"
                    >
                      <div className="flex justify-between">
                        <span>Items Subtotal</span>
                        <span>₹{itemTotal.toLocaleString("en-IN")}</span>
                      </div>

                      {gstTotal > 0 && (
                        <div className="flex justify-between">
                          <span>Government Taxes (GST)</span>
                          <span>
                            ₹{Math.round(gstTotal).toLocaleString("en-IN")}
                          </span>
                        </div>
                      )}

                      {packingFeeTotal > 0 && (
                        <div className="flex justify-between">
                          <span>Restaurant Packaging</span>
                          <span>
                            ₹{packingFeeTotal.toLocaleString("en-IN")}
                          </span>
                        </div>
                      )}

                      {platformFee > 0 && (
                        <div className="flex justify-between">
                          <span>Platform Service Fee</span>
                          <span>₹{platformFee.toLocaleString("en-IN")}</span>
                        </div>
                      )}

                      <div className="flex justify-between">
                        <span>Delivery Partner Fee</span>
                        <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                          {deliveryFee > 0
                            ? `₹${deliveryFee.toLocaleString("en-IN")}`
                            : isGoldOrder && goldDeliverySaved > 0
                              ? `FREE • GOLD (₹${goldDeliverySaved} saved)`
                              : "FREE"}
                        </span>
                      </div>

                      {tipAmount > 0 && (
                        <div className="flex justify-between">
                          <span>Delivery Rider Tip</span>
                          <span>₹{tipAmount.toLocaleString("en-IN")}</span>
                        </div>
                      )}

                      {couponDiscount > 0 && (
                        <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-bold">
                          <span>Coupon Savings</span>
                          <span>
                            -₹{couponDiscount.toLocaleString("en-IN")}
                          </span>
                        </div>
                      )}

                      {goldDiscount > 0 && (
                        <div className="flex justify-between text-amber-600 dark:text-amber-400 font-bold">
                          <span>👑 Gold Extra Discount</span>
                          <span>
                            -₹{goldDiscount.toLocaleString("en-IN")}
                          </span>
                        </div>
                      )}

                      <div className="border-t border-dashed border-slate-200 dark:border-zinc-700 pt-3 mt-3 flex justify-between items-center">
                        <span className="font-black text-sm text-slate-900 dark:text-white">
                          Grand Total
                        </span>
                        <span className="font-black text-lg text-[#ff4d2d]">
                          ₹{grandTotal.toLocaleString("en-IN")}
                        </span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            <div className="flex items-center justify-between bg-white dark:bg-zinc-900 rounded-3xl p-4 sm:p-5 shadow-sm border border-slate-200/80 dark:border-zinc-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400 flex items-center justify-center text-xl shrink-0">
                  <FiHelpCircle />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                    Need Help With Your Order?
                  </h4>
                  <p className="text-xs text-slate-400 dark:text-zinc-500 font-medium">
                    Our 24x7 support team is here to assist you
                  </p>
                </div>
              </div>
              <button
                onClick={() => navigate("/my-orders")}
                className="px-4 py-2.5 bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-800 dark:text-zinc-200 rounded-2xl font-bold text-xs transition-colors cursor-pointer shrink-0"
              >
                Help Desk
              </button>
            </div>
          </div>
        </div>
      </main>

      <OrderDeliveredPopup
        isOpen={showDeliveredPopup}
        onClose={() => setShowDeliveredPopup(false)}
        deliveryBoy={deliveryBoy}
        shopName={shop?.name}
        shopImage={shop?.image}
      />
    </div>
  );
};

export default TrackOrder;