import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  FiMinus,
  FiPlus,
  FiArrowLeft,
  FiTrash2,
  FiShoppingBag,
  FiChevronRight,
  FiMapPin,
  FiTag,
  FiEdit3,
  FiInfo,
  FiHeart,
  FiAward,
  FiPercent,
} from "react-icons/fi";
import { RxCross1 } from "react-icons/rx";
import { IoIosArrowUp, IoIosArrowDown } from "react-icons/io";
import { TbEdit } from "react-icons/tb";
import { addToCart, clearAllCart, removeFromCart, setShopSchedule, clearShopSchedule } from "../redux/cartSlice";
import axios from "axios";
import { glassToast, serverUrl } from "../config";
import { addMyOrder, updateItemInMyCityStock } from "../redux/userSlice";
import { FaStar, FaCrown } from "react-icons/fa6";
import DeliveryModeCard from "./DeliveryModeCard";
import CouponModal from "./CouponModal";
import PaymentFailureModal from "./PaymentFailureModal";
import {
  calculateCouponDiscount,
  normalizeCoupons,
  getMostValuableCoupon,
  getNearUnlockCoupon,
} from "../utils/dummyCoupons";
import { isScheduleSlotAvailable, getShopTimingInfo } from "../utils/scheduleHelper";
import { evaluateShopGoldBenefits } from "../utils/goldMembership";

const VegIcon = () => (
  <div className="w-3.5 h-3.5 border border-[#24963F] flex items-center justify-center rounded-[2px] shrink-0 mt-0.5">
    <div className="w-1.5 h-1.5 bg-[#24963F] rounded-full"></div>
  </div>
);

const MultiCart = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [paymentMethod, setPaymentMethod] = useState("COD");
  const [tipAmount, setTipAmount] = useState(0);
  const [showCustomTip, setShowCustomTip] = useState(false);
  const [customTipValue, setCustomTipValue] = useState("");
  const [cookingInstruction, setCookingInstruction] = useState("");
  const [addresses, setAddresses] = useState([]);
  const [selectedAddress, setSelectedAddress] = useState(null);
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [showAppliedTerms, setShowAppliedTerms] = useState(false);
  const [showCouponModal, setShowCouponModal] = useState(false);
  const [showAddressList, setShowAddressList] = useState(false);
  const [showBill, setShowBill] = useState(false);
  const [showPaymentMenu, setShowPaymentMenu] = useState(false);
  const [showPaymentFailureModal, setShowPaymentFailureModal] = useState(false);
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const addressContainerRef = useRef(null);
  const mobileAddressContainerRef = useRef(null);
  const billRef = useRef(null);
  const paymentMenuRef = useRef(null);
  const allCarts = useSelector((state) => state.cart.carts);
  const { userData, itemsInMyCity, shopInMyCity, platformSettings } = useSelector((state) => state.user);
  const activeCarts = Object.entries(allCarts || {}).filter(
    ([, cart]) => cart.items && Object.keys(cart.items).length > 0,
  );
  const isPlatformCodEnabled = platformSettings?.isCodEnabled !== false;
  const shopsWithCodDisabled = activeCarts
    .map(([shopId, cart]) => {
      const liveShop = shopInMyCity?.find((s) => s._id === shopId) || cart?.shop;
      return liveShop;
    })
    .filter((s) => s && s.isCodEnabled === false);
  const isCodAllowed = isPlatformCodEnabled && shopsWithCodDisabled.length === 0;
  const codDisabledReason = !isPlatformCodEnabled
    ? "Cash on delivery not available right now."
    : shopsWithCodDisabled.length > 0
      ? `Cash on Delivery is turned off for ${shopsWithCodDisabled.map((s) => s.name).join(", ")}.`
      : "";
  const effectivePaymentMethod =
    paymentMethod === "COD" && !isCodAllowed ? "Online" : paymentMethod;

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

  const handleIncrementCartItem = (cartItem, shopId) => {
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
    dispatch(addToCart({ item: cartItem, shop: cartItem.shop, shopId }));
  };

  const [selectedSchedule, setSelectedSchedule] = useState(() => {
    try {
      const scheduledCart = Object.entries(allCarts || {}).find(([, c]) => c.schedule);
      if (scheduledCart && scheduledCart[1]?.schedule) {
        return scheduledCart[1].schedule;
      }
      for (const [sId] of Object.entries(allCarts || {})) {
        const saved = sessionStorage.getItem(`selectedSchedule_${sId}`);
        if (saved) return JSON.parse(saved);
      }
      return null;
    } catch {
      return null;
    }
  });

  const [deliveryMode, setDeliveryMode] = useState(() => {
    try {
      const scheduledCart = Object.entries(allCarts || {}).find(
        ([, c]) => c.schedule || c.deliveryMode === "schedule"
      );
      if (scheduledCart) return "schedule";
      for (const [sId] of Object.entries(allCarts || {})) {
        const saved = sessionStorage.getItem(`selectedSchedule_${sId}`);
        const savedMode = sessionStorage.getItem(`deliveryMode_${sId}`);
        if (saved || savedMode === "schedule") return "schedule";
      }
      return "now";
    } catch {
      return "now";
    }
  });

  useEffect(() => {
    if (activeCarts.length === 0) return;

    const timer = setTimeout(() => {
      const scheduledCart = activeCarts.find(([, c]) => c.schedule);
      if (scheduledCart && scheduledCart[1]?.schedule) {
        setSelectedSchedule(scheduledCart[1].schedule);
        setDeliveryMode("schedule");
        return;
      }

      for (const [sId] of activeCarts) {
        try {
          const saved = sessionStorage.getItem(`selectedSchedule_${sId}`);
          const savedMode = sessionStorage.getItem(`deliveryMode_${sId}`);
          if (saved) {
            const parsed = JSON.parse(saved);
            setSelectedSchedule(parsed);
            setDeliveryMode("schedule");
            dispatch(setShopSchedule({ shopId: sId, schedule: parsed }));
            break;
          } else if (savedMode === "schedule") {
            setDeliveryMode("schedule");
            break;
          }
        } catch (error) {
          console.debug("Session storage schedule parse error:", error);
        }
      }
    }, 0);

    return () => clearTimeout(timer);
  }, [activeCarts, dispatch]);

  const handleDeliveryModeChange = (mode) => {
    setDeliveryMode(mode);
    activeCarts.forEach(([sId]) => {
      sessionStorage.setItem(`deliveryMode_${sId}`, mode);
      if (mode === "now") {
        sessionStorage.removeItem(`selectedSchedule_${sId}`);
        dispatch(clearShopSchedule(sId));
      }
    });
    if (mode === "now") {
      setSelectedSchedule(null);
    }
  };

  const handleSelectSchedule = (slotInfo) => {
    setSelectedSchedule(slotInfo);
    setDeliveryMode("schedule");
    activeCarts.forEach(([sId]) => {
      if (slotInfo) {
        sessionStorage.setItem(`selectedSchedule_${sId}`, JSON.stringify(slotInfo));
        sessionStorage.setItem(`deliveryMode_${sId}`, "schedule");
        dispatch(setShopSchedule({ shopId: sId, schedule: slotInfo }));
      } else {
        sessionStorage.removeItem(`selectedSchedule_${sId}`);
        sessionStorage.setItem(`deliveryMode_${sId}`, "now");
        dispatch(clearShopSchedule(sId));
      }
    });
  };

  const scheduleAvailability = useMemo(() => {
    if (deliveryMode !== "schedule" || !selectedSchedule) return { available: true };
    return isScheduleSlotAvailable({
      selectedSchedule,
      openTime: activeCarts[0]?.[1]?.shop?.openTime || "09:00",
      closeTime: activeCarts[0]?.[1]?.shop?.closeTime || "22:00",
      minLeadMinutes: 60,
    });
  }, [deliveryMode, selectedSchedule, activeCarts]);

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

  const handleDeleteAddress = async (e, addressId) => {
    e.stopPropagation();
    try {
      const { data } = await axios.delete(`${serverUrl}/api/delivery-address/${addressId}`, {
        withCredentials: true
      });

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

  const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  const getShopDistance = useCallback((shop) => {
    let addressLat = selectedAddress?.latitude != null ? Number(selectedAddress.latitude) : null;
    let addressLng = selectedAddress?.longitude != null ? Number(selectedAddress.longitude) : null;

    if (!Number.isFinite(addressLat) || !Number.isFinite(addressLng)) {
      try {
        const saved = localStorage.getItem("selectedLocation");
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed.latitude != null && parsed.longitude != null) {
            addressLat = Number(parsed.latitude);
            addressLng = Number(parsed.longitude);
          }
        }
      } catch {
        addressLat = null;
      }
    }

    const shopLat = Number(shop?.location?.latitude ?? shop?.location?.lat);
    const shopLng = Number(shop?.location?.longitude ?? shop?.location?.lng);

    if (
      !Number.isFinite(addressLat) ||
      !Number.isFinite(addressLng) ||
      !Number.isFinite(shopLat) ||
      !Number.isFinite(shopLng)
    ) {
      return null;
    }

    return calculateDistance(addressLat, addressLng, shopLat, shopLng);
  }, [selectedAddress]);

  const deliveryStatus = activeCarts.map(([shopId, cart]) => {
    const distance = getShopDistance(cart.shop);
    const timing = getShopTimingInfo(cart.shop);
    const isOpen = timing.isCurrentlyOpen;
    return {
      shopId,
      distance,
      timing,
      isOpen,
      available: distance !== null && distance <= 7 && (deliveryMode === "schedule" || isOpen),
    };
  });

  const allShopsDeliverable =
    deliveryStatus.length > 0 && deliveryStatus.every((shop) => shop.available);

  const { globalItemTotal, globalGstTotal, globalPackingFeeTotal, orderItems, activeShopIdsParam, shopSubtotalsMap } = useMemo(() => {
    let itemTotal = 0;
    let gstTotal = 0;
    let packingFeeTotal = 0;
    const items = [];
    const shopIdsList = [];
    const subtotals = {};

    activeCarts.forEach(([shopId, cart]) => {
      shopIdsList.push(shopId);
      const liveShop = shopInMyCity?.find((s) => s._id === shopId) || cart?.shop;
      let shopSubtotal = 0;
      Object.values(cart.items || {}).forEach((cartItem) => {
        const live =
          itemsInMyCity?.find((it) => it._id?.toString() === cartItem?._id?.toString()) ||
          liveShop?.items?.find((it) => it._id?.toString() === cartItem?._id?.toString());
        const item = live
          ? {
            ...cartItem,
            price: live.price ?? cartItem.price,
            gst: live.gst ?? cartItem.gst,
            hasPackingFee: Boolean(live.hasPackingFee),
            packingFee: live.packingFee ?? cartItem.packingFee,
          }
          : cartItem;
        const lineTotal = (Number(item.price) || 0) * (Number(item.quantity) || 0);
        shopSubtotal += lineTotal;
        itemTotal += lineTotal;
        gstTotal += (lineTotal * (Number(item.gst) || 0)) / 100;
        const perUnitPacking = item.hasPackingFee
          ? Number(item.packingFee) > 0
            ? Number(item.packingFee)
            : 10
          : 0;
        packingFeeTotal += perUnitPacking * (Number(item.quantity) || 0);

        items.push({
          _id: item._id,
          shop: shopId,
          name: item.name,
          image: item.image,
          price: item.price,
          quantity: item.quantity,
        });
      });
      subtotals[shopId] = shopSubtotal;
    });

    return {
      globalItemTotal: itemTotal,
      globalGstTotal: gstTotal,
      globalPackingFeeTotal: packingFeeTotal,
      orderItems: items,
      activeShopIdsParam: shopIdsList.join(","),
      shopSubtotalsMap: subtotals,
    };
  }, [activeCarts, itemsInMyCity, shopInMyCity]);

  const serializedShopSubtotals = useMemo(
    () => JSON.stringify(shopSubtotalsMap),
    [shopSubtotalsMap]
  );

  const [serverCoupons, setServerCoupons] = useState([]);

  useEffect(() => {
    let ignore = false;
    const fetchCoupons = async () => {
      try {
        const { data } = await axios.get(`${serverUrl}/api/coupon/available`, {
          params: {
            cartTotal: globalItemTotal || 0,
            shopIds: activeShopIdsParam,
            shopSubtotals: serializedShopSubtotals,
          },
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
  }, [globalItemTotal, activeShopIdsParam, serializedShopSubtotals]);

  const availableCoupons = useMemo(() => {
    return normalizeCoupons(serverCoupons);
  }, [serverCoupons]);

  const mostValuableCoupon = useMemo(() => {
    return getMostValuableCoupon(availableCoupons, globalItemTotal, shopSubtotalsMap);
  }, [availableCoupons, globalItemTotal, shopSubtotalsMap]);

  const nearUnlockCoupon = useMemo(() => {
    return getNearUnlockCoupon(availableCoupons, globalItemTotal, 200, shopSubtotalsMap);
  }, [availableCoupons, globalItemTotal, shopSubtotalsMap]);

  const couponDiscount = calculateCouponDiscount(appliedCoupon, globalItemTotal, shopSubtotalsMap);

  const handleApplyCoupon = (coupon, discountAmount) => {
    setAppliedCoupon(coupon);
    setShowAppliedTerms(false);
    const saving = discountAmount || calculateCouponDiscount(coupon, globalItemTotal);
    glassToast(`🎉 "${coupon.code}" applied! You saved ₹${saving}!`, "success");
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setShowAppliedTerms(false);
    glassToast("Coupon removed.", "info");
  };

  const platformFee = 8 * activeCarts.length;
  const goldSummary = useMemo(() => {
    let effectiveDeliveryFee = 0;
    let baseDeliveryFee = 0;
    let goldDeliverySaved = 0;
    let goldDiscount = 0;
    let potentialTotalSaving = 0;
    let userGoldActive = false;
    let goldEnabled = true;

    activeCarts.forEach(([sId, c]) => {
      const liveShop = shopInMyCity?.find((s) => s._id === sId) || c?.shop;
      const distKm = getShopDistance(liveShop) ?? 0;
      const subtotal = shopSubtotalsMap[sId] || 0;
      const perks = evaluateShopGoldBenefits({
        user: userData,
        shop: liveShop,
        subtotal,
        distanceKm: distKm,
        goldConfig: platformSettings?.goldConfig,
      });
      goldEnabled = perks.goldEnabled;
      userGoldActive = perks.userGoldActive;
      baseDeliveryFee += perks.baseDeliveryFee;
      effectiveDeliveryFee += perks.effectiveDeliveryFee;
      goldDeliverySaved += perks.goldDeliverySaved;
      goldDiscount += perks.goldDiscount;
      potentialTotalSaving += perks.potentialTotalSaving;
    });

    return {
      goldEnabled,
      userGoldActive,
      baseDeliveryFee,
      effectiveDeliveryFee,
      goldDeliverySaved,
      goldDiscount,
      potentialTotalSaving,
    };
  }, [activeCarts, shopInMyCity, shopSubtotalsMap, userData, platformSettings?.goldConfig, getShopDistance]);

  const deliveryFee = goldSummary.effectiveDeliveryFee;
  const goldDiscount = goldSummary.goldDiscount;

  const grandTotal = Math.max(
    0,
    Math.round(
      globalItemTotal +
      platformFee +
      globalGstTotal +
      globalPackingFeeTotal +
      deliveryFee +
      tipAmount -
      couponDiscount -
      goldDiscount,
    ),
  );

  if (activeCarts.length === 0) {
    return (
      <div className="min-h-screen bg-[#f8f8f8] dark:bg-[black] flex flex-col items-center justify-center p-6 text-center font-sans text-slate-800 dark:text-zinc-100 transition-colors duration-200">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", damping: 20, stiffness: 200 }}
          className="w-32 h-32 bg-white dark:bg-zinc-900 rounded-full shadow-lg flex items-center justify-center text-gray-300 dark:text-zinc-600 mb-6 border border-gray-100 dark:border-zinc-800">
          <FiShoppingBag size={50} />
        </motion.div>
        <h2 className="text-2xl font-black text-gray-900 dark:text-white mb-2">
          Your cart is empty
        </h2>
        <p className="text-gray-500 dark:text-zinc-400 mb-8 max-w-[280px]">
          Good food is always cooking! Go ahead, order some yummy items from the
          menu.
        </p>
        <button
          onClick={() => navigate("/")}
          className="bg-[#E23744] text-white px-8 py-3.5 rounded-xl font-bold shadow-lg shadow-red-500/30 active:scale-95 transition-all cursor-pointer">
          Browse Restaurants
        </button>
      </div>
    );
  }

  const handlePlaceOrder = async (overrideMethod) => {
    const requestedMethod =
      typeof overrideMethod === "string" ? overrideMethod : effectivePaymentMethod;
    if (requestedMethod === "COD" && !isCodAllowed) {
      glassToast(codDisabledReason || "Cash on Delivery is currently disabled.", "error");
      return;
    }
    const activePaymentMethod = requestedMethod;
    try {
      setIsPlacingOrder(true);
      if (!selectedAddress) {
        glassToast("Please select a delivery address.", "error");
        navigate("/DeliveryAddressPage");
        return;
      }

      if (!allShopsDeliverable) {
        glassToast(
          "One or more restaurants are outside the delivery area.",
          "error",
        );
        return;
      }
      if (deliveryMode === "schedule") {
        if (!selectedSchedule) {
          glassToast(
            "Please choose a delivery time slot for your scheduled order.",
            "error",
          );
          return;
        }

        const availability = isScheduleSlotAvailable({
          selectedSchedule,
          openTime: activeCarts[0]?.[1]?.shop?.openTime || "09:00",
          closeTime: activeCarts[0]?.[1]?.shop?.closeTime || "22:00",
          minLeadMinutes: 60,
        });

        if (!availability.available) {
          glassToast(availability.reason, "error");
          return;
        }
      }
      const payload = {
        cartItems: orderItems,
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
          ? `Scheduled multi-restaurant delivery on ${selectedSchedule.dateLabel} (${selectedSchedule.timeSlot})`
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
        activeCarts.forEach(([sId]) => {
          sessionStorage.removeItem(`selectedSchedule_${sId}`);
          sessionStorage.removeItem(`deliveryMode_${sId}`);
          dispatch(clearShopSchedule(sId));
        });
        dispatch(clearAllCart());
        dispatch(addMyOrder(data.order));
        glassToast("Order placed successfully!", "success");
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
        glassToast("Razorpay failed to load. Please refresh the page.", "error",);
        return;
      }

      let paymentCompleted = false;
      let orderHandled = false;

      const markPaymentFailed = async () => {
        if (orderHandled || paymentCompleted) return;
        orderHandled = true;
        try {
          await axios.post(`${serverUrl}/api/order/payment-failed`, { orderId: data.order._id, }, { withCredentials: true, });
        } catch (error) {
          console.error("Payment failed API error:", error);
        }
        setShowPaymentFailureModal(true);
      };

      const options = {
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
        theme: { color: "#00a63e" },
        handler: async function (response) {
          paymentCompleted = true;
          try {
            const verifyResponse = await axios.post(`${serverUrl}/api/order/verify-payment`, {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              orderId: data.order._id,
            }, {
              withCredentials: true,
            },
            );
            if (verifyResponse.data.success) {
              orderHandled = true;
              if (
                Array.isArray(verifyResponse.data.updatedStockItems) &&
                verifyResponse.data.updatedStockItems.length > 0
              ) {
                dispatch(updateItemInMyCityStock(verifyResponse.data.updatedStockItems));
              }
              const verifiedOrder = verifyResponse.data.order;
              activeCarts.forEach(([sId]) => {
                sessionStorage.removeItem(`selectedSchedule_${sId}`);
                sessionStorage.removeItem(`deliveryMode_${sId}`);
                dispatch(clearShopSchedule(sId));
              });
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
            console.error("Payment verification error:", error);
            glassToast(
              error.response?.data?.message || "Payment verification failed.",
              "error",
            );
            paymentCompleted = false;
            await markPaymentFailed();
          }
        },
        modal: {
          ondismiss: async function () {
            if (!paymentCompleted) {
              await markPaymentFailed();
            }
          },
        },
      };

      const razorpay = new window.Razorpay(options);
      razorpay.on("payment.failed", async function (response) {
        console.error("Razorpay payment failed:", response);
        await markPaymentFailed();
      });
      razorpay.open();
    } catch (error) {
      console.error("Place order error:", error);
      glassToast(error.response?.data?.message || "Failed to place order.", "error");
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
      className="bg-white dark:bg-zinc-900 rounded-2xl sm:rounded-3xl p-4 sm:p-5 shadow-sm border border-gray-100 dark:border-zinc-800 transition-colors"
    >
      {!showAddressList ? (
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 sm:gap-3 min-w-0">
            <div className="bg-[#f4f4f5] dark:bg-zinc-800 p-2 rounded-xl text-[#E23744] mt-0.5 shrink-0">
              <FiMapPin size={20} />
            </div>
            <div className="min-w-0">
              <h3 className="font-extrabold text-gray-900 dark:text-white text-sm sm:text-base flex items-center gap-2">
                Delivering to {selectedAddress?.addressType || "Home"}
              </h3>
              {selectedAddress ? (
                <>
                  <p className="text-gray-500 dark:text-zinc-400 text-xs sm:text-sm mt-0.5 line-clamp-2 font-medium">
                    {selectedAddress.flatNo}, {selectedAddress.streetArea}
                  </p>
                  <p className="text-gray-400 dark:text-zinc-500 text-[11px] sm:text-xs mt-1">
                    {selectedAddress.receiverName} • {selectedAddress.mobileNumber}
                  </p>

                  <div className="mt-2">
                    {allShopsDeliverable ? (
                      <p className="text-[11px] font-bold text-green-600 dark:text-green-400 flex items-center gap-1 bg-green-50 dark:bg-green-950/40 border border-green-200 dark:border-green-900/50 px-2 py-1 rounded-md inline-flex">
                        <span className="w-1.5 h-1.5 rounded-full bg-green-500"></span>
                        Delivery available for all restaurants
                      </p>
                    ) : (
                      <p className="text-[11px] font-bold text-red-500 dark:text-red-400 flex items-center gap-1 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 px-2 py-1 rounded-md inline-flex">
                        <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
                        One or more restaurants are outside delivery range
                      </p>
                    )}
                  </div>
                </>
              ) : (
                <p className="text-gray-500 dark:text-zinc-400 text-xs sm:text-sm mt-1">
                  No Address Selected
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
            {selectedAddress?._id && (
              <button
                type="button"
                onClick={() => navigate(`/DeliveryAddressPage/${selectedAddress._id}`)}
                className="text-gray-700 dark:text-zinc-300 font-bold text-xs sm:text-sm bg-gray-100 dark:bg-zinc-800 px-3 py-1.5 rounded-lg active:scale-95 transition-all cursor-pointer border border-gray-200 dark:border-zinc-700 hover:bg-gray-200 dark:hover:bg-zinc-700 shadow-xs flex items-center gap-1"
                title="Edit Address"
              >
                <TbEdit size={14} className="text-[#E23744]" />
                <span>Edit</span>
              </button>
            )}
            <button
              onClick={() => setShowAddressList(true)}
              className="text-[#E23744] font-bold text-xs sm:text-sm border-2 border-dotted border-[#E23744]/40 bg-red-50 dark:bg-red-950/40 px-3 py-1.5 rounded-lg active:scale-95 transition-transform cursor-pointer"
            >
              Change
            </button>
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
              className="text-gray-400 dark:text-zinc-500 p-1 hover:bg-gray-100 dark:hover:bg-zinc-800 rounded-full cursor-pointer"
            >
              <RxCross1 size={20} className="text-gray-500 dark:text-zinc-400" />
            </button>
          </div>

          <div className="space-y-3 max-h-[400px] overflow-y-auto scrollbar-hide">
            {addresses.map((address) => (
              <div
                key={address._id}
                className={`relative flex items-start justify-between p-3.5 rounded-xl border transition-colors cursor-pointer ${selectedAddress?._id === address._id
                  ? "border-[#E23744] bg-red-50/30 dark:bg-red-950/20"
                  : "border-gray-200 dark:border-zinc-800 hover:border-gray-300 dark:hover:border-zinc-700 bg-white dark:bg-zinc-900"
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
                      : "text-gray-400 dark:text-zinc-500"
                      }`}
                    size={18}
                  />
                  <div className="flex-1 pr-2">
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-gray-900 dark:text-white text-sm">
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
                    className="px-2.5 py-1.5 text-xs font-bold text-[#E23744] bg-red-50 dark:bg-red-950/40 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/40 active:scale-95 transition-all cursor-pointer"
                    title="Edit Address"
                  >
                    <TbEdit size={18} />
                  </button>

                  <button
                    type="button"
                    onClick={(e) => handleDeleteAddress(e, address._id)}
                    className="px-2.5 py-1.5 text-xs font-bold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/40 active:scale-95 transition-all cursor-pointer"
                    title="Delete Address"
                  >
                    <FiTrash2 size={18} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <button
            onClick={() => navigate("/DeliveryAddressPage")}
            className="w-full py-3 mt-2 border-2 border-dotted border-orange-300 dark:border-orange-500/30 text-orange-600 dark:text-orange-400 bg-orange-50/30 dark:bg-orange-950/20 rounded-xl font-bold text-sm hover:bg-orange-50 dark:hover:bg-orange-900/30 transition-colors cursor-pointer"
          >
            + Add New Address
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#f4f4f5] dark:bg-[black] pb-28 lg:pb-16 font-sans text-gray-800 dark:text-zinc-200 selection:bg-red-100 dark:selection:bg-red-950 transition-colors duration-200">
      <header className="sticky top-0 z-50 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md shadow-sm border-b border-gray-100 dark:border-zinc-800 px-3.5 sm:px-6 py-2.5 sm:py-3.5 flex items-center justify-between transition-colors">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <button
            onClick={() => navigate(-1)}
            className="p-1.5 -ml-1 rounded-full hover:bg-gray-100 dark:hover:bg-zinc-800 active:scale-90 transition-transform cursor-pointer shrink-0"
          >
            <FiArrowLeft size={22} className="text-gray-800 dark:text-zinc-200" />
          </button>
          <div className="flex flex-col min-w-0">
            <h1 className="font-extrabold text-base sm:text-xl text-gray-900 dark:text-white leading-tight truncate">
              Multi-Restaurant Checkout
            </h1>
            <p className="text-[11px] sm:text-xs text-gray-500 dark:text-zinc-400 font-medium mt-0.5 flex items-center gap-1.5 truncate">
              <span className="w-1.5 h-1.5 rounded-full bg-[#E23744] shrink-0"></span>
              <span>{activeCarts.length} Restaurants • {orderItems.length} Items</span>
            </p>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-3.5 sm:px-6 py-4 sm:py-6 lg:py-1">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-start">
          <div className="hidden lg:block lg:col-span-5 xl:col-span-5 space-y-4 sm:space-y-5 lg:sticky lg:top-19">
            {activeCarts.length > 0 && (
              <DeliveryModeCard
                shop={activeCarts[0][1]?.shop}
                deliveryMode={deliveryMode}
                setDeliveryMode={handleDeliveryModeChange}
                selectedSchedule={selectedSchedule}
                setSelectedSchedule={handleSelectSchedule}
              />
            )}

            {renderAddressCard(addressContainerRef)}

            <div className="flex bg-amber-50/80 dark:bg-zinc-900/80 border border-amber-200/70 dark:border-zinc-800 rounded-2xl p-4 gap-3 items-start shadow-xs">
              <FiInfo className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" size={18} />
              <div>
                <h4 className="font-bold text-gray-900 dark:text-zinc-200 text-xs mb-1">
                  Review your order and address details to avoid cancellations
                </h4>
                <p className="text-gray-500 dark:text-zinc-400 text-[11px] leading-relaxed">
                  <span className="text-[#E23744] font-semibold">Note:</span> If you
                  choose to cancel, you can do it within 60 seconds after placing
                  order. A 100% cancellation fee will be applicable afterwards.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 xl:col-span-7 space-y-4 sm:space-y-5">
            {activeCarts.map(([shopId, cart]) => {
              const shopDistance = getShopDistance(cart.shop);
              const shopDeliveryAvailable = shopDistance !== null && shopDistance <= 7;
              const shopItems = Object.values(cart.items);
              const shopSubtotal = shopItems.reduce(
                (sum, item) => sum + item.price * item.quantity, 0)

              return (
                <div
                  key={shopId}
                  className="bg-white dark:bg-zinc-900 rounded-2xl p-4 shadow-sm border border-gray-100 dark:border-zinc-800 transition-colors">
                  <div className="flex items-start justify-between gap-2.5 sm:gap-3 border-b border-dashed border-gray-200 dark:border-zinc-800 pb-3.5 sm:pb-4 mb-3.5 sm:mb-4">
                    <div className="flex gap-2.5 sm:gap-3 min-w-0">
                      <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-xl overflow-hidden shrink-0 border border-gray-100 dark:border-zinc-800 bg-gray-50 dark:bg-zinc-800 shadow-sm">
                        <img
                          src={cart.shop.image}
                          alt={cart.shop.name}
                          className="w-full h-full object-cover" />
                      </div>

                      <div className="flex flex-col min-w-0">
                        <h3 className="font-extrabold text-gray-900 dark:text-white text-sm sm:text-base leading-tight truncate">
                          {cart.shop?.name || "Restaurant"}
                        </h3>

                        <div className="mt-1">
                          {shopDistance !== null ? (
                            <p className={`text-[10px] sm:text-[11px] font-bold ${shopDeliveryAvailable ? "text-green-600 dark:text-green-400" : "text-red-500 dark:text-red-400"}`}>
                              {shopDistance.toFixed(1)} km away{" "}
                              {!shopDeliveryAvailable && "• Too far to deliver"}
                            </p>
                          ) : (
                            <p className="text-[10px] text-gray-400 dark:text-zinc-500">
                              Select address to see distance
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 mt-1 sm:mt-1.5">
                          <div className="flex items-center gap-1 bg-[#24963F] text-white px-1.5 py-0.5 rounded text-[9px] sm:text-[10px] font-bold shadow-sm">
                            {cart?.shop?.rating || "4.2"}{" "}
                            <FaStar size={9} className="mb-[1px]" />
                          </div>
                          <span className="text-gray-500 dark:text-zinc-400 text-[10px] sm:text-[11px] font-medium truncate">
                            ({cart?.shop?.totalReviews >= 1000
                              ? `${(cart?.shop.totalReviews / 1000).toFixed(1)}k`
                              : cart?.shop?.totalReviews || "1k+"}{" "}
                            reviews)
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => navigate(`/menu/${shopId}`)}
                      className="shrink-0 mt-0.5 text-[#E23744] font-bold text-[11px] sm:text-xs border border-dashed border-[#E23744] bg-red-50 dark:bg-red-950/40 px-2.5 sm:px-3 py-1.5 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/40 active:scale-95 transition-all cursor-pointer">
                      + Add more
                    </button>
                  </div>

                  <div className="space-y-4 sm:space-y-5">
                    <AnimatePresence>
                      {shopItems.map((item) => {
                        const { hasDailyLimit, remaining, isOutOfStock } = getLiveItemStock(item);
                        const reachedMax = hasDailyLimit && Number(item.quantity || 0) >= remaining;
                        return (
                          <motion.div
                            key={item._id}
                            layout
                            className="flex flex-col gap-2">
                            <div className="flex items-start justify-between gap-2.5 sm:gap-3">
                              <div className="flex items-start gap-2 sm:gap-2.5 flex-1 min-w-0">
                                {item.image && (
                                  <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-lg overflow-hidden shrink-0 border border-gray-100 dark:border-zinc-800 bg-gray-50 dark:bg-zinc-800">
                                    <img
                                      src={item.image}
                                      alt={item.name}
                                      className="w-full h-full object-cover" />
                                  </div>
                                )}
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-1 mt-0.5 sm:mt-1">
                                    <VegIcon size={10} />
                                    <h4 className="font-semibold text-gray-800 dark:text-zinc-100 text-xs sm:text-sm leading-snug truncate">
                                      {item.name}
                                    </h4>
                                  </div>
                                  {item.addons && (
                                    <p className="text-gray-400 dark:text-zinc-500 text-[11px] sm:text-xs mt-1 truncate">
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
                                </div>
                              </div>

                              <div className="flex flex-col items-end gap-1.5 sm:gap-2 shrink-0">
                                <div className="flex items-center bg-[#FFF1F2] dark:bg-red-950/40 border border-[#F43F5E] dark:border-red-900/50 rounded-lg overflow-hidden shadow-sm h-7 sm:h-8">
                                  <button
                                    onClick={() =>
                                      dispatch(removeFromCart({ shopId, itemId: item._id }))}
                                    className="w-7 sm:w-8 h-full flex items-center justify-center text-[#E23744] active:bg-red-100 dark:active:bg-red-900/40 transition-colors">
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
                                    onClick={() => handleIncrementCartItem(item, shopId)}
                                    disabled={isOutOfStock || reachedMax}
                                    className={`w-7 sm:w-8 h-full flex items-center justify-center transition-colors ${isOutOfStock || reachedMax
                                      ? "text-gray-300 dark:text-zinc-600 cursor-not-allowed"
                                      : "text-[#E23744] active:bg-red-100 dark:active:bg-red-900/40 cursor-pointer"
                                      }`}>
                                    <FiPlus size={13} />
                                  </button>
                                </div>
                                <p className="font-bold text-xs sm:text-sm text-gray-800 dark:text-zinc-100">
                                  ₹
                                  {(item.price * item.quantity).toLocaleString(
                                    "en-IN",
                                  )}
                                </p>
                              </div>
                            </div>
                            <div className="mt-3 flex justify-between items-center text-xs font-bold text-gray-500 dark:text-zinc-400">
                              <span>Shop Subtotal</span>
                              <span>₹{shopSubtotal.toLocaleString("en-IN")}</span>
                            </div>
                            <div className="border-b border-gray-100 dark:border-zinc-800 border-dashed mt-2"></div>
                          </motion.div>
                        );
                      })}
                    </AnimatePresence>
                  </div>
                </div>
              );
            })}

            <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 shadow-sm border border-gray-100 dark:border-zinc-800 transition-colors">
              <div className="flex items-start gap-3">
                <FiEdit3 className="text-gray-400 dark:text-zinc-500 mt-1" size={18} />
                <div className="flex-1">
                  <input
                    type="text"
                    value={cookingInstruction}
                    onChange={(e) => setCookingInstruction(e.target.value)}
                    placeholder="Add cooking instructions for all restaurants"
                    className="w-full bg-transparent text-sm text-gray-800 dark:text-zinc-100 placeholder-gray-400 dark:placeholder-zinc-500 focus:outline-none" />
                  <div className="h-[1px] w-full bg-gray-200 dark:bg-zinc-800 mt-2 transition-colors focus-within:bg-[#E23744]"></div>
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

            {activeCarts.length > 0 && (
              <div className="block lg:hidden">
                <DeliveryModeCard
                  shop={activeCarts[0][1]?.shop}
                  deliveryMode={deliveryMode}
                  setDeliveryMode={handleDeliveryModeChange}
                  selectedSchedule={selectedSchedule}
                  setSelectedSchedule={handleSelectSchedule}
                />
              </div>
            )}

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

            <div className="bg-white dark:bg-zinc-900 rounded-2xl sm:rounded-3xl p-4 sm:p-5 shadow-sm border border-gray-100 dark:border-zinc-800 transition-colors"
              ref={billRef}>
              {goldSummary.goldEnabled && (
                <div className="mb-4 pb-4 border-b border-gray-100 dark:border-zinc-800">
                  {goldSummary.userGoldActive ? (
                    goldSummary.goldDeliverySaved > 0 || goldDiscount > 0 ? (
                      <div className="rounded-2xl bg-gradient-to-r from-amber-50 via-yellow-50/90 to-amber-100/80 dark:from-zinc-950 dark:via-[#1f1607] dark:to-zinc-950 border border-amber-300 dark:border-amber-400/50 p-3.5 text-amber-950 dark:text-amber-100 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FaCrown className="text-amber-600 dark:text-amber-400 shrink-0" size={16} />
                          <div className="min-w-0">
                            <p className="text-xs font-black text-amber-900 dark:text-amber-300 uppercase tracking-wider">
                              Vingo Gold Applied
                            </p>
                            <p className="text-[11px] text-amber-800/90 dark:text-zinc-300 truncate">
                              Saved ₹{goldSummary.goldDeliverySaved} delivery + ₹{goldDiscount} extra Gold off
                            </p>
                          </div>
                        </div>
                        <span className="px-2.5 py-1 rounded-lg bg-amber-400 text-zinc-950 text-[11px] font-black shrink-0">
                          -₹{goldSummary.goldDeliverySaved + goldDiscount}
                        </span>
                      </div>
                    ) : (
                      <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-300 font-semibold flex items-center gap-2">
                        <FaCrown className="text-amber-500 shrink-0" />
                        <span>
                          Reach ₹{platformSettings?.goldConfig?.minOrderValue ?? 199} per Gold shop (within{" "}
                          {platformSettings?.goldConfig?.maxFreeDeliveryKm ?? 7} km) to unlock free delivery.
                        </span>
                      </div>
                    )
                  ) : (
                    <div
                      onClick={() => navigate("/gold")}
                      className="rounded-2xl bg-gradient-to-r from-amber-50 via-yellow-50/90 to-amber-100/80 dark:from-zinc-950 dark:via-[#1f1607] dark:to-zinc-950 border border-amber-300 dark:border-amber-400/50 p-3.5 text-amber-950 dark:text-amber-100 flex items-center justify-between gap-3 cursor-pointer hover:brightness-98 dark:hover:brightness-110 transition"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FaCrown className="text-amber-600 dark:text-amber-400 shrink-0" size={16} />
                        <p className="text-xs font-black text-amber-900 dark:text-amber-300 truncate">
                          {goldSummary.potentialTotalSaving > 0
                            ? `Save ₹${goldSummary.potentialTotalSaving} with Vingo Gold`
                            : "Unlock Free Delivery & Extra Off with Gold"}
                        </p>
                      </div>
                      <span className="px-3 py-1 rounded-xl bg-amber-400 text-zinc-950 text-[11px] font-black uppercase shrink-0">
                        Join Gold
                      </span>
                    </div>
                  )}
                </div>
              )}
              <button
                onClick={() => setShowBill(!showBill)}
                className="w-full flex items-center justify-between text-left cursor-pointer">
                <span className="font-extrabold text-gray-800 dark:text-zinc-100 text-sm sm:text-base">
                  Bill Details
                </span>

                <div className="flex items-center gap-2">
                  {!showBill && (
                    <span className="font-extrabold text-[#E23744] text-sm sm:text-base">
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
              <AnimatePresence>
                {showBill && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden">
                    <div className="pt-4 space-y-3 text-xs sm:text-sm text-gray-600 dark:text-zinc-400 font-medium">
                      <div className="flex justify-between">
                        <span>Item Total</span>
                        <span className="text-gray-800 dark:text-zinc-200">₹{globalItemTotal.toLocaleString("en-IN")}</span>
                      </div>

                      <div className="flex justify-between">
                        <span className="flex items-center gap-1 cursor-pointer border-b border-dashed border-gray-400 dark:border-zinc-600 truncate max-w-[70%]">
                          Delivery fee
                        </span>
                        {goldSummary.goldDeliverySaved > 0 ? (
                          <span className="flex items-center gap-1.5 shrink-0">
                            <span className="line-through text-gray-400 text-xs">
                              ₹{goldSummary.baseDeliveryFee}
                            </span>
                            <span className="text-amber-600 dark:text-amber-400 font-black">
                              {deliveryFee === 0 ? "FREE • GOLD" : `₹${deliveryFee}`}
                            </span>
                          </span>
                        ) : deliveryFee === 0 ? (
                          <span className="text-blue-600 dark:text-blue-400 font-bold shrink-0">FREE</span>
                        ) : (
                          <span className="text-gray-800 dark:text-zinc-200 shrink-0">₹{deliveryFee}</span>
                        )}
                      </div>
                      <div className="flex justify-between">
                        <span>Platform fee</span>
                        <span className="text-gray-800 dark:text-zinc-200">₹{platformFee}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Food GST</span>
                        <span className="text-gray-800 dark:text-zinc-200">
                          ₹{Math.round(globalGstTotal).toLocaleString("en-IN")}
                        </span>
                      </div>
                      {globalPackingFeeTotal > 0 && (
                        <div className="flex justify-between">
                          <span>Packaging Charges</span>
                          <span className="text-gray-800 dark:text-zinc-200">
                            ₹{Math.round(globalPackingFeeTotal).toLocaleString("en-IN")}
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
                            <FaCrown size={13} className="text-amber-500" /> Gold Extra Discount
                          </span>
                          <span>-₹{goldDiscount}</span>
                        </div>
                      )}
                      <div className="my-2 border-t border-gray-200 dark:border-zinc-800 border-dashed"></div>
                      <div className="flex justify-between items-center pb-1">
                        <span className="font-extrabold text-gray-900 dark:text-white text-base">
                          To Pay
                        </span>
                        <span className="font-extrabold text-[#E23744] text-base sm:text-lg">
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
                  {codDisabledReason} Online payment is active.
                </p>
              )}

              <button
                onClick={() => handlePlaceOrder()}
                disabled={!allShopsDeliverable}
                className={`w-full rounded-2xl py-4 px-5 font-bold text-base flex items-center justify-between transition-all shadow-md ${allShopsDeliverable
                  ? "bg-[#24963F] hover:bg-[#1f8236] text-white shadow-[#24963F]/20 active:scale-[0.99] cursor-pointer"
                  : "bg-gray-200 dark:bg-zinc-800 text-gray-400 dark:text-zinc-500 cursor-not-allowed shadow-none"
                  }`}
              >
                <span>
                  {allShopsDeliverable
                    ? effectivePaymentMethod === "COD"
                      ? "Place Multi-Restaurant Order"
                      : "Pay Online"
                    : "One or more shops closed or not deliverable"}
                </span>
                {allShopsDeliverable && (
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-semibold">
                      ₹{grandTotal.toLocaleString("en-IN")}
                    </span>
                    <FiChevronRight size={18} />
                  </div>
                )}
              </button>
            </div>

            <div className="lg:hidden bg-amber-50/80 dark:bg-zinc-900/80 border border-amber-200/70 dark:border-zinc-800 rounded-2xl p-3.5 sm:p-4 flex gap-3 items-start shadow-xs">
              <FiInfo className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" size={17} />
              <div>
                <h3 className="font-bold text-gray-800 dark:text-zinc-200 text-xs mb-1">
                  Review your order and address details to avoid cancellations
                </h3>
                <p className="text-gray-500 dark:text-zinc-400 text-[11px] leading-relaxed">
                  <span className="text-[#E23744] font-semibold">Note:</span> If you
                  choose to cancel, you can do it within 60 seconds after placing
                  order. A 100% cancellation fee will be applicable afterwards.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-white dark:bg-zinc-900 p-3 sm:p-4 pb-safe shadow-[0_-4px_20px_-10px_rgba(0,0,0,0.15)] border-t border-gray-100 dark:border-zinc-800 rounded-t-2xl transition-colors">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3 relative"
          ref={paymentMenuRef}>
          <div
            onClick={() => setShowPaymentMenu(!showPaymentMenu)}
            className="flex flex-col cursor-pointer bg-gray-50 dark:bg-zinc-800/60 px-3 sm:px-4 py-2 rounded-xl border-2 border-dotted border-green-600 dark:border-green-500 min-w-[95px] sm:min-w-[120px] shrink-0">
            <div className="flex items-center gap-1 text-[10px] font-bold text-gray-500 dark:text-zinc-400 uppercase tracking-wider">
              Pay <span className="hidden xs:inline">Using</span>{" "}
              <IoIosArrowUp className={`transition-transform duration-200 ${showPaymentMenu ? "rotate-180" : ""}`} />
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
                className="absolute bottom-full mb-3 left-0 w-64 bg-white dark:bg-zinc-800 rounded-2xl p-2 shadow-2xl border border-gray-100 dark:border-zinc-700 z-50">
                <div className="p-2 pb-1 border-b border-gray-50 dark:border-zinc-700/60 mb-1">
                  <h3 className="font-bold text-gray-800 dark:text-zinc-100 text-sm">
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
                        ? "text-gray-400 dark:text-zinc-500 cursor-not-allowed opacity-70"
                        : effectivePaymentMethod === method
                          ? "bg-red-50/50 dark:bg-red-950/40 text-[#E23744] cursor-pointer"
                          : "text-gray-700 dark:text-zinc-200 hover:bg-gray-50 dark:hover:bg-zinc-700/50 cursor-pointer"
                        }`}>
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
            disabled={!allShopsDeliverable}
            className={`flex-1 min-w-0 rounded-xl py-3 sm:py-3.5 px-3 sm:px-4 font-bold text-sm sm:text-base flex items-center justify-between transition-transform shadow-lg ${allShopsDeliverable
              ? "bg-[#24963F] hover:bg-[#1f8236] text-white shadow-[#24963F]/20 active:scale-[0.98] cursor-pointer"
              : "bg-gray-300 dark:bg-zinc-800 text-gray-500 dark:text-zinc-600 cursor-not-allowed shadow-none"
              }`}>
            <div className="flex flex-col items-start leading-tight min-w-0 truncate">
              <span className="text-xs sm:text-base truncate">
                {allShopsDeliverable
                  ? deliveryMode === "schedule" && selectedSchedule
                    ? !scheduleAvailability.available
                      ? "Slot Expired - Select New Slot"
                      : effectivePaymentMethod === "COD"
                        ? "Place Scheduled Order"
                        : "Pay & Schedule Order"
                    : effectivePaymentMethod === "COD"
                      ? "Place Order"
                      : "Pay Online"
                  : "Not available for delivery"}
              </span>
            </div>
            {allShopsDeliverable && (
              <div className="flex items-center gap-1 shrink-0 ml-2">
                <span className="text-xs sm:text-sm font-semibold">
                  ₹{grandTotal.toLocaleString("en-IN")}
                </span>
                <FiChevronRight size={18} />
              </div>
            )}
          </button>
        </div>
      </div>

      <CouponModal
        isOpen={showCouponModal}
        onClose={() => setShowCouponModal(false)}
        shopIds={activeShopIdsParam}
        shopSubtotals={shopSubtotalsMap}
        cartTotal={globalItemTotal}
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

export default MultiCart;
