import { useState, useEffect, useRef, useMemo } from "react";
import {
  FiPackage,
  FiShoppingBag,
  FiRefreshCcw,
  FiMoreVertical,
  FiShare2,
  FiFileText,
  FiTrash2,
  FiSearch,
  FiMic,
  FiX,
  FiClock,
  FiCheck,
  FiArrowRight,
  FiAlertCircle,
} from "react-icons/fi";
import { FaStore, FaMotorcycle, FaStar } from "react-icons/fa";
import { IoIosArrowForward } from "react-icons/io";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { setMyOrders } from "../redux/userSlice";
import axios from "axios";
import { addToCart } from "../redux/cartSlice";
import { glassToast, serverUrl } from "../config";
import { RxCross2 } from "react-icons/rx";

const formatCurrency = (amount) => {
  return Number(amount || 0).toLocaleString("en-IN");
};

const formatDate = (dateString) => {
  if (!dateString) return "Just now";
  try {
    const d = new Date(dateString);
    return Number.isNaN(d.getTime()) ? "Just now" : d.toLocaleString();
  } catch {
    return "Just now";
  }
};

const getOrderStage = (status) => {
  const s = status?.toLowerCase() || "";
  if (s === "delivered") return 4;
  if (s === "out for delivery" || s === "picked") return 3;
  if (s === "preparing" || s === "ready" || s === "accepted") return 2;
  return 1;
};

const UserOrderPage = ({ orders = [] }) => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [activeTab, setActiveTab] = useState("all");
  const [activeDropdown, setActiveDropdown] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef(null);
  const { myOrders, itemsInMyCity } = useSelector((state) => state.user);

  const [ratingOrder, setRatingOrder] = useState(null);
  const [foodRating, setFoodRating] = useState(5);
  const [hoverFoodRating, setHoverFoodRating] = useState(0);
  const [riderRating, setRiderRating] = useState(5);
  const [hoverRiderRating, setHoverRiderRating] = useState(0);
  const [ratingComment, setRatingComment] = useState("");
  const [selectedRatingTags, setSelectedRatingTags] = useState([]);
  const [isSubmittingRating, setIsSubmittingRating] = useState(false);

  const handleOpenRating = (order) => {
    setRatingOrder(order);
    setFoodRating(order.rating || 5);
    setHoverFoodRating(0);
    setRiderRating(order.deliveryRating || 5);
    setHoverRiderRating(0);
    setRatingComment(order.ratingComment || "");
    setSelectedRatingTags([]);
  };

  const handleCloseRating = () => {
    setRatingOrder(null);
    setIsSubmittingRating(false);
  };

  const handleSubmitRating = async () => {
    if (!ratingOrder?._id) return;
    try {
      setIsSubmittingRating(true);
      const combinedComment = [
        selectedRatingTags.join(", "),
        ratingComment.trim(),
      ]
        .filter(Boolean)
        .join(" — ");

      const { data } = await axios.post(
        `${serverUrl}/api/order/rate/${ratingOrder._id}`,
        {
          rating: foodRating,
          ratingComment: combinedComment,
          deliveryRating: riderRating,
        },
        { withCredentials: true },
      );

      if (data?.success) {
        dispatch(
          setMyOrders(
            (myOrders || []).map((o) =>
              o._id === ratingOrder._id
                ? {
                    ...o,
                    rating: foodRating,
                    ratingComment: combinedComment,
                    deliveryRating: riderRating,
                  }
                : o,
            ),
          ),
        );
        glassToast("Thank you for your rating! ⭐", "success");
        handleCloseRating();
      } else {
        glassToast(data?.message || "Failed to submit rating", "error");
      }
    } catch (error) {
      console.error("Submit rating error:", error);
      glassToast(
        error.response?.data?.message || "Failed to submit rating",
        "error",
      );
    } finally {
      setIsSubmittingRating(false);
    }
  };

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (!e.target.closest(".order-dropdown-container")) {
        setActiveDropdown(null);
      }
    };
    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, []);

  useEffect(() => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = "en-US";
      recognition.onstart = () => setIsListening(true);
      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || "";
        setSearchTerm(transcript.replace(/[.]$/, ""));
      };

      recognition.onend = () => setIsListening(false);
      recognition.onerror = (event) => {
        console.error("Speech recognition error:", event.error);
        setIsListening(false);
      };
      recognitionRef.current = recognition;
    }

    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch (e) {
          console.debug("Recognition abort error:", e);
        }
      }
    };
  }, []);

  const toggleListening = () => {
    if (!recognitionRef.current) {
      alert("Voice search is not supported in this browser.");
      return;
    }
    if (isListening) {
      recognitionRef.current.stop();
    } else {
      setSearchTerm("");
      recognitionRef.current.start();
      setIsListening(true);
    }
  };

  const getOrderStatusInfo = (order) => {
    const allShopStatuses =
      order.shopOrders?.map((so) => so.status?.toLowerCase()) || [];
    let overallStatus;
    if (order.orderStatus?.toLowerCase() === "cancelled") {
      overallStatus = "cancelled";
    } else if (allShopStatuses.length > 0) {
      if (allShopStatuses.every((s) => s === "delivered")) {
        overallStatus = "delivered";
      } else if (allShopStatuses.every((s) => s === "cancelled")) {
        overallStatus = "cancelled";
      } else if (allShopStatuses.every((s) => s === "out for delivery")) {
        overallStatus = "out for delivery";
      } else if (
        allShopStatuses.includes("delivered") &&
        allShopStatuses.includes("out for delivery")
      ) {
        overallStatus = "partial";
      } else {
        overallStatus = allShopStatuses[0] || "processing";
      }
    } else {
      overallStatus = order.orderStatus || "processing";
    }
    return overallStatus;
  };

  const safeOrders = useMemo(() => {
    return Array.isArray(orders) ? orders : [];
  }, [orders]);

  const counts = useMemo(() => {
    let active = 0;
    let delivered = 0;
    let cancelled = 0;

    safeOrders.forEach((o) => {
      const st = getOrderStatusInfo(o);
      if (st === "delivered") {
        delivered += 1;
      } else if (st === "cancelled") {
        cancelled += 1;
      } else {
        active += 1;
      }
    });

    return {
      all: safeOrders.length,
      active,
      delivered,
      cancelled,
    };
  }, [safeOrders]);

  const filteredOrders = useMemo(() => {
    return safeOrders.filter((order) => {
      const status = getOrderStatusInfo(order);

      if (activeTab === "active" && (status === "delivered" || status === "cancelled")) {
        return false;
      }
      if (activeTab === "delivered" && status !== "delivered") {
        return false;
      }
      if (activeTab === "cancelled" && status !== "cancelled") {
        return false;
      }

      if (!searchTerm) return true;
      const query = searchTerm.toLowerCase();
      if (order._id?.toLowerCase().includes(query)) return true;
      return order.shopOrders?.some((shopOrder) => {
        const matchShop = shopOrder.shop?.name?.toLowerCase().includes(query);
        const matchItem = shopOrder.items?.some((item) =>
          item.name?.toLowerCase().includes(query),
        );
        return matchShop || matchItem;
      });
    });
  }, [safeOrders, activeTab, searchTerm]);

  const getStatusBadge = (status) => {
    const baseStyle =
      "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-bold uppercase tracking-wider backdrop-blur-md transition-all whitespace-nowrap";
    switch (status?.toLowerCase()) {
      case "delivered":
        return (
          <span
            className={`${baseStyle} bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
            Delivered
          </span>
        );
      case "out for delivery":
        return (
          <span
            className={`${baseStyle} bg-orange-500/10 text-orange-700 dark:text-orange-400 border border-orange-500/20`}
          >
            <FaMotorcycle size={12} className="text-orange-500 animate-bounce" />
            Out for Delivery
          </span>
        );
      case "cancelled":
        return (
          <span
            className={`${baseStyle} bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/20`}
          >
            <FiX size={12} className="text-rose-500" /> Cancelled
          </span>
        );
      case "partial":
      case "partially delivered":
        return (
          <span
            className={`${baseStyle} bg-purple-500/10 text-purple-700 dark:text-purple-400 border border-purple-500/20`}
          >
            <FiPackage size={12} className="text-purple-500" /> Partial Delivery
          </span>
        );
      case "ready":
      case "picked":
        return (
          <span
            className={`${baseStyle} bg-violet-500/10 text-violet-700 dark:text-violet-400 border border-violet-500/20`}
          >
            <FiPackage size={12} className="text-violet-500" /> Food Ready / Picked
          </span>
        );
      case "preparing":
      case "processing":
        return (
          <span
            className={`${baseStyle} bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-500/20`}
          >
            <FiClock size={12} className="text-blue-500" /> Preparing Food
          </span>
        );
      case "accepted":
      case "confirmed":
        return (
          <span
            className={`${baseStyle} bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border border-indigo-500/20`}
          >
            <FiClock size={12} className="text-indigo-500" /> Order Confirmed
          </span>
        );
      case "pending":
      case "placed":
      default:
        return (
          <span
            className={`${baseStyle} bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20`}
          >
            <FiClock size={12} className="text-amber-500" />{" "}
            {status || "Order Placed"}
          </span>
        );
    }
  };

  const [cancellingOrderId, setCancellingOrderId] = useState(null);
  const handleCancelOrder = async (orderId) => {
    if (cancellingOrderId === orderId) return;
    try {
      setCancellingOrderId(orderId);
      const { data } = await axios.put(
        `${serverUrl}/api/order/cancel/${orderId}`,
        {},
        {
          withCredentials: true,
        },
      );

      if (data.success) {
        dispatch(
          setMyOrders(
            (myOrders || []).map((order) => {
              if (order._id !== orderId) return order;
              const backendShopOrders = data.order?.shopOrders;
              const hasPopulatedShop =
                backendShopOrders &&
                backendShopOrders.length > 0 &&
                typeof backendShopOrders[0]?.shop === "object";

              return {
                ...order,
                ...(data.order || {}),
                orderStatus: "cancelled",
                shopOrders: hasPopulatedShop
                  ? backendShopOrders
                  : order.shopOrders?.map((so) => ({
                      ...so,
                      status: "cancelled",
                    })),
              };
            }),
          ),
        );
        glassToast(data.message || "Order cancelled successfully.", "success");
        return;
      }
      glassToast(data.message || "Unable to cancel order.", "error");
    } catch (error) {
      console.error("Cancel order error:", error.response?.data || error);
      const message = error.response?.data?.message;
      if (message === "Order already cancelled") {
        dispatch(
          setMyOrders(
            (myOrders || []).map((order) =>
              order._id === orderId
                ? {
                    ...order,
                    orderStatus: "cancelled",
                    shopOrders: order.shopOrders?.map((shopOrder) => ({
                      ...shopOrder,
                      status: "cancelled",
                    })),
                  }
                : order,
            ),
          ),
        );
        return;
      }

      glassToast(message || "Failed to cancel order.", "error");
    } finally {
      setCancellingOrderId(null);
    }
  };

  const handleReorderItem = (item, shop) => {
    if (!item) return;
    const itemId =
      (item.item && typeof item.item === "object"
        ? item.item._id
        : item.item) || item._id;

    const liveItem = itemsInMyCity?.find(
      (it) => it._id?.toString() === itemId?.toString()
    );
    if (liveItem) {
      const hasLimit =
        liveItem.dailyQuantity !== null && liveItem.dailyQuantity !== undefined;
      const remaining = hasLimit
        ? Math.max(0, Number(liveItem.remainingQuantity ?? liveItem.dailyQuantity))
        : null;
      if (liveItem.isAvailable === false || (hasLimit && remaining <= 0)) {
        glassToast(`⚠️ "${item.name}" is currently sold out.`, "error");
        return;
      }
    }

    const normalizedItem = {
      ...(liveItem || {}),
      ...item,
      _id: itemId,
      quantity: 1,
    };
    dispatch(addToCart({ item: normalizedItem, shop }));
    glassToast(`Added ${item.name || "item"} to cart!`, "success");
    window.dispatchEvent(new Event("open-cart-sheet"));
  };

  const handleReorderAll = (order) => {
    if (!order?.shopOrders?.length) return;
    let addedCount = 0;
    let skippedCount = 0;
    order.shopOrders.forEach((shopOrder) => {
      shopOrder.items?.forEach((item) => {
        const itemId =
          (item.item && typeof item.item === "object"
            ? item.item._id
            : item.item) || item._id;

        const liveItem = itemsInMyCity?.find(
          (it) => it._id?.toString() === itemId?.toString()
        );
        let qtyToAdd = item.quantity || 1;
        if (liveItem) {
          const hasLimit =
            liveItem.dailyQuantity !== null && liveItem.dailyQuantity !== undefined;
          const remaining = hasLimit
            ? Math.max(0, Number(liveItem.remainingQuantity ?? liveItem.dailyQuantity))
            : null;
          if (liveItem.isAvailable === false || (hasLimit && remaining <= 0)) {
            skippedCount += 1;
            return;
          }
          if (hasLimit) {
            qtyToAdd = Math.min(qtyToAdd, remaining);
          }
        }

        const normalizedItem = {
          ...(liveItem || {}),
          ...item,
          _id: itemId,
          quantity: qtyToAdd,
        };

        dispatch(
          addToCart({
            item: normalizedItem,
            shop: shopOrder.shop,
          }),
        );
        addedCount += 1;
      });
    });

    if (addedCount > 0) {
      glassToast(
        skippedCount > 0
          ? `Added ${addedCount} available item(s). ${skippedCount} sold-out item(s) skipped.`
          : "All items added to cart!",
        "success"
      );
      setTimeout(() => {
        window.dispatchEvent(new Event("open-cart-sheet"));
      }, 100);
    } else if (skippedCount > 0) {
      glassToast("All items from this order are currently sold out.", "error");
    }
  };

  const handleShareRestaurant = async (shop) => {
    if (!shop) return;
    const shopId = shop && typeof shop === "object" ? shop._id : shop;
    const shopName =
      shop && typeof shop === "object" ? shop.name : "Restaurant";
    if (!shopId) return;
    const shareUrl = `${window.location.origin}/menu/${shopId}`;

    try {
      if (navigator.share) {
        await navigator.share({
          title: shopName,
          text: `Check out ${shopName}! 🍕`,
          url: shareUrl,
        });
      } else {
        await navigator.clipboard.writeText(shareUrl);
        glassToast("Restaurant link copied!", "success");
      }
    } catch (error) {
      console.error("Share error:", error);
    }
    setActiveDropdown(null);
  };

  const handleViewOrderDetails = (orderId) => {
    if (!orderId) return;
    navigate(`/order-details/${orderId}`);
    setActiveDropdown(null);
  };

  const handleDeleteOrder = async (orderId) => {
    const confirmDelete = window.confirm(
      "Are you sure you want to delete this order? This action cannot be undone.",
    );

    if (!confirmDelete) {
      setActiveDropdown(null);
      return;
    }

    try {
      const { data } = await axios.delete(`${serverUrl}/api/order/${orderId}`, {
        withCredentials: true,
      });
      if (data.success) {
        dispatch(
          setMyOrders(
            (myOrders || []).filter((order) => order._id !== orderId),
          ),
        );
        glassToast("Order deleted successfully!", "success");
      } else {
        glassToast(data.message || "Failed to delete order", "error");
      }
    } catch (error) {
      console.error("Error deleting order:", error);
      glassToast(
        error.response?.data?.message || "An error occurred while deleting.",
        "error",
      );
    }
    setActiveDropdown(null);
  };

  if (!orders || orders.length === 0) {
    return (
      <div className="w-full flex flex-col items-center justify-center py-12 sm:py-20 px-4 text-center bg-white dark:bg-zinc-900 rounded-2xl sm:rounded-3xl border border-gray-100 dark:border-zinc-800 shadow-xs sm:shadow-sm">
        <div className="relative mb-5 sm:mb-6">
          <div className="absolute inset-0 bg-[#ff4d2d]/20 rounded-full blur-2xl opacity-60 animate-pulse"></div>
          <div className="relative w-20 h-20 sm:w-28 sm:h-28 bg-gradient-to-br from-orange-50 to-amber-50 dark:from-zinc-800 dark:to-zinc-800 rounded-full flex items-center justify-center border border-orange-100 dark:border-zinc-700 shadow-inner">
            <FiShoppingBag
              size={34}
              className="text-[#ff4d2d] sm:text-[42px]"
            />
          </div>
        </div>
        <h3 className="text-xl sm:text-3xl font-extrabold text-gray-900 dark:text-white mb-2 tracking-tight">
          No orders yet
        </h3>
        <p className="text-gray-500 dark:text-zinc-400 max-w-sm mb-6 sm:mb-8 text-xs sm:text-base leading-relaxed">
          Looks like you haven&apos;t ordered yet. Explore top restaurants nearby and satisfy your cravings!
        </p>
        <button
          onClick={() => navigate("/")}
          className="bg-[#ff4d2d] hover:bg-[#ef4023] text-white px-6 sm:px-8 py-3 sm:py-3.5 rounded-xl sm:rounded-2xl font-bold text-xs sm:text-sm transition-all duration-300 w-full sm:w-auto active:scale-95 shadow-lg shadow-orange-300/40 dark:shadow-none flex items-center justify-center gap-2 cursor-pointer"
        >
          <span>Explore Restaurants</span>
          <FiArrowRight size={16} />
        </button>
      </div>
    );
  }

  return (
    <div className="w-full pt-2 sm:pt-4 pb-8 space-y-4 sm:space-y-6">

      <div className="space-y-2.5 sm:space-y-3.5">
        <div className="relative w-full">
          <div className="relative flex items-center">
            <FiSearch
              className="absolute left-3.5 sm:left-4 text-gray-400 dark:text-zinc-500"
              size={17}
            />
            <input
              type="text"
              placeholder="Search dishes, restaurants, or order ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-white dark:bg-zinc-900 border border-gray-200/90 dark:border-zinc-800 pl-10 sm:pl-11 pr-20 sm:pr-24 py-2.5 sm:py-3.5 rounded-xl sm:rounded-2xl text-xs sm:text-sm font-medium text-gray-900 dark:text-zinc-100 placeholder-gray-400 dark:placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#ff4d2d]/30 focus:border-[#ff4d2d] transition shadow-xs"
            />
            <div className="absolute right-2.5 sm:right-3 flex items-center gap-1 sm:gap-1.5">
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm("")}
                  className="p-1 sm:p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-zinc-200 rounded-xl hover:bg-gray-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                  title="Clear search"
                >
                  <FiX size={15} />
                </button>
              )}
              <div className="w-px h-4 sm:h-5 bg-gray-200 dark:bg-zinc-700 mx-0.5"></div>
              <button
                onClick={toggleListening}
                className={`p-1.5 sm:p-2 rounded-xl transition cursor-pointer ${
                  isListening
                    ? "text-[#ff4d2d] bg-orange-50 dark:bg-orange-500/10 ring-1 ring-[#ff4d2d]/40"
                    : "text-gray-400 hover:text-gray-700 dark:hover:text-zinc-200 hover:bg-gray-100 dark:hover:bg-zinc-800"
                }`}
                title="Voice search"
              >
                <FiMic
                  size={15}
                  className={isListening ? "animate-pulse scale-110 text-[#ff4d2d]" : ""}
                />
              </button>
            </div>
          </div>

          {isListening && (
            <div className="mt-2 flex items-center gap-2 text-xs font-bold text-[#ff4d2d] animate-pulse px-2">
              <span className="w-2 h-2 rounded-full bg-[#ff4d2d]"></span>
              <span>Listening... Speak food dish or restaurant name</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar py-0.5 -mx-1 px-1 sm:mx-0 sm:px-0">
          <button
            onClick={() => setActiveTab("all")}
            className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 sm:gap-2 shrink-0 ${
              activeTab === "all"
                ? "bg-[#ff4d2d] text-white shadow-md shadow-orange-500/20"
                : "bg-white dark:bg-zinc-900 text-gray-600 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800 border border-gray-200/80 dark:border-zinc-800"
            }`}
          >
            <span>All</span>
            <span
              className={`text-[10px] sm:text-[11px] px-1.5 sm:px-2 py-0.5 rounded-full font-black ${
                activeTab === "all"
                  ? "bg-white/20 text-white"
                  : "bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-zinc-300"
              }`}
            >
              {counts.all}
            </span>
          </button>

          <button
            onClick={() => setActiveTab("active")}
            className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 sm:gap-2 shrink-0 ${
              activeTab === "active"
                ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/20"
                : "bg-white dark:bg-zinc-900 text-gray-600 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800 border border-gray-200/80 dark:border-zinc-800"
            }`}
          >
            {counts.active > 0 && (
              <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-emerald-400 animate-ping"></span>
            )}
            <span>Active</span>
            {counts.active > 0 && (
              <span
                className={`text-[10px] sm:text-[11px] px-1.5 sm:px-2 py-0.5 rounded-full font-black ${
                  activeTab === "active"
                    ? "bg-white/20 text-white"
                    : "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400"
                }`}
              >
                {counts.active}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab("delivered")}
            className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 sm:gap-2 shrink-0 ${
              activeTab === "delivered"
                ? "bg-gray-900 dark:bg-white text-white dark:text-gray-900 shadow-md"
                : "bg-white dark:bg-zinc-900 text-gray-600 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800 border border-gray-200/80 dark:border-zinc-800"
            }`}
          >
            <span>Delivered</span>
            <span
              className={`text-[10px] sm:text-[11px] px-1.5 sm:px-2 py-0.5 rounded-full font-black ${
                activeTab === "delivered"
                  ? "bg-white/20 dark:bg-gray-900/20 text-white dark:text-gray-900"
                  : "bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-zinc-300"
              }`}
            >
              {counts.delivered}
            </span>
          </button>

          <button
            onClick={() => setActiveTab("cancelled")}
            className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 sm:gap-2 shrink-0 ${
              activeTab === "cancelled"
                ? "bg-rose-600 text-white shadow-md shadow-rose-600/20"
                : "bg-white dark:bg-zinc-900 text-gray-600 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800 border border-gray-200/80 dark:border-zinc-800"
            }`}
          >
            <span>Cancelled</span>
            <span
              className={`text-[10px] sm:text-[11px] px-1.5 sm:px-2 py-0.5 rounded-full font-black ${
                activeTab === "cancelled"
                  ? "bg-white/20 text-white"
                  : "bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-zinc-300"
              }`}
            >
              {counts.cancelled}
            </span>
          </button>
        </div>

        {(searchTerm || activeTab !== "all") && (
          <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs text-gray-500 dark:text-zinc-400 px-1 pt-0.5">
            <span className="truncate">
              Showing{" "}
              <strong className="text-gray-900 dark:text-white">
                {filteredOrders.length}
              </strong>{" "}
              {activeTab !== "all" ? `${activeTab} ` : ""}
              {filteredOrders.length === 1 ? "order" : "orders"}
              {searchTerm && (
                <span className="font-semibold text-gray-700 dark:text-zinc-300">
                  {" "}for &quot;{searchTerm}&quot;
                </span>
              )}
            </span>
            <button
              onClick={() => {
                setSearchTerm("");
                setActiveTab("all");
              }}
              className="text-[#ff4d2d] font-bold hover:underline cursor-pointer shrink-0 ml-2"
            >
              Reset
            </button>
          </div>
        )}
      </div>

      {filteredOrders.length === 0 && (
        <div className="py-12 sm:py-16 px-4 text-center flex flex-col items-center bg-white dark:bg-zinc-900 rounded-2xl sm:rounded-3xl border border-gray-100 dark:border-zinc-800 shadow-xs sm:shadow-sm">
          <div className="w-14 h-14 sm:w-16 sm:h-16 mb-3 sm:mb-4 bg-gray-100 dark:bg-zinc-800 rounded-2xl flex items-center justify-center text-gray-400 dark:text-zinc-500">
            <FiSearch size={22} className="sm:text-[26px]" />
          </div>
          <h4 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white mb-1">
            No matching orders
          </h4>
          <p className="text-gray-500 dark:text-zinc-400 text-xs sm:text-sm max-w-xs">
            {searchTerm
              ? `We couldn't find any orders matching "${searchTerm}".`
              : `You have no ${activeTab} orders right now.`}
          </p>
          {(searchTerm || activeTab !== "all") && (
            <button
              onClick={() => {
                setSearchTerm("");
                setActiveTab("all");
              }}
              className="mt-3 sm:mt-4 text-[#ff4d2d] font-bold text-xs sm:text-sm hover:underline cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      )}

      <div className="space-y-4 sm:space-y-6">
        {filteredOrders.map((order) => {
          const overallStatus = getOrderStatusInfo(order);
          const isCancelled = overallStatus === "cancelled";
          const isDelivered = overallStatus === "delivered";
          const isActive = !isCancelled && !isDelivered;
          const currentStage = getOrderStage(overallStatus);
          const primaryShop = order?.shopOrders?.[0]?.shop;

          return (
            <div
              key={order._id}
              className="bg-white dark:bg-zinc-900 rounded-2xl sm:rounded-3xl border border-gray-200/80 dark:border-zinc-800 shadow-xs sm:shadow-[0_4px_20px_-4px_rgba(0,0,0,0.04)] dark:shadow-none hover:shadow-md dark:hover:border-zinc-700/80 transition-all duration-300 overflow-hidden flex flex-col"
            >

              <div className="p-3.5 sm:p-5 border-b border-gray-100 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-950/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                <div className="flex items-center justify-between w-full sm:w-auto gap-2">
                  <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                    <span className="text-[11px] sm:text-xs font-mono font-bold text-gray-700 dark:text-zinc-300 bg-white dark:bg-zinc-800 px-2 sm:px-2.5 py-1 rounded-lg border border-gray-200/70 dark:border-zinc-700/70 shrink-0">
                      #{order._id?.slice(-8).toUpperCase()}
                    </span>

                    <div className="flex items-center gap-1 text-[11px] sm:text-xs font-bold text-gray-600 dark:text-zinc-300 bg-white dark:bg-zinc-800 px-2 sm:px-2.5 py-1 rounded-lg border border-gray-200/70 dark:border-zinc-700/70 shrink-0">
                      <FiClock size={12} className="text-gray-400 dark:text-zinc-400" />
                      <span>{formatDate(order.createdAt)}</span>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-lg text-[10px] sm:text-xs font-bold uppercase tracking-wider border shrink-0 ${
                        order.paymentStatus?.toLowerCase() === "paid" ||
                        order.paymentStatus?.toLowerCase() === "success"
                          ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/20"
                          : "bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-500/20"
                      }`}
                    >
                      {order.paymentMethod || "COD"} • {order.paymentStatus || "Pending"}
                    </span>

                    {order.isScheduled && (
                      <span className="inline-flex items-center gap-1 text-[10px] sm:text-xs font-bold text-indigo-700 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/10 px-2 sm:px-2.5 py-1 rounded-lg border border-indigo-200 dark:border-indigo-500/20 shrink-0">
                        <FiClock size={12} className="text-indigo-500 animate-pulse" />
                        <span>{order.scheduledDate || "Scheduled"} ({order.scheduledTimeSlot || ""})</span>
                      </span>
                    )}

                    {(order.cookingInstruction || order.shopOrders?.[0]?.cookingInstruction) && (
                      <span
                        className="inline-flex items-center gap-1 text-[10px] sm:text-xs font-bold text-amber-800 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10 px-2 sm:px-2.5 py-1 rounded-lg border border-amber-200 dark:border-amber-500/20 max-w-[180px] sm:max-w-xs truncate shrink-0"
                        title={order.cookingInstruction || order.shopOrders?.[0]?.cookingInstruction}
                      >
                        <span>👨‍🍳</span>
                        <span className="truncate">
                          {order.cookingInstruction || order.shopOrders?.[0]?.cookingInstruction}
                        </span>
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 sm:hidden shrink-0">
                    <div className="relative order-dropdown-container">
                      <button
                        onClick={() =>
                          setActiveDropdown(
                            activeDropdown === order._id ? null : order._id,
                          )
                        }
                        className="w-7 h-7 rounded-full hover:bg-gray-200/60 dark:hover:bg-zinc-800 flex items-center justify-center text-gray-400 hover:text-gray-700 dark:hover:text-zinc-200 transition cursor-pointer"
                        aria-label="Order actions"
                      >
                        <FiMoreVertical size={15} />
                      </button>

                      {activeDropdown === order._id && (
                        <div className="absolute right-0 top-full mt-1.5 w-48 bg-white dark:bg-zinc-800 border border-gray-100 dark:border-zinc-700 rounded-2xl shadow-xl py-1.5 z-50 animate-in fade-in slide-in-from-top-2 duration-200">
                          <button
                            onClick={() => handleShareRestaurant(primaryShop)}
                            className="w-full flex items-center gap-3 px-4 py-2.5 text-xs font-bold text-gray-700 dark:text-zinc-200 hover:bg-gray-50 dark:hover:bg-zinc-700/70 hover:text-gray-900 dark:hover:text-white transition cursor-pointer"
                          >
                            <FiShare2 size={15} className="text-gray-400 dark:text-zinc-400" />
                            Share Restaurant
                          </button>
                          <button
                            onClick={() => handleViewOrderDetails(order._id)}
                            className="w-full flex items-center gap-3 px-4 py-2.5 text-xs font-bold text-gray-700 dark:text-zinc-200 hover:bg-gray-50 dark:hover:bg-zinc-700/70 hover:text-gray-900 dark:hover:text-white transition cursor-pointer"
                          >
                            <FiFileText size={15} className="text-gray-400 dark:text-zinc-400" />
                            Order Receipt
                          </button>
                          <div className="h-px bg-gray-100 dark:bg-zinc-700 my-1 mx-2"></div>
                          {(isDelivered || isCancelled) && (
                            <button
                              onClick={() => handleDeleteOrder(order._id)}
                              className="w-full flex items-center gap-3 px-4 py-2.5 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition cursor-pointer"
                            >
                              <FiTrash2 size={15} /> Delete Order
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="hidden sm:flex items-center gap-2.5 shrink-0">
                  {getStatusBadge(overallStatus)}

                  <div className="relative order-dropdown-container">
                    <button
                      onClick={() =>
                        setActiveDropdown(
                          activeDropdown === order._id ? null : order._id,
                        )
                      }
                      className="w-8 h-8 rounded-full hover:bg-gray-200/60 dark:hover:bg-zinc-800 flex items-center justify-center text-gray-400 hover:text-gray-700 dark:hover:text-zinc-200 transition cursor-pointer"
                      aria-label="Order actions"
                    >
                      <FiMoreVertical size={16} />
                    </button>

                    {activeDropdown === order._id && (
                      <div className="absolute right-0 top-full mt-2 w-48 bg-white dark:bg-zinc-800 border border-gray-100 dark:border-zinc-700 rounded-2xl shadow-xl py-1.5 z-50 animate-in fade-in slide-in-from-top-2 duration-200">
                        <button
                          onClick={() => handleShareRestaurant(primaryShop)}
                          className="w-full flex items-center gap-3 px-4 py-2.5 text-xs font-bold text-gray-700 dark:text-zinc-200 hover:bg-gray-50 dark:hover:bg-zinc-700/70 hover:text-gray-900 dark:hover:text-white transition cursor-pointer"
                        >
                          <FiShare2 size={15} className="text-gray-400 dark:text-zinc-400" />
                          Share Restaurant
                        </button>
                        <button
                          onClick={() => handleViewOrderDetails(order._id)}
                          className="w-full flex items-center gap-3 px-4 py-2.5 text-xs font-bold text-gray-700 dark:text-zinc-200 hover:bg-gray-50 dark:hover:bg-zinc-700/70 hover:text-gray-900 dark:hover:text-white transition cursor-pointer"
                        >
                          <FiFileText size={15} className="text-gray-400 dark:text-zinc-400" />
                          Order Receipt
                        </button>
                        <div className="h-px bg-gray-100 dark:bg-zinc-700 my-1 mx-2"></div>
                        {(isDelivered || isCancelled) && (
                          <button
                            onClick={() => handleDeleteOrder(order._id)}
                            className="w-full flex items-center gap-3 px-4 py-2.5 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition cursor-pointer"
                          >
                            <FiTrash2 size={15} /> Delete Order
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="sm:hidden flex items-center justify-between pt-0.5">
                  <div className="flex items-center gap-2">
                    {getStatusBadge(overallStatus)}
                  </div>
                </div>
              </div>

              {isActive && (
                <div className="px-3.5 sm:px-6 py-3 sm:py-4 bg-gradient-to-r from-orange-50/60 via-amber-50/20 to-white dark:from-orange-950/20 dark:via-zinc-900 dark:to-zinc-900 border-b border-gray-100 dark:border-zinc-800">
                  <div className="flex items-center justify-between mb-2.5 sm:mb-3">
                    <span className="text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-orange-600 dark:text-orange-400 flex items-center gap-1.5">
                      <FaMotorcycle size={13} className="animate-bounce" />
                      Live Order Tracking
                    </span>
                    <span className="text-[11px] sm:text-xs font-bold text-gray-700 dark:text-zinc-300 capitalize">
                      {overallStatus}
                    </span>
                  </div>

                  <div className="relative flex items-center justify-between px-2 sm:px-4">
                    <div className="absolute top-1/2 left-4 right-4 sm:left-6 sm:right-6 h-1 bg-gray-200 dark:bg-zinc-800 -translate-y-1/2 z-0"></div>
                    <div
                      className="absolute top-1/2 left-4 sm:left-6 h-1 bg-[#ff4d2d] -translate-y-1/2 z-0 transition-all duration-500"
                      style={{
                        width:
                          currentStage === 1
                            ? "10%"
                            : currentStage === 2
                            ? "38%"
                            : currentStage === 3
                            ? "70%"
                            : "calc(100% - 32px)",
                      }}
                    ></div>

                    <div className="relative z-10 flex flex-col items-center">
                      <div
                        className={`w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center text-[10px] sm:text-xs font-bold transition-all ${
                          currentStage >= 1
                            ? "bg-[#ff4d2d] text-white shadow-xs ring-2 ring-white dark:ring-zinc-900"
                            : "bg-gray-200 dark:bg-zinc-800 text-gray-500 dark:text-zinc-400 border border-transparent dark:border-zinc-700"
                        }`}
                      >
                        <FiCheck size={11} />
                      </div>
                      <span className="text-[9px] sm:text-[10px] font-bold text-gray-600 dark:text-zinc-400 mt-1 whitespace-nowrap">
                        Placed
                      </span>
                    </div>

                    <div className="relative z-10 flex flex-col items-center">
                      <div
                        className={`w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center text-[10px] sm:text-xs font-bold transition-all ${
                          currentStage >= 2
                            ? "bg-[#ff4d2d] text-white shadow-xs ring-2 ring-white dark:ring-zinc-900"
                            : "bg-gray-200 dark:bg-zinc-800 text-gray-500 dark:text-zinc-400 border border-transparent dark:border-zinc-700"
                        }`}
                      >
                        {currentStage >= 2 ? <FiCheck size={11} /> : "2"}
                      </div>
                      <span className="text-[9px] sm:text-[10px] font-bold text-gray-600 dark:text-zinc-400 mt-1 whitespace-nowrap">
                        Preparing
                      </span>
                    </div>

                    <div className="relative z-10 flex flex-col items-center">
                      <div
                        className={`w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center text-[10px] sm:text-xs font-bold transition-all ${
                          currentStage >= 3
                            ? "bg-[#ff4d2d] text-white shadow-xs ring-3 sm:ring-4 ring-orange-200 dark:ring-orange-500/30"
                            : "bg-gray-200 dark:bg-zinc-800 text-gray-500 dark:text-zinc-400 border border-transparent dark:border-zinc-700"
                        }`}
                      >
                        {currentStage >= 3 ? <FaMotorcycle size={11} /> : "3"}
                      </div>
                      <span className="text-[9px] sm:text-[10px] font-bold text-gray-600 dark:text-zinc-400 mt-1 whitespace-nowrap">
                        On Way
                      </span>
                    </div>

                    <div className="relative z-10 flex flex-col items-center">
                      <div
                        className={`w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center text-[10px] sm:text-xs font-bold transition-all ${
                          currentStage >= 4
                            ? "bg-emerald-500 text-white shadow-xs ring-2 ring-white dark:ring-zinc-900"
                            : "bg-gray-200 dark:bg-zinc-800 text-gray-500 dark:text-zinc-400 border border-transparent dark:border-zinc-700"
                        }`}
                      >
                        {currentStage >= 4 ? <FiCheck size={11} /> : "4"}
                      </div>
                      <span className="text-[9px] sm:text-[10px] font-bold text-gray-600 dark:text-zinc-400 mt-1 whitespace-nowrap">
                        Delivered
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <div className="divide-y divide-gray-100 dark:divide-zinc-800">
                {order?.shopOrders?.map((shopOrder, idx) => {
                  const shopStatus = shopOrder.status?.toLowerCase();
                  const effectiveShopStatus = isCancelled
                    ? "cancelled"
                    : shopStatus;
                  const shopId =
                    shopOrder.shop && typeof shopOrder.shop === "object"
                      ? shopOrder.shop._id
                      : shopOrder.shop;

                  return (
                    <div key={idx} className="p-3.5 sm:p-6 w-full">
                      <div className="flex items-center justify-between gap-3 sm:gap-4 mb-3 sm:mb-5">
                        <div
                          className="flex items-center gap-2.5 sm:gap-4 cursor-pointer group min-w-0"
                          onClick={() => {
                            if (shopId) {
                              navigate(`/menu/${shopId}`);
                            }
                          }}
                        >
                          {shopOrder.shop?.image ? (
                            <img
                              src={shopOrder.shop.image}
                              alt={shopOrder.shop.name || "Restaurant"}
                              className="w-11 h-11 sm:w-16 sm:h-16 rounded-xl sm:rounded-2xl object-cover border border-gray-200 dark:border-zinc-800 shadow-xs group-hover:scale-105 transition duration-300 shrink-0"
                            />
                          ) : (
                            <div className="w-11 h-11 sm:w-16 sm:h-16 rounded-xl sm:rounded-2xl bg-orange-50 dark:bg-orange-500/10 flex items-center justify-center text-[#ff4d2d] border border-orange-200/60 dark:border-orange-500/20 shrink-0">
                              <FaStore size={18} className="sm:text-2xl" />
                            </div>
                          )}

                          <div className="min-w-0">
                            <h4 className="font-extrabold text-gray-900 dark:text-white text-sm sm:text-lg flex items-center gap-1 group-hover:text-[#ff4d2d] transition truncate">
                              <span className="truncate">
                                {shopOrder.shop?.name || "Restaurant"}
                              </span>
                              <IoIosArrowForward
                                size={14}
                                className="text-gray-400 group-hover:text-[#ff4d2d] group-hover:translate-x-0.5 transition shrink-0"
                              />
                            </h4>
                            <p className="text-[11px] sm:text-xs text-gray-500 dark:text-zinc-400 truncate mt-0.5 font-medium">
                              {shopOrder.shop?.address || "Address unavailable"}
                            </p>
                          </div>
                        </div>

                        <div className="hidden sm:block shrink-0">
                          {getStatusBadge(effectiveShopStatus)}
                        </div>
                      </div>

                      <div className="space-y-1.5 sm:space-y-3">
                        {shopOrder.items?.map((item, itemIdx) => (
                          <div
                            key={itemIdx}
                            onClick={() => handleViewOrderDetails(order._id)}
                            className="flex items-center justify-between gap-2.5 sm:gap-3 p-2 sm:p-3 rounded-xl sm:rounded-2xl hover:bg-gray-50 dark:hover:bg-zinc-800/50 transition border border-transparent hover:border-gray-100 dark:hover:border-zinc-800 cursor-pointer group/item"
                          >
                            <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
                              <div className="w-10 h-10 sm:w-14 sm:h-14 rounded-lg sm:rounded-xl overflow-hidden bg-gray-100 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700/60 shrink-0">
                                {item.image ? (
                                  <img
                                    src={item.image}
                                    alt={item.name}
                                    className="w-full h-full object-cover group-hover/item:scale-105 transition duration-200"
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center text-gray-400 dark:text-zinc-500">
                                    <FiPackage size={16} />
                                  </div>
                                )}
                              </div>

                              <div className="min-w-0">
                                <h5 className="font-bold text-gray-900 dark:text-zinc-100 text-xs sm:text-base leading-snug truncate group-hover/item:text-[#ff4d2d] transition">
                                  {item.name}
                                </h5>
                                <div className="flex items-center gap-1.5 sm:gap-2 mt-0.5 sm:mt-1">
                                  <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-gray-100 dark:bg-zinc-800 text-[10px] sm:text-[11px] font-bold text-gray-600 dark:text-zinc-300 border border-transparent dark:border-zinc-700/50">
                                    Qty: {item.quantity}
                                  </span>
                                  <span className="text-xs sm:text-sm font-extrabold text-gray-900 dark:text-white">
                                    ₹{formatCurrency(item.price)}
                                  </span>
                                </div>
                              </div>
                            </div>

                            {(isDelivered || isCancelled) && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleReorderItem(item, shopOrder.shop);
                                }}
                                className="text-[11px] sm:text-xs font-bold text-[#ff4d2d] hover:bg-orange-50 dark:hover:bg-orange-500/10 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg sm:rounded-xl border border-orange-200 dark:border-orange-500/30 transition cursor-pointer flex items-center gap-1 sm:gap-1.5 shrink-0 active:scale-95"
                              >
                                <FiRefreshCcw size={11} />
                                <span>Reorder</span>
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {order.paymentStatus?.toLowerCase() === "failed" && (
                <div className="px-3.5 sm:px-6 pb-3.5 sm:pb-5">
                  <div className="bg-rose-50/90 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 rounded-2xl p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 text-xs">
                    <div className="flex items-start gap-2.5">
                      <FiAlertCircle className="text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" size={17} />
                      <div>
                        <h4 className="font-extrabold text-rose-900 dark:text-rose-200 text-xs sm:text-sm">
                          Online Payment Failed
                        </h4>
                        <p className="text-rose-700 dark:text-rose-300 mt-0.5 leading-relaxed text-[11px] sm:text-xs">
                          If any money was debited from your bank account or UPI, it will be automatically refunded to your source account within <strong className="font-bold text-rose-950 dark:text-rose-100">4–7 business days</strong>. You can switch to Cash on Delivery (COD) to receive your order.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {isCancelled &&
                (order.paymentMethod?.toLowerCase() !== "cod" ||
                  order.paymentStatus?.toLowerCase() === "paid") && (
                  <div className="px-3.5 sm:px-6 pb-3.5 sm:pb-5">
                    <div className="bg-gradient-to-br from-indigo-50/80 via-white to-blue-50/40 dark:from-indigo-950/20 dark:via-zinc-900 dark:to-zinc-900 border border-indigo-100 dark:border-indigo-500/30 rounded-2xl p-3 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                      <div className="flex items-start gap-3">
                        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-indigo-100 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                          <FiRefreshCcw size={16} />
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap mb-0.5">
                            <h4 className="font-extrabold text-gray-900 dark:text-white text-xs sm:text-sm">
                              Refund {order.refundStatus || "Initiated"}
                            </h4>
                            <span className="px-2 py-0.5 rounded-md bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold">
                              ₹{formatCurrency(order.refundedAmount || order.refundAmount || order.totalAmount)}
                            </span>
                          </div>
                          <p className="text-[11px] sm:text-xs text-gray-500 dark:text-zinc-400 font-medium">
                            Refund ID:{" "}
                            <span className="font-mono text-gray-700 dark:text-zinc-300 break-all">
                              {order.refundId || "Pending generation..."}
                            </span>
                          </p>
                          <p className="text-[10px] sm:text-[11px] text-indigo-700 dark:text-indigo-300 mt-1 font-semibold leading-tight">
                            Money will be refunded to your original source account within 4–7 business days.
                          </p>
                        </div>
                      </div>

                      <div className="text-[10px] sm:text-xs font-bold text-indigo-700 dark:text-indigo-300 bg-white/80 dark:bg-zinc-800 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl border border-indigo-100 dark:border-indigo-500/30 self-start sm:self-center shrink-0">
                        {order.refundStatus === "processed" ||
                        order.refundStatus === "Completed"
                          ? "Processed to Account"
                          : "Refund in 4–7 business days"}
                      </div>
                    </div>
                  </div>
                )}

              <div className="p-3.5 sm:p-5 bg-gray-50/70 dark:bg-zinc-950/40 border-t border-gray-100 dark:border-zinc-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 sm:gap-4 w-full mt-auto">
                <div className="flex items-baseline justify-between sm:justify-start gap-2 sm:gap-3">
                  <span className="text-xs sm:text-sm font-semibold uppercase tracking-wider text-gray-400 dark:text-zinc-400">
                    Total Amount
                  </span>
                  <span className="text-lg sm:text-2xl font-black text-gray-900 dark:text-white tracking-tight">
                    ₹{formatCurrency(order.totalAmount)}
                  </span>
                </div>

                <div className="w-full sm:w-auto grid grid-cols-2 sm:flex sm:items-center gap-2 sm:gap-2.5">
                  <button
                    onClick={() => handleViewOrderDetails(order._id)}
                    className="col-span-1 sm:flex-none px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-zinc-300 font-bold text-xs sm:text-sm hover:bg-white dark:hover:bg-zinc-800 hover:text-gray-900 dark:hover:text-white transition active:scale-95 cursor-pointer text-center"
                  >
                    Details
                  </button>

                  {isActive && (
                    <>
                      {["pending", "accepted", "preparing", "ready"].includes(
                        overallStatus?.toLowerCase(),
                      ) && (
                        <button
                          disabled={cancellingOrderId === order._id}
                          onClick={() => handleCancelOrder(order._id)}
                          className={`col-span-1 sm:flex-none px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition ${
                            cancellingOrderId === order._id
                              ? "bg-gray-100 dark:bg-zinc-800 text-gray-400 dark:text-zinc-500 cursor-not-allowed"
                              : "bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-500/20 cursor-pointer active:scale-95"
                          }`}
                        >
                          <RxCross2 size={14} />
                          <span>
                            {cancellingOrderId === order._id
                              ? "Cancelling..."
                              : "Cancel"}
                          </span>
                        </button>
                      )}

                      <button
                        onClick={() => navigate(`/track-order/${order._id}`)}
                        className={`${
                          ["pending", "accepted", "preparing", "ready"].includes(
                            overallStatus?.toLowerCase(),
                          )
                            ? "col-span-2"
                            : "col-span-1"
                        } sm:col-auto sm:flex-none px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl bg-[#ff4d2d] hover:bg-[#ef4023] text-white font-extrabold text-xs sm:text-sm transition flex items-center justify-center gap-1.5 sm:gap-2 active:scale-95 shadow-md shadow-orange-500/20 dark:shadow-none cursor-pointer`}
                      >
                        <FaMotorcycle size={13} className="animate-pulse" />
                        <span>Track Live</span>
                      </button>
                    </>
                  )}

                  {isDelivered && (
                    <>
                      {order.rating ? (
                        <button
                          type="button"
                          onClick={() => handleOpenRating(order)}
                          className="col-span-1 sm:flex-none px-3 sm:px-3.5 py-2 sm:py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-300 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer shadow-xs"
                          title="Click to view or edit your rating"
                        >
                          <FaStar className="text-amber-500" size={12} />
                          <span>Rated {order.rating}★</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleOpenRating(order)}
                          className="col-span-1 sm:flex-none px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer shadow-md shadow-amber-500/20"
                        >
                          <FaStar size={12} />
                          <span>Rate Order</span>
                        </button>
                      )}

                      <button
                        onClick={() => handleReorderAll(order)}
                        className="col-span-2 sm:col-auto sm:flex-none px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs sm:text-sm transition flex items-center justify-center gap-1.5 sm:gap-2 active:scale-95 shadow-md shadow-emerald-500/20 dark:shadow-none cursor-pointer"
                      >
                        <FiRefreshCcw size={13} />
                        <span>Reorder All</span>
                      </button>
                    </>
                  )}

                  {isCancelled && (
                    <>
                      <button
                        onClick={() => handleReorderAll(order)}
                        className="col-span-1 sm:col-auto sm:flex-none px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs sm:text-sm transition flex items-center justify-center gap-1.5 sm:gap-2 active:scale-95 shadow-md shadow-emerald-500/20 dark:shadow-none cursor-pointer"
                      >
                        <FiRefreshCcw size={13} />
                        <span>Reorder</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {ratingOrder && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-lg bg-white dark:bg-zinc-900 border-t sm:border border-slate-200 dark:border-zinc-800 rounded-t-3xl sm:rounded-3xl shadow-2xl p-4 sm:p-7 space-y-4 sm:space-y-5 animate-in slide-in-from-bottom sm:zoom-in-95 duration-200 text-slate-800 dark:text-zinc-100 max-h-[92vh] sm:max-h-[90vh] overflow-y-auto no-scrollbar relative">
            <div className="w-12 h-1 bg-slate-200 dark:bg-zinc-700 rounded-full mx-auto sm:hidden mb-1"></div>

            <button
              onClick={handleCloseRating}
              className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 p-2 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
            >
              <FiX size={18} />
            </button>

            <div className="text-center space-y-1 pt-1">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-900/50 text-amber-500 flex items-center justify-center mx-auto text-xl sm:text-2xl shadow-xs">
                <FaStar />
              </div>
              <h3 className="text-lg sm:text-2xl font-black text-gray-900 dark:text-white tracking-tight">
                Rate Your Order
              </h3>
              <p className="text-xs text-gray-500 dark:text-zinc-400">
                Order #{ratingOrder._id?.slice(-6).toUpperCase()} •{" "}
                <span className="font-semibold text-gray-800 dark:text-zinc-200">
                  {ratingOrder.shopOrders?.[0]?.shop?.name || "Restaurant"}
                </span>
              </p>
            </div>

            <div className="bg-gray-50 dark:bg-zinc-800/50 rounded-2xl p-3.5 sm:p-5 border border-gray-100 dark:border-zinc-800 text-center space-y-2.5 sm:space-y-3">
              <div>
                <h4 className="font-bold text-xs sm:text-sm text-gray-900 dark:text-white">
                  How was the food & taste?
                </h4>
                <p className="text-[11px] sm:text-xs text-amber-600 dark:text-amber-400 font-semibold mt-1">
                  {foodRating === 5
                    ? "Loved it! Absolutely delicious! 🌟"
                    : foodRating === 4
                    ? "Very good taste & quality! 😊"
                    : foodRating === 3
                    ? "Average / Standard 🙂"
                    : foodRating === 2
                    ? "Could be much better 😐"
                    : "Poor experience 😞"}
                </p>
              </div>

              <div className="flex items-center justify-center gap-1 sm:gap-2">
                {[1, 2, 3, 4, 5].map((star) => {
                  const filled = (hoverFoodRating || foodRating) >= star;
                  return (
                    <button
                      key={star}
                      type="button"
                      onMouseEnter={() => setHoverFoodRating(star)}
                      onMouseLeave={() => setHoverFoodRating(0)}
                      onClick={() => setFoodRating(star)}
                      className="p-1 sm:p-1.5 transition-transform hover:scale-125 active:scale-95 cursor-pointer"
                    >
                      <FaStar
                        className={`text-2xl sm:text-3xl ${
                          filled
                            ? "text-amber-400 drop-shadow-xs"
                            : "text-gray-200 dark:text-zinc-700"
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-1 sm:gap-1.5 pt-1">
                {[
                  "Super tasty",
                  "Hot & fresh",
                  "Neat packaging",
                  "Generous portion",
                  "Value for money",
                  "Crispy & flavorful",
                ].map((tag) => {
                  const isSelected = selectedRatingTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() =>
                        setSelectedRatingTags((prev) =>
                          prev.includes(tag)
                            ? prev.filter((t) => t !== tag)
                            : [...prev, tag],
                        )
                      }
                      className={`text-[11px] sm:text-xs px-2.5 py-1 rounded-full font-semibold border transition-all cursor-pointer ${
                        isSelected
                          ? "bg-amber-500 text-white border-amber-500 shadow-xs"
                          : "bg-white dark:bg-zinc-800 text-gray-600 dark:text-zinc-300 border-gray-200 dark:border-zinc-700 hover:bg-gray-100"
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            {ratingOrder.shopOrders?.[0]?.assignDeliveryBoy && (
              <div className="bg-gray-50 dark:bg-zinc-800/50 rounded-2xl p-3 sm:p-4 border border-gray-100 dark:border-zinc-800 text-center space-y-2">
                <h4 className="font-bold text-xs sm:text-sm text-gray-900 dark:text-white flex items-center justify-center gap-1.5">
                  <FaMotorcycle className="text-[#ff4d2d]" />
                  <span>
                    Rate Rider (
                    {ratingOrder.shopOrders[0].assignDeliveryBoy.fullName ||
                      "Delivery Partner"}
                    )
                  </span>
                </h4>
                <div className="flex items-center justify-center gap-1.5 sm:gap-2">
                  {[1, 2, 3, 4, 5].map((star) => {
                    const filled = (hoverRiderRating || riderRating) >= star;
                    return (
                      <button
                        key={star}
                        type="button"
                        onMouseEnter={() => setHoverRiderRating(star)}
                        onMouseLeave={() => setHoverRiderRating(0)}
                        onClick={() => setRiderRating(star)}
                        className="p-1 transition-transform hover:scale-125 active:scale-95 cursor-pointer"
                      >
                        <FaStar
                          className={`text-xl sm:text-2xl ${
                            filled
                              ? "text-emerald-500"
                              : "text-gray-200 dark:text-zinc-700"
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-zinc-300 mb-1">
                Write a review (optional):
              </label>
              <textarea
                value={ratingComment}
                onChange={(e) => setRatingComment(e.target.value)}
                placeholder="Share more about your experience or favorite dishes..."
                rows={3}
                className="w-full bg-white dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 rounded-xl p-2.5 sm:p-3 text-xs sm:text-sm font-medium text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
              />
            </div>

            <div className="space-y-1.5 sm:space-y-2 pt-1">
              <button
                disabled={isSubmittingRating}
                onClick={handleSubmitRating}
                className="w-full py-3 sm:py-3.5 px-4 rounded-xl sm:rounded-2xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-amber-500/25 active:scale-[0.99] transition cursor-pointer"
              >
                <FaStar size={15} />
                <span>
                  {isSubmittingRating ? "Submitting..." : "Submit Rating"}
                </span>
              </button>
              <button
                type="button"
                onClick={handleCloseRating}
                className="w-full text-center text-xs text-gray-400 hover:text-gray-600 dark:hover:text-zinc-300 font-bold py-1 cursor-pointer transition"
              >
                Maybe Later
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserOrderPage;
