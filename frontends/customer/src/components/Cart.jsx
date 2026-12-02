import { useState, useEffect, useRef, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  FiMinus,
  FiPlus,
  FiArrowLeft,
  FiTrash2,
  FiChevronRight,
  FiMapPin,
  FiTag,
  FiEdit3,
  FiInfo,
  FiHeart,
  FiAward,
  FiPercent,
} from "react-icons/fi";
import { addToCart, clearAllCart, removeFromCart, setShopSchedule, clearShopSchedule } from "../redux/cartSlice";
import axios from "axios";
import { glassToast, serverUrl } from "../config";
import { addMyOrder, updateItemInMyCityStock } from "../redux/userSlice";
import { IoIosArrowUp, IoIosArrowDown } from "react-icons/io";
import { FaCrown } from "react-icons/fa6";
import { TbEdit } from "react-icons/tb";
import DeliveryModeCard from "./DeliveryModeCard";
import CouponModal from "./CouponModal";
import PaymentFailureModal from "./PaymentFailureModal";
import {
  calculateCouponDiscount,
  normalizeCoupons,
  getMostValuableCoupon,
  getNearUnlockCoupon,
} from "../utils/dummyCoupons";
import { isScheduleSlotAvailable, getShopTimingInfo, getDynamicLeadMinutes } from "../utils/scheduleHelper";
import { calculateShopsDeliveryMetrics } from "../utils/location";
import { evaluateShopGoldBenefits } from "../utils/goldMembership";
import { VegIcon, CartEmptyState, CartHeader } from "./cart/index.js";

const Cart = () => {
  const { id, shopId } = useParams();
  const effectiveShopId = shopId || id;
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const allCarts = useSelector((state) => state.cart.carts || {});
  const cart = useSelector(
    (state) => state.cart.carts[effectiveShopId] || (shopId ? state.cart.carts[shopId] : undefined)
  );
  const activeCartsCount = useMemo(() => {
    return Object.values(allCarts).filter(
      (c) => c && c.items && Object.keys(c.items).length > 0
    ).length;
  }, [allCarts]);
  const { userData, shopInMyCity, itemsInMyCity, platformSettings } = useSelector((state) => state.user);
  const shop = shopInMyCity?.find((item) => item._id === effectiveShopId) || cart?.shop;
  const targetShopId = effectiveShopId || shop?._id;
  const isPlatformCodEnabled = platformSettings?.isCodEnabled !== false;
  const isShopCodEnabled = shop?.isCodEnabled !== false;
  const isCodAllowed = isPlatformCodEnabled && isShopCodEnabled;
  const codDisabledReason = !isPlatformCodEnabled
    ? "Cash on delivery not available right now."
    : !isShopCodEnabled
      ? `${shop?.name || "This restaurant"} Cash on delivery not available right now.`
      : "";

  const getLiveItemStock = (cartItem) => {
    const liveItem =
      itemsInMyCity?.find((it) => it._id?.toString() === cartItem?._id?.toString()) ||
      cartItem;
    const hasDailyLimit =
      liveItem?.dailyQuantity !== null && liveItem?.dailyQuantity !== undefined;
    const remaining = hasDailyLimit
      ? Math.max(0, Number(liveItem.remainingQuantity ?? liveItem.dailyQuantity))
      : null;
    const isOutOfStock =
      liveItem?.isAvailable === false || (hasDailyLimit && remaining <= 0);
    return { liveItem, hasDailyLimit, remaining, isOutOfStock };
  };

  const handleIncrementCartItem = (cartItem) => {
    const { hasDailyLimit, remaining, isOutOfStock } = getLiveItemStock(cartItem);
    if (isOutOfStock) {
      glassToast(`⚠️ "${cartItem.name}" is sold out.`, "error");
      return;
    }
    if (hasDailyLimit && Number(cartItem.quantity || 0) >= remaining) {
      glassToast(
        `Only ${remaining} ${remaining === 1 ? "portion" : "portions"} of "${cartItem.name}" available today.`,
        "error"
      );
      return;
    }
    dispatch(addToCart(cartItem));
  };

  const [paymentMethod, setPaymentMethod] = useState("COD");
  const effectivePaymentMethod =
    paymentMethod === "COD" && !isCodAllowed ? "Online" : paymentMethod;
  const [tipAmount, setTipAmount] = useState(0);
  const [showCustomTip, setShowCustomTip] = useState(false);
  const [customTipValue, setCustomTipValue] = useState("");
  const [cookingInstruction, setCookingInstruction] = useState("");
  const [showAddressList, setShowAddressList] = useState(false);
  const [addresses, setAddresses] = useState([]);
  const [selectedAddress, setSelectedAddress] = useState(null);

  const [selectedSchedule, setSelectedSchedule] = useState(() => {
    try {
      if (cart?.schedule) return cart.schedule;
      if (targetShopId) {
        const saved = sessionStorage.getItem(`selectedSchedule_${targetShopId}`);
        if (saved) return JSON.parse(saved);
      }
      return null;
    } catch {
      return null;
    }
  });

  const [deliveryMode, setDeliveryMode] = useState(() => {
    try {
      if (cart?.schedule || cart?.deliveryMode === "schedule") return "schedule";
      if (targetShopId) {
        const saved = sessionStorage.getItem(`selectedSchedule_${targetShopId}`);
        const savedMode = sessionStorage.getItem(`deliveryMode_${targetShopId}`);
        if (saved || savedMode === "schedule") return "schedule";
      }
      return "now";
    } catch {
      return "now";
    }
  });

  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [showAppliedTerms, setShowAppliedTerms] = useState(false);
  const [showCouponModal, setShowCouponModal] = useState(false);
  const [showBill, setShowBill] = useState(false);
  const billRef = useRef(null);
  const [showPaymentMenu, setShowPaymentMenu] = useState(false);
  const [showPaymentFailureModal, setShowPaymentFailureModal] = useState(false);
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const paymentMenuRef = useRef(null);
  const addressContainerRef = useRef(null);
  const mobileAddressContainerRef = useRef(null);

  useEffect(() => {
    if (!targetShopId) return;

    const timer = setTimeout(() => {
      if (cart?.schedule) {
        setSelectedSchedule(cart.schedule);
        setDeliveryMode("schedule");
        return;
      }

      try {
        const saved = sessionStorage.getItem(`selectedSchedule_${targetShopId}`);
        const savedMode = sessionStorage.getItem(`deliveryMode_${targetShopId}`);
        if (saved) {
          const parsed = JSON.parse(saved);
          setSelectedSchedule(parsed);
          setDeliveryMode("schedule");
          dispatch(setShopSchedule({ shopId: targetShopId, schedule: parsed }));
        } else if (savedMode) {
          setDeliveryMode(savedMode);
        }
      } catch (e) {
        console.error("Cart schedule parse error:", e);
      }
    }, 0);

    return () => clearTimeout(timer);
  }, [targetShopId, cart?.schedule, dispatch]);

  const handleDeliveryModeChange = (mode) => {
    setDeliveryMode(mode);
    if (targetShopId) {
      sessionStorage.setItem(`deliveryMode_${targetShopId}`, mode);
      if (mode === "now") {
        sessionStorage.removeItem(`selectedSchedule_${targetShopId}`);
        setSelectedSchedule(null);
        dispatch(clearShopSchedule(targetShopId));
      }
    }
  };

  const handleSelectSchedule = (slotInfo) => {
    setSelectedSchedule(slotInfo);
    setDeliveryMode("schedule");
    if (targetShopId) {
      if (slotInfo) {
        sessionStorage.setItem(`selectedSchedule_${targetShopId}`, JSON.stringify(slotInfo));
        sessionStorage.setItem(`deliveryMode_${targetShopId}`, "schedule");
        dispatch(setShopSchedule({ shopId: targetShopId, schedule: slotInfo }));
      } else {
        sessionStorage.removeItem(`selectedSchedule_${targetShopId}`);
        sessionStorage.setItem(`deliveryMode_${targetShopId}`, "now");
        dispatch(clearShopSchedule(targetShopId));
      }
    }
  };

  const scheduleAvailability = useMemo(() => {
    if (deliveryMode !== "schedule" || !selectedSchedule) return { available: true };
    return isScheduleSlotAvailable({
      selectedSchedule,
      openTime: shop?.openTime || "09:00",
      closeTime: shop?.closeTime || "22:00",
      minLeadMinutes: getDynamicLeadMinutes(shop),
    });
  }, [deliveryMode, selectedSchedule, shop]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (paymentMenuRef.current &&
        !paymentMenuRef.current.contains(e.target)
      ) { setShowPaymentMenu(false) }
      const clickedInsideAddress =
        (addressContainerRef.current && addressContainerRef.current.contains(e.target)) ||
        (mobileAddressContainerRef.current && mobileAddressContainerRef.current.contains(e.target));
      if (!clickedInsideAddress) {
        setShowAddressList(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    const getAddresses = async () => {
      try {
        const { data } = await axios.get(`${serverUrl}/api/delivery-address`, {
          withCredentials: true,
        });

        if (data.success && data.addresses) {
          setAddresses(data.addresses);
          setSelectedAddress((prev) => {
            if (prev?._id) {
              const match = data.addresses.find((a) => a._id === prev._id);
              if (match) return match;
            }
            return data.addresses.find((a) => a.isDefault) || data.addresses[0] || null;
          });
        }
      } catch (error) {
        console.error("Failed to fetch addresses:", error);
      }
    };
    getAddresses();
  }, []);

  const targetDeliveryCoords = useMemo(() => {
    if (selectedAddress?.latitude != null && selectedAddress?.longitude != null) {
      const lat = Number(selectedAddress.latitude);
      const lon = Number(selectedAddress.longitude);
      if (Number.isFinite(lat) && Number.isFinite(lon) && (Math.abs(lat) > 0.0001 || Math.abs(lon) > 0.0001)) {
        return [lon, lat];
      }
    }
    if (Array.isArray(selectedAddress?.coordinates) && selectedAddress.coordinates.length >= 2) {
      return selectedAddress.coordinates;
    }
    try {
      const saved = localStorage.getItem("selectedLocation");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.longitude != null && parsed.latitude != null) {
          return [Number(parsed.longitude), Number(parsed.latitude)];
        }
      }
    } catch {
      return null;
    }
    return null;
  }, [selectedAddress]);

  const enhancedShop = useMemo(() => {
    if (!shop) return null;
    const [calc] = calculateShopsDeliveryMetrics([shop], targetDeliveryCoords);
    return calc;
  }, [shop, targetDeliveryCoords]);

  const timing = getShopTimingInfo(shop);
  const isRestaurantOffline = !timing.isCurrentlyOpen;
  const isRushMode = Boolean(shop?.rushMode);

  const calculatedDistanceInfo = useMemo(() => {
    if (!enhancedShop) {
      return {
        distance: "0 m",
        time: isRushMode ? "45 mins" : "30 mins",
      };
    }
    const baseTime = Number(enhancedShop.deliveryTime) || 30;
    const finalTime = isRushMode ? baseTime + 15 : baseTime;
    return {
      distance: enhancedShop.distance || "0 m",
      time: `${finalTime} mins`,
      distanceKm: enhancedShop.distanceKm ?? 0,
    };
  }, [enhancedShop, isRushMode]);

  const shopDistance = enhancedShop?.distanceKm ?? null;
  const deliveryAvailable = shopDistance !== null ? shopDistance <= 7 : true;
  const canCheckout = deliveryAvailable && !(isRestaurantOffline && deliveryMode !== "schedule");

  const items = useMemo(
    () =>
      Object.values(cart?.items || {}).map((cartItem) => {
        const live =
          itemsInMyCity?.find((it) => it._id?.toString() === cartItem?._id?.toString()) ||
          shop?.items?.find((it) => it._id?.toString() === cartItem?._id?.toString());
        if (!live) return cartItem;
        return {
          ...cartItem,
          price: live.price ?? cartItem.price,
          gst: live.gst ?? cartItem.gst,
          hasPackingFee: Boolean(live.hasPackingFee),
          packingFee: live.packingFee ?? cartItem.packingFee,
        };
      }),
    [cart?.items, itemsInMyCity, shop?.items],
  );

  const itemTotal = useMemo(
    () => items.reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 0), 0),
    [items],
  );

  const gstTotal = useMemo(
    () =>
      items.reduce(
        (sum, item) =>
          sum + ((Number(item.price) || 0) * (Number(item.quantity) || 0) * (Number(item.gst) || 0)) / 100,
        0,
      ),
    [items],
  );

  const packingFeeTotal = useMemo(
    () =>
      items.reduce((sum, item) => {
        if (!item.hasPackingFee) return sum;
        const perUnit = Number(item.packingFee) > 0 ? Number(item.packingFee) : 10;
        return sum + perUnit * (Number(item.quantity) || 0);
      }, 0),
    [items],
  );

  const [serverCoupons, setServerCoupons] = useState([]);

  useEffect(() => {
    let ignore = false;
    const fetchCoupons = async () => {
      try {
        const { data } = await axios.get(`${serverUrl}/api/coupon/available`, {
          params: { shopId: targetShopId || "", cartTotal: itemTotal || 0 },
          withCredentials: true,
        });
        if (!ignore && data.success && data.coupons) {
          setServerCoupons(data.coupons);
        }
      } catch {
        if (!ignore) setServerCoupons([]);
      }
    };
    fetchCoupons();
    const handleRefresh = () => fetchCoupons();
    window.addEventListener("coupons-updated", handleRefresh);
    return () => {
      ignore = true;
      window.removeEventListener("coupons-updated", handleRefresh);
    };
  }, [targetShopId, itemTotal]);

  const availableCoupons = useMemo(() => {
    return normalizeCoupons(serverCoupons);
  }, [serverCoupons]);

  const mostValuableCoupon = useMemo(() => {
    return getMostValuableCoupon(availableCoupons, itemTotal);
  }, [availableCoupons, itemTotal]);

  const nearUnlockCoupon = useMemo(() => {
    return getNearUnlockCoupon(availableCoupons, itemTotal, 200);
  }, [availableCoupons, itemTotal]);

  const platformFee = 8;
  const goldPerks = useMemo(
    () =>
      evaluateShopGoldBenefits({
        user: userData,
        shop,
        subtotal: itemTotal,
        distanceKm: calculatedDistanceInfo.distanceKm ?? 0,
        goldConfig: platformSettings?.goldConfig,
      }),
    [userData, shop, itemTotal, calculatedDistanceInfo.distanceKm, platformSettings?.goldConfig]
  );
  const deliveryFee = goldPerks.effectiveDeliveryFee;
  const goldDiscount = goldPerks.goldDiscount;
  const couponDiscount = calculateCouponDiscount(appliedCoupon, itemTotal);

  const handleApplyCoupon = (coupon, discountAmount) => {
    setAppliedCoupon(coupon);
    setShowAppliedTerms(false);
    const saving = discountAmount || calculateCouponDiscount(coupon, itemTotal);
    glassToast(`🎉 "${coupon.code}" applied! You saved ₹${saving}!`, "success");
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setShowAppliedTerms(false);
    glassToast("Coupon removed.", "info");
  };

  const grandTotal = Math.max(
    0,
    Math.round(
      itemTotal +
      platformFee +
      gstTotal +
      packingFeeTotal +
      deliveryFee +
      tipAmount -
      couponDiscount -
      goldDiscount,
    ),
  );

  if (!cart || !cart.items || Object.keys(cart.items).length === 0) {
    return <CartEmptyState onNavigate={() => navigate("/")} />;
  }

  const handleDeleteAddress = async (e, addressId) => {
    e.stopPropagation();

    try {
      const { data } = await axios.delete(
        `${serverUrl}/api/delivery-address/${addressId}`,
        { withCredentials: true },
      );

      if (data.success) {
        glassToast("Address deleted successfully", "success");
        const updatedAddresses = addresses.filter((a) => a._id !== addressId);
        setAddresses(updatedAddresses);
        if (selectedAddress?._id === addressId) {
          setSelectedAddress(updatedAddresses[0] || null);
        }
      }
    } catch (error) {
      console.error("Failed to delete address:", error);
      glassToast(
        error.response?.data?.message || "Failed to delete address.",
        "error",
      );
    }
  };

  const handlePlaceOrder = async (overrideMethod) => {
    const requestedMethod =
      typeof overrideMethod === "string" ? overrideMethod : effectivePaymentMethod;
    if (requestedMethod === "COD" && !isCodAllowed) {
      glassToast(codDisabledReason || "Cash on Delivery is currently disabled.", "error");
      return;
    }
    const activePaymentMethod = requestedMethod;
    try {
      if (isRestaurantOffline && deliveryMode !== "schedule") {
        glassToast(
          `⚠️ ${shop?.name || "Restaurant"} is currently offline and not accepting orders.`,
          "error"
        );
        return;
      }
      setIsPlacingOrder(true);
      if (!selectedAddress) {
        glassToast("Please select a delivery address.", "error");
        navigate("/DeliveryAddressPage");
        return;
      }
      if (deliveryMode === "schedule") {
        if (!selectedSchedule) {
          glassToast("Please choose a delivery time slot for your scheduled order.", "error");
          return;
        }

        const availability = isScheduleSlotAvailable({
          selectedSchedule,
          openTime: shop?.openTime || "09:00",
          closeTime: shop?.closeTime || "22:00",
          minLeadMinutes: getDynamicLeadMinutes(shop),
        });

        if (!availability.available) {
          glassToast(availability.reason, "error");
          return;
        }
      }
      const cartItems = items.map((item) => ({
        _id: item._id,
        shop: shopId,
        name: item.name,
        image: item.image,
        price: item.price,
        quantity: item.quantity,
      }));
      const payload = {
        cartItems,
        paymentMethod: activePaymentMethod === "COD" ? "cod" : "online",
        deliveryAddress: selectedAddress._id,
        totalAmount: grandTotal,
        tipAmount,
        couponDiscount,
        couponCode: appliedCoupon ? appliedCoupon.code : "",
        cookingInstruction,
        isScheduled: deliveryMode === "schedule",
        scheduledDate: selectedSchedule ? selectedSchedule.dateLabel : null,
        scheduledDateStr: selectedSchedule ? selectedSchedule.dateStr : null,
        scheduledTimeSlot: selectedSchedule ? selectedSchedule.timeSlot : null,
        scheduledDeliveryTime: selectedSchedule
          ? new Date(`${selectedSchedule.dateStr}T12:00:00Z`)
          : null,
        scheduleNotes: selectedSchedule
          ? `Scheduled delivery on ${selectedSchedule.dateLabel} (${selectedSchedule.timeSlot})`
          : "",
      };
      const { data } = await axios.post(
        `${serverUrl}/api/order/place-order`,
        payload,
        {
          withCredentials: true,
        },
      );
      if (!data.success) {
        glassToast(data.message || "Failed to place order.", "error");
        return;
      }
      if (activePaymentMethod === "COD") {
        if (Array.isArray(data.updatedStockItems) && data.updatedStockItems.length > 0) {
          dispatch(updateItemInMyCityStock(data.updatedStockItems));
        }
        if (targetShopId) {
          sessionStorage.removeItem(`selectedSchedule_${targetShopId}`);
          sessionStorage.removeItem(`deliveryMode_${targetShopId}`);
          dispatch(clearShopSchedule(targetShopId));
        }
        dispatch(clearAllCart());
        dispatch(addMyOrder(data.order));
        navigate("/order-placed", {
          state: {
            address: selectedAddress,
            orderId: data.order._id,
            isScheduled: Boolean(payload.isScheduled),
            scheduledDate: payload.scheduledDate,
            scheduledTimeSlot: payload.scheduledTimeSlot,
          },
        });

        return;
      }
      if (!window.Razorpay) {
        glassToast(
          "Razorpay failed to load. Please refresh and try again.",
          "error",
        );
        return;
      }
      let paymentSuccess = false;
      let paymentHandled = false;
      const handlePaymentFailed = async () => {
        if (paymentHandled || paymentSuccess) return;
        paymentHandled = true;
        try {
          await axios.post(
            `${serverUrl}/api/order/payment-failed`,
            {
              orderId: data.order._id,
            },
            {
              withCredentials: true,
            },
          );
        } catch (error) {
          console.error("Payment failed API error:", error);
        }
        setShowPaymentFailureModal(true);
      };

      const razorpayOptions = {
        key: data.razorpay.key,
        amount: data.razorpay.amount,
        currency: data.razorpay.currency,
        name: "Vingo",
        description: "Food Order Payment",
        order_id: data.razorpay.orderId,
        prefill: {
          name: selectedAddress?.receiverName || selectedAddress?.name || "",
          contact: selectedAddress?.mobileNumber || selectedAddress?.phone || "",
        },
        theme: {
          color: "#00a63e",
        },
        handler: async function (response) {
          paymentSuccess = true;
          try {
            const verifyResponse = await axios.post(
              `${serverUrl}/api/order/verify-payment`,
              {
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                orderId: data.order._id,
              },
              {
                withCredentials: true,
              },
            );
            if (verifyResponse.data.success) {
              paymentHandled = true;

              if (
                Array.isArray(verifyResponse.data.updatedStockItems) &&
                verifyResponse.data.updatedStockItems.length > 0
              ) {
                dispatch(updateItemInMyCityStock(verifyResponse.data.updatedStockItems));
              }

              const verifiedOrder = verifyResponse.data.order;
              if (targetShopId) {
                sessionStorage.removeItem(`selectedSchedule_${targetShopId}`);
                sessionStorage.removeItem(`deliveryMode_${targetShopId}`);
                dispatch(clearShopSchedule(targetShopId));
              }
              dispatch(clearAllCart());
              dispatch(addMyOrder(verifiedOrder));
              glassToast("Payment successful! Order placed.", "success");
              navigate("/order-placed", {
                state: {
                  address: selectedAddress,
                  orderId: verifiedOrder._id,
                  isScheduled: Boolean(payload.isScheduled),
                  scheduledDate: payload.scheduledDate,
                  scheduledTimeSlot: payload.scheduledTimeSlot,
                },
              });
            }
          } catch (error) {
            paymentSuccess = false;
            console.error("Payment verification error:", error);
            glassToast(
              error.response?.data?.message || "Payment verification failed.",
              "error",
            );
            await handlePaymentFailed();
          }
        },

        modal: {
          ondismiss: async function () {
            if (!paymentSuccess) {
              await handlePaymentFailed();
            }
          },
        },
      };

      const razorpay = new window.Razorpay(razorpayOptions);
      razorpay.on("payment.failed", async function (response) {
        console.error("Razorpay payment failed:", response);
        await handlePaymentFailed();
      });

      razorpay.open();
    } catch (error) {
      console.error("Place order error:", error);
      glassToast(
        error.response?.data?.message || "Failed to place order.",
        "error",
      );
      if (activePaymentMethod !== "COD" && error.response?.status !== 400) {
        setShowPaymentFailureModal(true);
      }
    } finally {
      setIsPlacingOrder(false);
    }
  };

  const renderAddressCard = (containerRef) => (
    <div
      ref={containerRef}
      className="bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-2xl sm:rounded-3xl p-4 sm:p-5 shadow-sm overflow-hidden"
    >
      {!showAddressList ? (
        <div className="flex items-start gap-2.5 sm:gap-3 w-full">
          <div className="bg-red-50 dark:bg-red-950/50 p-2.5 rounded-2xl text-[#E23744] mt-0.5 shrink-0 border border-red-100 dark:border-red-900/40">
            <FiMapPin size={20} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-extrabold text-gray-900 dark:text-white text-sm sm:text-base flex items-center gap-2">
                Delivering to
                <span className="bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-zinc-300 text-[10px] font-extrabold px-2 py-0.5 rounded-md uppercase tracking-wider">
                  {selectedAddress?.addressType || "Home"}
                </span>
              </h3>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowAddressList(true)}
                  className="text-[#E23744] font-bold text-xs sm:text-sm bg-red-50 dark:bg-red-950/40 px-3 py-1.5 rounded-xl active:scale-95 transition-transform cursor-pointer border border-red-200 dark:border-red-900/50 hover:bg-red-100 dark:hover:bg-red-900/50 shadow-xs"
                >
                  Change
                </button>
              </div>
            </div>
            {selectedAddress ? (
              <>
                <p className="text-gray-500 dark:text-zinc-400 text-xs sm:text-sm mt-0.5 line-clamp-2 font-medium">
                  {selectedAddress.flatNo}, {selectedAddress.streetArea}
                </p>
                <p className="text-gray-400 dark:text-zinc-500 text-[11px] sm:text-xs mt-1">
                  {selectedAddress.receiverName} • {selectedAddress.mobileNumber}
                </p>

                {shopDistance !== null && (
                  <div className="mt-1.5">
                    {deliveryAvailable ? (
                      <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 rounded-lg border border-emerald-200/80 dark:border-emerald-900/50 w-fit">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                        Delivery available • {calculatedDistanceInfo.distance}
                      </p>
                    ) : (
                      <p className="text-[11px] font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1.5 bg-rose-50 dark:bg-rose-950/40 px-2.5 py-1 rounded-lg border border-rose-200/80 dark:border-rose-900/50 w-fit">
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                        Not deliverable • {calculatedDistanceInfo.distance} away
                      </p>
                    )}
                  </div>
                )}
              </>
            ) : (
              <p className="text-gray-500 dark:text-zinc-400 text-xs sm:text-sm mt-1">
                No Address Selected
              </p>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between mb-3 border-b border-gray-100 dark:border-zinc-800 pb-3">
            <h3 className="font-extrabold text-gray-900 dark:text-white text-base">
              Choose a delivery address
            </h3>
            <button
              onClick={() => setShowAddressList(false)}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-zinc-200 p-1 hover:bg-gray-100 dark:hover:bg-zinc-800 rounded-full cursor-pointer"
            >
              <FiArrowLeft size={20} className="rotate-180" />
            </button>
          </div>

          <div className="space-y-3 max-h-[350px] overflow-y-auto scrollbar-hide">
            {addresses.map((address) => (
              <div
                key={address._id}
                className={`relative flex items-start justify-between p-3.5 rounded-xl border transition-colors cursor-pointer ${selectedAddress?._id === address._id
                  ? "border-[#E23744] bg-red-50/30 dark:bg-red-950/30"
                  : "border-gray-200 dark:border-zinc-700 hover:border-gray-300 dark:hover:border-zinc-600"
                  }`}
                onClick={() => {
                  setSelectedAddress(address);
                  setShowAddressList(false);
                }}
              >
                <div className="flex gap-3">
                  <FiMapPin
                    className={`mt-1 ${selectedAddress?._id === address._id
                      ? "text-[#E23744]"
                      : "text-gray-400"
                      }`}
                    size={18}
                  />
                  <div className="flex-1 pr-2">
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-gray-900 dark:text-zinc-100 text-sm">
                        {address.addressType || "Home"}
                      </h4>
                    </div>
                    <p className="text-gray-500 dark:text-zinc-400 text-xs mt-1 leading-relaxed">
                      {address.flatNo}, {address.streetArea}
                    </p>
                    <p className="text-gray-400 dark:text-zinc-500 text-xs mt-1 font-medium">
                      {address.mobileNumber}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0 ml-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(`/DeliveryAddressPage/${address._id}`);
                    }}
                    className="px-2 py-1.5 text-xs font-bold text-[#E23744] bg-red-50 dark:bg-red-950/40 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/50 active:scale-95 transition-all cursor-pointer"
                    title="Edit Address"
                  >
                    <TbEdit size={16} />
                  </button>

                  <button
                    type="button"
                    onClick={(e) => handleDeleteAddress(e, address._id)}
                    className="px-2 py-1.5 text-xs font-bold text-red-600 bg-red-50 dark:bg-red-950/40 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/50 active:scale-95 transition-all cursor-pointer"
                    title="Delete Address"
                  >
                    <FiTrash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <button
            onClick={() => navigate("/DeliveryAddressPage")}
            className="w-full py-3 mt-2 border-2 border-dotted border-orange-300 dark:border-orange-800 text-orange-600 dark:text-orange-400 bg-orange-50/30 dark:bg-orange-950/20 rounded-xl font-bold text-sm hover:bg-orange-50 dark:hover:bg-orange-950/40 transition-colors cursor-pointer"
          >
            + Add New Address
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#f4f4f5] dark:bg-[black] pb-28 lg:pb-16 font-sans text-gray-800 dark:text-zinc-100 selection:bg-red-100 transition-colors duration-200">
      <CartHeader
        shop={shop}
        distanceInfo={calculatedDistanceInfo}
        onBack={() => navigate(-1)}
        selectedSchedule={selectedSchedule}
        deliveryMode={deliveryMode}
        isScheduleValid={scheduleAvailability.available}
      />

      <div className="max-w-6xl mx-auto px-3.5 sm:px-6 py-4 sm:py-6 lg:py-0">
        {activeCartsCount > 1 && (
          <div className="mb-4 sm:mb-6 w-full bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 shadow-lg shadow-emerald-700/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-fadeIn">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center text-xl shrink-0">
                🛍️
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-black text-xs sm:text-sm uppercase tracking-wide">
                    Multi-Restaurant Order Active
                  </span>
                  <span className="bg-white/25 text-[11px] font-bold px-2 py-0.5 rounded-full">
                    {activeCartsCount} Restaurants
                  </span>
                </div>
                <p className="text-xs text-white/90 font-medium mt-0.5 truncate">
                  You have items selected from {activeCartsCount} restaurants in your cart!
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate("/multi-cart")}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-white text-emerald-800 hover:bg-emerald-50 font-black text-xs uppercase tracking-wider shadow-md active:scale-95 transition-all cursor-pointer flex items-center justify-center gap-1.5 shrink-0"
            >
              <span>Check Out All</span>
              <FiChevronRight size={16} />
            </button>
          </div>
        )}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-start">
          <div className="hidden lg:block lg:col-span-5 xl:col-span-5 space-y-4 sm:space-y-5 lg:sticky lg:top-19">

            {renderAddressCard(addressContainerRef)}

            <DeliveryModeCard
              shop={enhancedShop || shop}
              deliveryMode={deliveryMode}
              setDeliveryMode={handleDeliveryModeChange}
              selectedSchedule={selectedSchedule}
              setSelectedSchedule={handleSelectSchedule}
            />

            <div className="flex bg-amber-50/80 dark:bg-zinc-900/80 border border-amber-200/70 dark:border-zinc-800 rounded-2xl p-4 gap-3 items-start shadow-xs">
              <FiInfo className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" size={18} />
              <div>
                <h3 className="font-bold text-gray-800 dark:text-zinc-200 text-xs mb-1">
                  Review your order and address details to avoid cancellations
                </h3>
                <p className="text-gray-500 dark:text-zinc-400 text-[11px] leading-relaxed">
                  <span className="text-red-500 font-semibold">Note:</span> If you
                  choose to cancel, you can do it within 60 seconds after placing
                  order. A 100% cancellation fee will be applicable afterwards.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 xl:col-span-7 space-y-4 sm:space-y-5">
            <div className="bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-2xl sm:rounded-3xl p-4 sm:p-5 shadow-sm">
              <div className="space-y-4 sm:space-y-5">
                <AnimatePresence>
                  {items.map((item) => {
                    const { hasDailyLimit, remaining, isOutOfStock } = getLiveItemStock(item);
                    const reachedMax = hasDailyLimit && Number(item.quantity || 0) >= remaining;
                    return (
                      <motion.div
                        key={item._id}
                        layout
                        className="flex flex-col gap-2"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-2.5 sm:gap-3 flex-1 min-w-0">
                            {item.image && (
                              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden shrink-0 border border-gray-100 dark:border-zinc-800 bg-gray-50 dark:bg-zinc-800">
                                <img
                                  src={item.image}
                                  alt={item.name}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                            )}
                            <div className="flex-1 min-w-0">
                              <div className="flex mt-1 items-center gap-1.5">
                                <VegIcon size={10} />
                                <h4 className="font-semibold text-gray-800 dark:text-zinc-100 text-xs sm:text-sm leading-snug truncate">
                                  {item.name}
                                </h4>
                              </div>
                              {item.addons && (
                                <p className="text-gray-400 dark:text-zinc-500 text-[11px] sm:text-xs mt-0.5 truncate">
                                  {item.addons}
                                </p>
                              )}
                              {isOutOfStock ? (
                                <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400 mt-0.5">
                                  Sold out today — remove item to proceed
                                </p>
                              ) : hasDailyLimit && (remaining <= 5 || Number(item.quantity || 0) > remaining) ? (
                                <p className="text-[11px] font-bold text-amber-600 dark:text-amber-400 mt-0.5">
                                  Only {remaining} left today
                                </p>
                              ) : null}
                              <p className="font-bold text-xs sm:text-sm text-gray-800 dark:text-zinc-200 mt-1 sm:hidden">
                                ₹{(item.price * item.quantity).toLocaleString("en-IN")}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-col items-end gap-1.5 shrink-0">
                            <div className="flex items-center bg-[#FFF1F2] dark:bg-red-950/40 border border-[#F43F5E] dark:border-red-900/50 rounded-lg overflow-hidden shadow-xs h-7 sm:h-8">
                              <button
                                onClick={() =>
                                  dispatch(
                                    removeFromCart({ shopId, itemId: item._id }),
                                  )
                                }
                                className="w-7 sm:w-8 h-full flex items-center justify-center text-[#E23744] active:bg-red-100 dark:active:bg-red-900/50 transition-colors cursor-pointer"
                              >
                                {item.quantity === 1 ? (
                                  <FiTrash2 size={13} />
                                ) : (
                                  <FiMinus size={13} />
                                )}
                              </button>
                              <span className="font-bold text-xs sm:text-sm text-[#E23744] w-5 sm:w-6 text-center">
                                {item.quantity}
                              </span>
                              <button
                                onClick={() => handleIncrementCartItem(item)}
                                disabled={isOutOfStock || reachedMax}
                                className={`w-7 sm:w-8 h-full flex items-center justify-center transition-colors ${isOutOfStock || reachedMax
                                    ? "text-gray-300 dark:text-zinc-600 cursor-not-allowed"
                                    : "text-[#E23744] active:bg-red-100 dark:active:bg-red-900/50 cursor-pointer"
                                  }`}
                              >
                                <FiPlus size={13} />
                              </button>
                            </div>
                            <p className="hidden sm:block font-bold text-sm text-gray-800 dark:text-zinc-200">
                              ₹{(item.price * item.quantity).toLocaleString("en-IN")}
                            </p>
                          </div>
                        </div>
                        <div className="border-b border-gray-100 dark:border-zinc-800 border-dashed mt-2"></div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>

              <button
                onClick={() => navigate(`/menu/${shopId}`)}
                className="w-full mt-3 py-2.5 sm:py-3 flex items-center justify-center gap-2 border-2 border-dashed border-red-200 dark:border-red-900/60 text-[#E23744] dark:text-red-400 bg-red-50/50 dark:bg-red-950/20 rounded-2xl font-extrabold text-xs sm:text-sm hover:bg-red-100/80 dark:hover:bg-red-950/40 hover:border-red-300 active:scale-[0.98] transition-all duration-200 cursor-pointer shadow-xs"
              >
                <FiPlus size={16} className="stroke-[3]" />
                Add more items
              </button>
            </div>

            <div className="bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-2xl p-3.5 sm:p-4 shadow-sm">
              <div className="flex items-start gap-3">
                <FiEdit3 className="text-gray-400 dark:text-zinc-500 mt-1 shrink-0" size={18} />
                <div className="flex-1 min-w-0">
                  <input
                    type="text"
                    value={cookingInstruction}
                    onChange={(e) => setCookingInstruction(e.target.value)}
                    placeholder="Add cooking instructions"
                    className="w-full bg-transparent text-xs sm:text-sm text-gray-800 dark:text-zinc-100 placeholder-gray-400 dark:placeholder-zinc-500 focus:outline-none"
                  />
                  <div className="h-[1px] w-full bg-gray-200 dark:bg-zinc-700 mt-2 transition-colors focus-within:bg-[#E23744]"></div>
                </div>
              </div>
            </div>

            {appliedCoupon ? (
              <div className="w-full bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-50/50 dark:from-emerald-950/30 dark:via-zinc-900 dark:to-emerald-950/20 border border-emerald-200 dark:border-emerald-700/40 rounded-2xl p-3.5 sm:p-4 shadow-sm space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-2xl bg-emerald-600 dark:bg-emerald-500 text-white flex items-center justify-center shadow-md shrink-0">
                      <FiTag size={18} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-black text-xs sm:text-sm uppercase tracking-wider text-emerald-900 dark:text-emerald-300">
                          '{appliedCoupon.code}' APPLIED
                        </span>
                        <span className="bg-emerald-200/80 dark:bg-emerald-500/20 border border-transparent dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-[10px] font-black px-2 py-0.5 rounded-full uppercase">
                          ₹{couponDiscount} Saved
                        </span>
                      </div>
                      <p className="text-xs text-emerald-700 dark:text-emerald-300/90 font-medium mt-0.5 truncate">
                        {appliedCoupon.title}
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowAppliedTerms((prev) => !prev)}
                        className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 hover:underline cursor-pointer"
                      >
                        <FiInfo size={12} />
                        <span>{showAppliedTerms ? "Hide Terms & Conditions" : "Terms & Conditions"}</span>
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                    <button
                      type="button"
                      onClick={() => setShowCouponModal(true)}
                      className="text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:underline px-2 py-1 cursor-pointer"
                    >
                      Change
                    </button>
                    <button
                      type="button"
                      onClick={handleRemoveCoupon}
                      className="text-xs font-black text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/40 px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 cursor-pointer transition-colors"
                    >
                      Remove
                    </button>
                  </div>
                </div>
                {showAppliedTerms && (
                  <div className="p-2.5 rounded-xl bg-white/80 dark:bg-zinc-900/70 text-[11px] text-gray-700 dark:text-zinc-300 border border-emerald-200/70 dark:border-emerald-800/40 font-medium whitespace-pre-line leading-relaxed">
                    {(typeof appliedCoupon.terms === "string" && appliedCoupon.terms.trim()) ||
                      (Number(appliedCoupon.minOrderValue) > 0
                        ? `Valid on orders above ₹${appliedCoupon.minOrderValue}.`
                        : "Applicable on eligible orders within validity period.")}
                  </div>
                )}
              </div>
            ) : mostValuableCoupon ? (
              <div className="w-full bg-gradient-to-r from-amber-50/80 via-rose-50/40 to-orange-50/70 dark:from-amber-950/25 dark:via-zinc-900 dark:to-orange-950/20 border border-amber-200 dark:border-amber-500/30 rounded-2xl p-3.5 sm:p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#E23744] to-rose-500 text-white flex items-center justify-center shadow-md shadow-rose-500/20 shrink-0">
                    <FiAward size={20} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-black uppercase tracking-wider bg-amber-200/90 dark:bg-amber-500/25 text-amber-900 dark:text-amber-200 px-2 py-0.5 rounded-md">
                        ⭐ Best Offer
                      </span>
                      <span className="font-black text-xs sm:text-sm text-gray-900 dark:text-zinc-100 tracking-tight">
                        Save ₹{mostValuableCoupon.discount} with '{mostValuableCoupon.coupon.code}'
                      </span>
                    </div>
                    <p className="text-xs text-gray-600 dark:text-zinc-300 font-medium mt-0.5 truncate">
                      {mostValuableCoupon.coupon.title}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 self-end sm:self-auto shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowCouponModal(true)}
                    className="text-xs font-bold text-gray-500 dark:text-zinc-400 hover:text-gray-800 dark:hover:text-zinc-200 px-2 py-1 cursor-pointer"
                  >
                    View all ({availableCoupons.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyCoupon(mostValuableCoupon.coupon, mostValuableCoupon.discount)}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#E23744] to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white text-xs font-black uppercase tracking-wider shadow-md shadow-rose-500/20 active:scale-95 transition-all cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
              </div>
            ) : nearUnlockCoupon ? (
              <div className="w-full bg-gradient-to-r from-amber-500/10 via-orange-500/5 to-amber-500/10 dark:from-amber-500/10 dark:via-zinc-900 dark:to-orange-500/5 border border-amber-300/80 dark:border-amber-500/30 rounded-2xl p-3.5 sm:p-4 shadow-sm flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-2xl bg-amber-500 text-white flex items-center justify-center shadow-xs shrink-0">
                    <FiPercent size={18} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-black uppercase tracking-wider bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-200 px-2 py-0.5 rounded-md">
                        Unlock Deals
                      </span>
                      <span className="text-xs sm:text-sm font-black text-gray-900 dark:text-zinc-100 truncate">
                        Add items worth ₹{nearUnlockCoupon.shortfall} more
                      </span>
                    </div>
                    <p className="text-xs text-amber-800 dark:text-amber-300 font-medium mt-0.5 truncate">
                      To save ₹{nearUnlockCoupon.potentialDiscount} with '{nearUnlockCoupon.coupon.code}'
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCouponModal(true)}
                  className="text-xs font-black text-[#E23744] dark:text-rose-400 hover:underline px-2 py-1 shrink-0 cursor-pointer flex items-center gap-1"
                >
                  <span>View offers</span>
                  <FiChevronRight size={14} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowCouponModal(true)}
                className="w-full bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-2xl p-3.5 sm:p-4 shadow-sm flex items-center justify-between hover:border-gray-200 dark:hover:border-zinc-700 active:scale-[0.98] transition-all cursor-pointer group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="bg-red-50 dark:bg-rose-500/15 border border-red-100 dark:border-rose-500/20 p-2 sm:p-2.5 rounded-2xl text-[#E23744] dark:text-rose-400 group-hover:scale-105 transition-transform shadow-sm shrink-0">
                    <FiTag size={18} />
                  </div>
                  <div className="text-left min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-black text-gray-800 dark:text-zinc-100 block text-xs sm:text-sm tracking-tight truncate">
                        Apply coupon
                      </span>
                      {availableCoupons.length > 0 && (
                        <span className="bg-amber-100 dark:bg-amber-500/15 border border-transparent dark:border-amber-500/25 text-amber-800 dark:text-amber-300 text-[9px] sm:text-[10px] font-black px-2 py-0.5 rounded-full uppercase">
                          {availableCoupons.length} Available
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] sm:text-xs text-gray-500 dark:text-zinc-400 font-medium truncate block mt-0.5">
                      {availableCoupons.length > 0
                        ? "View available promo codes or enter a code"
                        : "Have a promo code? Tap to enter & apply"}
                    </span>
                  </div>
                </div>
                <FiChevronRight className="text-gray-400 dark:text-zinc-500 group-hover:translate-x-0.5 transition-transform shrink-0" size={18} />
              </button>
            )}

            <div className="block lg:hidden">
              <DeliveryModeCard
                shop={enhancedShop || shop}
                deliveryMode={deliveryMode}
                setDeliveryMode={handleDeliveryModeChange}
                selectedSchedule={selectedSchedule}
                setSelectedSchedule={handleSelectSchedule}
              />
            </div>

            <div className="block lg:hidden">
              {renderAddressCard(mobileAddressContainerRef)}
            </div>

            <div className="bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-2xl sm:rounded-3xl p-4 sm:p-5 shadow-sm space-y-3.5 transition-colors">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-[#E23744] flex items-center justify-center shrink-0 border border-rose-100 dark:border-rose-900/40">
                    <FiHeart size={16} className="fill-[#E23744]/20" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-extrabold text-xs sm:text-sm text-gray-900 dark:text-white leading-tight">
                      Tip your delivery partner
                    </h4>
                    <p className="text-[11px] text-gray-500 dark:text-zinc-400 font-medium mt-0.5 truncate">
                      100% of your tip goes to your partner
                    </p>
                  </div>
                </div>
                {tipAmount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setTipAmount(0);
                      setShowCustomTip(false);
                      setCustomTipValue("");
                    }}
                    className="text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:text-rose-700 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/40 px-2.5 py-1 rounded-lg border border-rose-200 dark:border-rose-900/50 cursor-pointer transition-all active:scale-95 shrink-0"
                  >
                    Clear
                  </button>
                )}
              </div>

              <div className="grid grid-cols-4 gap-2 sm:gap-2.5 pt-1">
                {[
                  { amount: 20, emoji: "👍" },
                  { amount: 30, emoji: "🔥", popular: true },
                  { amount: 50, emoji: "❤️" },
                ].map((item) => (
                  <button
                    key={item.amount}
                    type="button"
                    onClick={() => {
                      setShowCustomTip(false);
                      setTipAmount(item.amount === tipAmount ? 0 : item.amount);
                    }}
                    className={`relative py-2.5 sm:py-3 px-2 rounded-2xl border text-center transition-all duration-200 cursor-pointer flex flex-col items-center justify-center min-h-[58px] sm:min-h-[64px] ${tipAmount === item.amount
                      ? "bg-red-50 dark:bg-red-950/40 border-[#E23744] text-[#E23744] dark:text-red-300 ring-2 ring-[#E23744]/20 shadow-xs"
                      : "bg-gray-50/50 dark:bg-zinc-800/40 border-gray-200 dark:border-zinc-800 text-gray-700 dark:text-zinc-300 hover:border-gray-300 dark:hover:border-zinc-700"
                      }`}
                  >
                    {item.popular && (
                      <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-10">
                        <span className="bg-gradient-to-r from-orange-500 to-amber-500 text-white text-[9px] font-black px-2 py-0.5 rounded-full shadow-sm whitespace-nowrap uppercase tracking-wider animate-pulse">
                          Popular
                        </span>
                      </div>
                    )}
                    <span className="text-xs sm:text-sm">{item.emoji}</span>
                    <span className="font-extrabold text-xs sm:text-sm mt-0.5">
                      ₹{item.amount}
                    </span>
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => setShowCustomTip(!showCustomTip)}
                  className={`relative py-2.5 sm:py-3 px-2 rounded-2xl border text-center transition-all duration-200 cursor-pointer flex flex-col items-center justify-center min-h-[58px] sm:min-h-[64px] ${showCustomTip || (tipAmount > 0 && ![20, 30, 50].includes(tipAmount))
                    ? "bg-red-50 dark:bg-red-950/40 border-[#E23744] text-[#E23744] dark:text-red-300 ring-2 ring-[#E23744]/20 shadow-xs"
                    : "bg-gray-50/50 dark:bg-zinc-800/40 border-gray-200 dark:border-zinc-800 text-gray-700 dark:text-zinc-300 hover:border-gray-300 dark:hover:border-zinc-700"
                    }`}
                >
                  <span className="text-xs sm:text-sm">✍️</span>
                  <span className="font-extrabold text-xs sm:text-sm mt-0.5 truncate max-w-full">
                    {tipAmount > 0 && ![20, 30, 50].includes(tipAmount) ? `₹${tipAmount}` : "Custom"}
                  </span>
                </button>
              </div>

              <AnimatePresence>
                {showCustomTip && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden pt-1"
                  >
                    <div className="flex items-center gap-2 bg-gray-50 dark:bg-zinc-800/60 border border-gray-200 dark:border-zinc-700 rounded-2xl p-1.5 focus-within:border-[#E23744] focus-within:ring-2 focus-within:ring-[#E23744]/20 transition-all">
                      <span className="text-sm font-extrabold text-gray-500 dark:text-zinc-400 pl-2.5">
                        ₹
                      </span>
                      <input
                        type="number"
                        min="1"
                        max="2000"
                        autoFocus
                        value={customTipValue}
                        onChange={(e) => setCustomTipValue(e.target.value)}
                        placeholder="Enter tip amount"
                        className="w-full bg-transparent text-xs sm:text-sm font-bold text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-zinc-500 focus:outline-none py-1 appearance-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            const val = parseInt(customTipValue, 10);
                            if (val > 0) {
                              setTipAmount(val);
                              setShowCustomTip(false);
                            }
                          }
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const val = parseInt(customTipValue, 10);
                          if (val > 0) {
                            setTipAmount(val);
                            setShowCustomTip(false);
                          }
                        }}
                        className="px-3.5 py-1.5 bg-[#E23744] hover:bg-rose-600 text-white text-xs font-bold rounded-xl cursor-pointer transition-all active:scale-95 shrink-0 shadow-xs"
                      >
                        Apply
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {tipAmount > 0 && (
                <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/50 text-emerald-800 dark:text-emerald-300 text-xs font-semibold">
                  <span className="flex items-center gap-1.5 truncate">
                    <span>❤️</span>
                    <span className="truncate">₹{tipAmount} tip added for your partner!</span>
                  </span>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 shrink-0">
                    Added
                  </span>
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-2xl sm:rounded-3xl p-4 sm:p-5 shadow-sm" ref={billRef}>
              {goldPerks.goldEnabled && (
                <div className="mb-4 pb-4 border-b border-gray-100 dark:border-zinc-800">
                  {goldPerks.userGoldActive ? (
                    goldPerks.freeDeliveryUnlocked || goldDiscount > 0 ? (
                      <div className="rounded-2xl bg-gradient-to-r from-amber-50 via-yellow-50/90 to-amber-100/80 dark:from-zinc-950 dark:via-[#1f1607] dark:to-zinc-950 border border-amber-300 dark:border-amber-400/50 p-3.5 text-amber-950 dark:text-amber-100 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-amber-400/25 dark:bg-amber-400/20 border border-amber-400/60 dark:border-amber-400/40 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                            <FaCrown size={16} />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-black text-amber-900 dark:text-amber-300 uppercase tracking-wider">
                              Vingo Gold Applied
                            </p>
                            <p className="text-[11px] text-amber-800/90 dark:text-zinc-300 font-medium truncate">
                              {goldPerks.freeDeliveryUnlocked
                                ? `Free Delivery (saved ₹${goldPerks.baseDeliveryFee})`
                                : ""}
                              {goldPerks.freeDeliveryUnlocked && goldDiscount > 0 ? " + " : ""}
                              {goldDiscount > 0
                                ? `Extra ${goldPerks.shopGoldDiscountPercent}% off (-₹${goldDiscount})`
                                : ""}
                            </p>
                          </div>
                        </div>
                        <span className="px-2.5 py-1 rounded-lg bg-amber-400 text-zinc-950 text-[11px] font-black shrink-0">
                          -₹{goldPerks.goldDeliverySaved + goldDiscount}
                        </span>
                      </div>
                    ) : !goldPerks.isGoldPartner ? (
                      <div className="rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 px-3 py-2 text-[11px] text-zinc-500 dark:text-zinc-400 font-semibold flex items-center gap-2">
                        <FaCrown className="text-amber-500 shrink-0" />
                        <span>This outlet does not participate in Gold perks.</span>
                      </div>
                    ) : !goldPerks.withinDistance ? (
                      <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-300 font-semibold flex items-center gap-2">
                        <FaCrown className="text-amber-500 shrink-0" />
                        <span>
                          {calculatedDistanceInfo.distance} away — Gold free delivery applies within{" "}
                          {goldPerks.maxFreeDeliveryKm} km.
                        </span>
                      </div>
                    ) : goldPerks.shortfallForGold > 0 ? (
                      <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300/80 dark:border-amber-700/50 p-3 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FaCrown className="text-amber-500 shrink-0" size={16} />
                          <p className="text-xs font-bold text-amber-900 dark:text-amber-200">
                            Add items worth ₹{goldPerks.shortfallForGold} more to unlock{" "}
                            <span className="font-black">Gold FREE Delivery</span>
                            {goldPerks.shopGoldDiscountPercent > 0
                              ? ` & ${goldPerks.shopGoldDiscountPercent}% Extra Off`
                              : ""}
                            !
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigate(`/menu/${shopId}`)}
                          className="px-2.5 py-1 rounded-lg bg-amber-500 text-zinc-950 text-[11px] font-black shrink-0 cursor-pointer"
                        >
                          Add
                        </button>
                      </div>
                    ) : null
                  ) : (
                    <div
                      onClick={() => navigate("/gold")}
                      className="rounded-2xl bg-gradient-to-r from-amber-50 via-yellow-50/90 to-amber-100/80 dark:from-zinc-950 dark:via-[#1f1607] dark:to-zinc-950 border border-amber-300 dark:border-amber-400/50 p-3.5 text-amber-950 dark:text-amber-100 flex items-center justify-between gap-3 cursor-pointer hover:brightness-98 dark:hover:brightness-110 transition"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-amber-400/25 dark:bg-amber-400/20 border border-amber-400/60 dark:border-amber-400/40 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                          <FaCrown size={16} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-black text-amber-900 dark:text-amber-300">
                            {goldPerks.potentialTotalSaving > 0
                              ? `Save ₹${goldPerks.potentialTotalSaving} on this order with Gold`
                              : `Get Free Delivery on ₹${goldPerks.minOrderValue}+ with Vingo Gold`}
                          </p>
                          <p className="text-[11px] text-amber-800/90 dark:text-zinc-300 truncate">
                            Unlimited free delivery within {goldPerks.maxFreeDeliveryKm} km + extra discounts
                          </p>
                        </div>
                      </div>
                      <span className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-300 to-yellow-500 text-zinc-950 text-[11px] font-black uppercase shrink-0">
                        Join Gold
                      </span>
                    </div>
                  )}
                </div>
              )}
              <button
                onClick={() => setShowBill(!showBill)}
                className="w-full flex items-center justify-between text-left cursor-pointer"
              >
                <span className="font-extrabold text-gray-800 dark:text-white text-sm sm:text-base">
                  Bill Details
                </span>

                <div className="flex items-center gap-2">
                  {!showBill && (
                    <span className="font-extrabold text-red-600 dark:text-red-400 text-sm sm:text-base">
                      ₹{grandTotal.toLocaleString("en-IN")}
                    </span>
                  )}

                  {showBill ? (
                    <IoIosArrowUp className="text-gray-500 dark:text-zinc-400 text-lg" />
                  ) : (
                    <IoIosArrowDown className="text-gray-500 dark:text-zinc-400 text-lg" />
                  )}
                </div>
              </button>
              <AnimatePresence initial={false}>
                {showBill && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="pt-4 space-y-3 text-xs sm:text-sm text-gray-600 dark:text-zinc-400 font-medium">
                      <div className="flex justify-between">
                        <span>Item Total</span>
                        <span>₹{itemTotal.toLocaleString("en-IN")}</span>
                      </div>

                      <div className="flex justify-between">
                        <span className="flex items-center gap-1 cursor-pointer border-b border-dashed border-gray-400 dark:border-zinc-600 truncate max-w-[70%]">
                          Delivery fee ({calculatedDistanceInfo.distance})
                        </span>
                        {goldPerks.freeDeliveryUnlocked ? (
                          <span className="flex items-center gap-1.5 shrink-0">
                            <span className="line-through text-gray-400 text-xs">
                              ₹{goldPerks.baseDeliveryFee}
                            </span>
                            <span className="text-amber-600 dark:text-amber-400 font-black">
                              FREE • GOLD
                            </span>
                          </span>
                        ) : deliveryFee === 0 ? (
                          <span className="text-blue-600 dark:text-blue-400 font-bold shrink-0">FREE</span>
                        ) : (
                          <span className="shrink-0">₹{deliveryFee}</span>
                        )}
                      </div>

                      <div className="flex justify-between">
                        <span>Platform fee</span>
                        <span>₹{platformFee}</span>
                      </div>

                      <div className="flex justify-between">
                        <span>Food GST</span>
                        <span>
                          ₹{Math.round(gstTotal).toLocaleString("en-IN")}
                        </span>
                      </div>

                      {packingFeeTotal > 0 && (
                        <div className="flex justify-between">
                          <span>Packaging Charges</span>
                          <span>
                            ₹{Math.round(packingFeeTotal).toLocaleString("en-IN")}
                          </span>
                        </div>
                      )}

                      {tipAmount > 0 && (
                        <div className="flex justify-between text-gray-800 dark:text-zinc-200">
                          <span>Delivery Tip</span>
                          <span>₹{tipAmount}</span>
                        </div>
                      )}

                      {couponDiscount > 0 && (
                        <div className="flex justify-between items-center text-xs sm:text-sm font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1.5 rounded-lg border border-emerald-200/80 dark:border-emerald-800/40">
                          <span className="flex items-center gap-1.5">
                            <FiTag size={14} /> Coupon ({appliedCoupon?.code})
                          </span>
                          <span>-₹{couponDiscount}</span>
                        </div>
                      )}

                      {goldDiscount > 0 && (
                        <div className="flex justify-between items-center text-xs sm:text-sm font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1.5 rounded-lg border border-amber-200/80 dark:border-amber-800/40">
                          <span className="flex items-center gap-1.5">
                            <FaCrown size={13} className="text-amber-500" /> Gold Extra Discount ({goldPerks.shopGoldDiscountPercent}% OFF)
                          </span>
                          <span>-₹{goldDiscount}</span>
                        </div>
                      )}

                      <div className="my-2 border-t border-gray-200 dark:border-zinc-800 border-dashed"></div>

                      <div className="flex justify-between items-center pb-1">
                        <span className="font-extrabold text-gray-900 dark:text-white text-base">
                          To Pay
                        </span>
                        <span className="font-extrabold text-red-600 dark:text-red-400 text-base sm:text-lg">
                          ₹{grandTotal.toLocaleString("en-IN")}
                        </span>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="hidden lg:block bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-3xl p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-500 dark:text-zinc-400 uppercase tracking-wider">
                  Payment Method
                </span>
                <div className="flex items-center gap-2">
                  {["Online", "COD"].map((m) => {
                    const isCodBtn = m === "COD";
                    const isDisabled = isCodBtn && !isCodAllowed;
                    return (
                      <button
                        key={m}
                        type="button"
                        disabled={isDisabled}
                        title={isDisabled ? codDisabledReason : undefined}
                        onClick={() => {
                          if (!isDisabled) setPaymentMethod(m);
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${isDisabled
                            ? "bg-gray-100 dark:bg-zinc-800/60 text-gray-400 dark:text-zinc-600 line-through cursor-not-allowed opacity-70"
                            : effectivePaymentMethod === m
                              ? "bg-green-600 text-white shadow-xs cursor-pointer"
                              : "bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-zinc-300 hover:bg-gray-200 dark:hover:bg-zinc-700 cursor-pointer"
                          }`}
                      >
                        {m === "COD" ? "Cash" : "Online"}
                      </button>
                    );
                  })}
                </div>
              </div>
              {!isCodAllowed && (
                <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/40 rounded-xl px-3 py-2">
                  {codDisabledReason}
                </p>
              )}

              {isRestaurantOffline && deliveryMode !== "schedule" && (
                <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 rounded-2xl p-4 flex items-center gap-3 text-rose-700 dark:text-rose-300 mb-4 shadow-sm">
                  <span className="text-2xl animate-pulse">🔴</span>
                  <div className="text-xs">
                    <p className="font-extrabold text-sm text-rose-800 dark:text-rose-200">
                      {shop?.name || "Restaurant"} is Currently Closed
                    </p>
                    <p className="mt-0.5 font-medium text-rose-600 dark:text-rose-400">
                      Shop closed • {timing.nextOpenText}. (Outlet timings: {timing.formattedOpen} – {timing.formattedClose}).
                      {shop?.scheduleForLater ? " Switch to 'Schedule for Later' to pick an upcoming delivery slot for tomorrow." : ""}
                    </p>
                  </div>
                </div>
              )}

              {!isRestaurantOffline && isRushMode && (
                <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800/60 rounded-2xl p-4 flex items-center gap-3 text-amber-800 dark:text-amber-200 mb-4 shadow-sm">
                  <span className="text-2xl animate-bounce">⚡</span>
                  <div className="text-xs">
                    <p className="font-extrabold text-sm text-amber-900 dark:text-amber-100 flex items-center gap-1.5">
                      <span>Delivery Partner Busy</span>
                      <span className="text-[10px] font-black uppercase tracking-wider bg-amber-200/80 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 px-2 py-0.5 rounded-full">
                        Rush Mode
                      </span>
                    </p>
                    <p className="mt-0.5 font-medium text-amber-700 dark:text-amber-300">
                      Delivery partner is busy right now. Your order may be delayed for some time (+15 mins).
                    </p>
                  </div>
                </div>
              )}

              <button
                onClick={() => handlePlaceOrder()}
                disabled={!canCheckout}
                className={`w-full rounded-2xl py-4 px-5 font-bold text-base flex items-center justify-between transition-all shadow-md ${canCheckout
                  ? "bg-green-600 hover:bg-green-700 text-white shadow-green-600/25 active:scale-[0.99] cursor-pointer"
                  : "bg-gray-200 dark:bg-zinc-800 text-gray-400 dark:text-zinc-500 cursor-not-allowed shadow-none"
                  }`}
              >
                <span>
                  {canCheckout
                    ? deliveryMode === "schedule" && selectedSchedule
                      ? !scheduleAvailability.available
                        ? "Slot Expired - Select New Slot"
                        : effectivePaymentMethod === "COD"
                          ? "Place Scheduled Order"
                          : "Pay & Schedule Order"
                      : effectivePaymentMethod === "COD"
                        ? "Place Order"
                        : "Pay Online"
                    : isRestaurantOffline && deliveryMode !== "schedule"
                      ? "Restaurant is Offline"
                      : "Not deliverable to address"}
                </span>
                {canCheckout && (
                  <div className="flex items-center gap-1.5">
                    <span className="font-extrabold text-lg">
                      ₹{grandTotal.toLocaleString("en-IN")}
                    </span>
                    <FiChevronRight size={20} />
                  </div>
                )}
              </button>

              {activeCartsCount > 1 && (
                <button
                  type="button"
                  onClick={() => navigate("/multi-cart")}
                  className="w-full mt-3 py-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white font-black text-xs uppercase tracking-wider shadow-md flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-95"
                >
                  <span>Check Out All ({activeCartsCount} Restaurants)</span>
                  <FiChevronRight size={16} />
                </button>
              )}
            </div>

            <div className="lg:hidden bg-amber-50/80 dark:bg-zinc-900/80 border border-amber-200/70 dark:border-zinc-800 rounded-2xl p-3.5 sm:p-4 flex gap-3 items-start shadow-xs">
              <FiInfo className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" size={17} />
              <div>
                <h3 className="font-bold text-gray-800 dark:text-zinc-200 text-xs mb-1">
                  Review your order and address details to avoid cancellations
                </h3>
                <p className="text-gray-500 dark:text-zinc-400 text-[11px] leading-relaxed">
                  <span className="text-red-500 font-semibold">Note:</span> If you
                  choose to cancel, you can do it within 60 seconds after placing
                  order. A 100% cancellation fee will be applicable afterwards.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="fixed bottom-0 left-0 right-0 z-50 bg-white dark:bg-zinc-900 border-t border-gray-100 dark:border-zinc-800 p-2.5 sm:p-4 pb-safe shadow-[0_-4px_20px_-10px_rgba(0,0,0,0.15)] dark:shadow-none rounded-t-2xl lg:hidden">
        {activeCartsCount > 1 && (
          <div
            onClick={() => navigate("/multi-cart")}
            className="max-w-3xl mx-auto mb-2.5 bg-gradient-to-r from-emerald-600 to-teal-700 text-white px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center justify-between cursor-pointer shadow-md active:scale-98 transition-transform"
          >
            <span className="flex items-center gap-1.5 truncate">
              🛍️ Items from {activeCartsCount} restaurants in cart
            </span>
            <span className="bg-white text-emerald-800 px-2.5 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider shrink-0 flex items-center gap-1">
              Check Out All <FiChevronRight size={12} />
            </span>
          </div>
        )}
        <div
          className="max-w-3xl mx-auto flex items-center justify-between gap-2 sm:gap-3 relative"
          ref={paymentMenuRef}
        >
          <div
            onClick={() => setShowPaymentMenu(!showPaymentMenu)}
            className="flex flex-col cursor-pointer bg-gray-50 dark:bg-zinc-800 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl border-2 border-dotted border-green-600 shrink-0 min-w-[95px] sm:min-w-[120px]"
          >
            <div className="flex items-center gap-1 text-[9px] sm:text-[10px] font-bold text-gray-500 dark:text-zinc-400 uppercase tracking-wider">
              Pay Using{" "}
              <IoIosArrowUp
                className={`transition-transform duration-200 ${showPaymentMenu ? "rotate-180" : ""}`}
              />
            </div>
            <div className="font-black text-xs sm:text-sm text-gray-900 dark:text-white mt-0.5">
              {effectivePaymentMethod === "COD" ? "Cash" : "Online"}
            </div>
          </div>

          <AnimatePresence>
            {showPaymentMenu && (
              <motion.div
                initial={{ opacity: 0, y: 20, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 20, scale: 0.95 }}
                transition={{ duration: 0.2 }}
                className="absolute bottom-full mb-3 left-0 w-60 sm:w-64 max-w-[calc(100vw-32px)] bg-white dark:bg-zinc-900 rounded-2xl p-2 shadow-2xl border border-gray-100 dark:border-zinc-800 z-50"
              >
                <div className="p-2 pb-1 border-b border-gray-50 dark:border-zinc-800 mb-1">
                  <h3 className="font-bold text-gray-800 dark:text-white text-sm">
                    Select Payment Method
                  </h3>
                </div>
                {["Online", "COD"].map((method) => {
                  const isCodBtn = method === "COD";
                  const isDisabled = isCodBtn && !isCodAllowed;
                  return (
                    <button
                      key={method}
                      type="button"
                      disabled={isDisabled}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isDisabled) return;
                        setPaymentMethod(method);
                        setShowPaymentMenu(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-3 rounded-xl transition-colors ${isDisabled
                          ? "text-gray-400 dark:text-zinc-600 cursor-not-allowed opacity-70"
                          : effectivePaymentMethod === method
                            ? "bg-red-50/50 dark:bg-red-950/40 text-[#E23744] dark:text-red-400 cursor-pointer"
                            : "text-gray-700 dark:text-zinc-300 hover:bg-gray-50 dark:hover:bg-zinc-800 cursor-pointer"
                        }`}
                    >
                      <div className="text-left">
                        <span className="font-bold text-sm block">
                          {method === "COD" ? "Cash on Delivery" : "Pay Online"}
                        </span>
                        {isDisabled && (
                          <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 block">
                            {codDisabledReason}
                          </span>
                        )}
                      </div>
                      {effectivePaymentMethod === method && (
                        <div className="w-4 h-4 rounded-full border-4 border-[#E23744] shrink-0"></div>
                      )}
                    </button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>

          <button
            onClick={() => handlePlaceOrder()}
            disabled={!canCheckout}
            className={`flex-1 min-w-0 rounded-xl py-3 sm:py-3.5 px-3 sm:px-4 font-bold text-sm sm:text-base flex items-center justify-between transition-transform shadow-lg ${canCheckout
              ? "bg-green-600 hover:bg-green-700 text-white shadow-green-600/20 active:scale-[0.98] cursor-pointer"
              : "bg-gray-300 dark:bg-zinc-800 text-gray-500 dark:text-zinc-500 cursor-not-allowed shadow-none"
              }`}
          >
            <div className="flex flex-col items-start leading-tight min-w-0 pr-1">
              <span className="text-xs sm:text-base truncate">
                {canCheckout
                  ? deliveryMode === "schedule" && selectedSchedule
                    ? !scheduleAvailability.available
                      ? "Slot Expired - Select New Slot"
                      : effectivePaymentMethod === "COD"
                        ? "Place Scheduled Order"
                        : "Pay & Schedule Order"
                    : effectivePaymentMethod === "COD"
                      ? "Place Order"
                      : "Pay Online"
                  : isRestaurantOffline && deliveryMode !== "schedule"
                    ? "Restaurant is Offline"
                    : "Not deliverable"}
              </span>
            </div>

            {canCheckout && (
              <div className="flex items-center gap-1 shrink-0">
                <span className="text-xs sm:text-sm font-semibold">
                  ₹{grandTotal.toLocaleString("en-IN")}
                </span>

                <FiChevronRight size={16} />
              </div>
            )}
          </button>
        </div>
      </div>

      <CouponModal
        isOpen={showCouponModal}
        onClose={() => setShowCouponModal(false)}
        shopId={targetShopId || id || shopId}
        cartTotal={itemTotal}
        appliedCoupon={appliedCoupon}
        onApplyCoupon={handleApplyCoupon}
        onRemoveCoupon={handleRemoveCoupon}
        onCouponsLoaded={(loaded) => setServerCoupons(loaded)}
      />

      <PaymentFailureModal
        isOpen={showPaymentFailureModal}
        onClose={() => {
          setShowPaymentFailureModal(false);
          setPaymentMethod(isCodAllowed ? "COD" : "Online");
        }}
        totalAmount={grandTotal}
        allowCOD={isCodAllowed}
        codDisabledReason={codDisabledReason}
        onPayWithCOD={() => {
          setShowPaymentFailureModal(false);
          setPaymentMethod("COD");
          handlePlaceOrder("COD");
        }}
        onRetryOnline={() => {
          setShowPaymentFailureModal(false);
          setPaymentMethod("Online");
          handlePlaceOrder("Online");
        }}
        isProcessing={isPlacingOrder}
      />
    </div>
  );
};

export default Cart;
