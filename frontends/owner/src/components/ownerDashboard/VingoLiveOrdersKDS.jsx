import { useState, useMemo } from "react";
import { useSelector, useDispatch } from "react-redux";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import {
  FiClock,
  FiCheckCircle,
  FiAlertCircle,
  FiPrinter,
  FiTruck,
  FiPackage,
  FiPhone,
  FiUser,
  FiRefreshCw,
  FiVolume2,
  FiCheck,
  FiXCircle,
  FiSearch,
  FiX,
  FiAlertTriangle,
} from "react-icons/fi";
import { MdSoupKitchen } from "react-icons/md";
import { serverUrl, glassToast, playNotificationSound } from "../../config";
import { updateRealtimeOrderStatus, setMyOrders } from "../../redux/userSlice";

const VingoLiveOrdersKDS = ({ shopData }) => {
  const dispatch = useDispatch();
  const { myOrders } = useSelector((state) => state.user);
  const [activeKdsTab, setActiveKdsTab] = useState("incoming");
  const [updatingOrderId, setUpdatingOrderId] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [kotOrder, setKotOrder] = useState(null);
  const [rejectModalOrder, setRejectModalOrder] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");

  const handleManualRefresh = async () => {
    try {
      setRefreshing(true);
      const res = await axios.get(`${serverUrl}/api/order/my-orders`, {
        withCredentials: true,
      });
      if (res.data) {
        const ordersList = res.data.orders || (Array.isArray(res.data) ? res.data : []);
        dispatch(setMyOrders(ordersList));
        glassToast("Live orders refreshed", "success");
      }
    } catch (error) {
      console.error("Refresh orders failed:", error);
      glassToast("Failed to refresh orders", "error");
    } finally {
      setRefreshing(false);
    }
  };

  const activeShopId = shopData?._id;

  const shopOrdersList = useMemo(() => {
    if (!Array.isArray(myOrders) || !activeShopId) return [];

    const results = [];
    myOrders.forEach((order) => {
      if (!order.shopOrders) return;
      order.shopOrders.forEach((so) => {
        const soShopId = (so.shop?._id || so.shop)?.toString();
        if (soShopId === activeShopId.toString()) {
          results.push({
            parentOrder: order,
            shopOrder: so,
            orderId: order._id,
            shopId: soShopId,
            status: (so.status || "pending").toLowerCase(),
            createdAt: order.createdAt || order.date || new Date(),
            items: so.items || [],
            subtotal: so.subtotal || 0,
            deliveryAddress: order.deliveryAddress,
            customer: order.user,
            assignedBoy: so.assignDeliveryBoy,
            assignment: so.assignment,
            prepTimeMinutes: so.prepTimeMinutes || 20,
            estimatedReadyAt: so.estimatedReadyAt,
            specialInstructions:
              so.specialInstructions ||
              so.cookingInstruction ||
              order.specialInstructions ||
              order.cookingInstruction ||
              "",
            isScheduled: Boolean(order.isScheduled || so.isScheduled),
            scheduledDate: order.scheduledDate || so.scheduledDate,
            scheduledTimeSlot: order.scheduledTimeSlot || so.scheduledTimeSlot,
            isGoldOrder: Boolean(order.isGoldOrder),
            isVipPriority: Boolean(order.isVipPriority),
            goldDiscount: Number(so.goldDiscount ?? order.goldDiscount ?? 0),
          });
        }
      });
    });

    return results.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }, [myOrders, activeShopId]);

  const incomingOrders = shopOrdersList.filter(
    (o) => o.status === "pending" || o.status === "placed"
  );
  const preparingOrders = shopOrdersList.filter(
    (o) =>
      o.status === "accepted" ||
      o.status === "confirmed" ||
      o.status === "preparing" ||
      o.status === "processing"
  );
  const readyOrders = shopOrdersList.filter(
    (o) =>
      o.status === "ready" ||
      o.status === "picked" ||
      o.status === "picked_up" ||
      o.status === "out for delivery" ||
      o.status === "out_for_delivery"
  );
  const completedOrders = shopOrdersList.filter((o) => o.status === "delivered");
  const cancelledOrders = shopOrdersList.filter((o) => o.status === "cancelled");

  const displayedOrders = useMemo(() => {
    let list;
    switch (activeKdsTab) {
      case "incoming":
        list = incomingOrders;
        break;
      case "preparing":
        list = preparingOrders;
        break;
      case "ready":
        list = readyOrders;
        break;
      case "completed":
        list = completedOrders;
        break;
      case "cancelled":
        list = cancelledOrders;
        break;
      default:
        list = shopOrdersList;
    }

    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (o) =>
        o.orderId?.toLowerCase().includes(q) ||
        o.customer?.fullName?.toLowerCase().includes(q) ||
        o.items?.some((item) => item.name?.toLowerCase().includes(q))
    );
  }, [
    activeKdsTab,
    incomingOrders,
    preparingOrders,
    readyOrders,
    completedOrders,
    cancelledOrders,
    shopOrdersList,
    searchQuery,
  ]);

  const handleUpdateStatus = async (orderId, shopId, newStatus, prepTime = null) => {
    try {
      setUpdatingOrderId(orderId);
      const payload = { status: newStatus };
      if (prepTime) {
        payload.prepTimeMinutes = prepTime;
      }

      const res = await axios.post(
        `${serverUrl}/api/order/update-status/${orderId}/${shopId}`,
        payload,
        { withCredentials: true }
      );

      if (res.data?.success) {
        dispatch(
          updateRealtimeOrderStatus({
            orderId,
            shopId,
            status: newStatus,
          })
        );
        glassToast(
          `Order #${orderId.slice(-6)} marked as ${newStatus.toUpperCase()}`,
          newStatus === "cancelled" ? "error" : "success"
        );
        setRejectModalOrder(null);
      }
    } catch (error) {
      console.error("KDS status update failed:", error);
      glassToast("Failed to update order status", "error");
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const kdsTabs = [
    {
      id: "incoming",
      label: "New Orders",
      count: incomingOrders.length,
      icon: FiAlertCircle,
      activeClass: "bg-rose-600 text-white shadow-sm shadow-rose-500/25",
      badgeClass: "bg-rose-500 text-white animate-bounce",
      activeBadgeClass: "bg-white text-rose-600 animate-pulse",
    },
    {
      id: "preparing",
      label: "In Kitchen",
      count: preparingOrders.length,
      icon: MdSoupKitchen,
      activeClass: "bg-[#ff4d2d] text-white shadow-sm shadow-orange-500/25",
      badgeClass: "bg-orange-100 text-orange-700 dark:bg-zinc-800 dark:text-orange-400",
      activeBadgeClass: "bg-white text-[#ff4d2d]",
    },
    {
      id: "ready",
      label: "Ready for Pickup",
      count: readyOrders.length,
      icon: FiTruck,
      activeClass: "bg-blue-600 text-white shadow-sm shadow-blue-500/25",
      badgeClass: "bg-blue-100 text-blue-700 dark:bg-zinc-800 dark:text-blue-400",
      activeBadgeClass: "bg-white text-blue-600",
    },
    {
      id: "completed",
      label: "Delivered",
      count: completedOrders.length,
      icon: FiCheckCircle,
      activeClass: "bg-emerald-600 text-white shadow-sm shadow-emerald-500/25",
      badgeClass: "bg-emerald-100 text-emerald-700 dark:bg-zinc-800 dark:text-emerald-400",
      activeBadgeClass: "bg-white text-emerald-700",
    },
    {
      id: "cancelled",
      label: "Cancelled",
      count: cancelledOrders.length,
      icon: FiXCircle,
      activeClass: "bg-zinc-800 dark:bg-rose-600 text-white shadow-sm",
      badgeClass: "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300",
      activeBadgeClass: "bg-white text-rose-600",
    },
  ];

  return (
    <div className="w-full flex flex-col gap-5">
      <div className="bg-white dark:bg-zinc-900 rounded-2xl p-3 border border-slate-200/80 dark:border-zinc-800 shadow-xs flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {kdsTabs.map((tab) => {
            const Icon = tab.icon;
            const isTabActive = activeKdsTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveKdsTab(tab.id)}
                className={`relative flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  isTabActive
                    ? tab.activeClass
                    : "text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800"
                }`}
              >
                <Icon size={14} />
                <span>{tab.label}</span>
                {(tab.count > 0 || tab.id === "completed") && (
                  <span
                    className={`px-1.5 py-0.5 min-w-[20px] rounded-full text-[10px] font-black tabular-nums ${
                      isTabActive ? tab.activeBadgeClass : tab.badgeClass
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-52">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={13} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Order #, customer, dish..."
              className="w-full h-9 pl-8 pr-7 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200/80 dark:border-zinc-700 text-xs font-medium text-slate-800 dark:text-zinc-100 placeholder:text-slate-400 focus:outline-none focus:border-[#ff4d2d]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <FiX size={12} />
              </button>
            )}
          </div>

          <button
            type="button"
            disabled={refreshing}
            onClick={handleManualRefresh}
            className="h-9 inline-flex items-center gap-1.5 px-3 rounded-xl text-xs font-bold text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 border border-slate-200/80 dark:border-zinc-700 cursor-pointer transition disabled:opacity-50"
            title="Sync live orders with server"
          >
            <FiRefreshCw size={13} className={`text-[#ff4d2d] ${refreshing ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playNotificationSound();
              glassToast("🔔 Kitchen Chime Test OK", "success");
            }}
            className="h-9 inline-flex items-center gap-1.5 px-3 rounded-xl text-xs font-bold text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 border border-slate-200/80 dark:border-zinc-700 cursor-pointer transition"
            title="Test kitchen incoming order chime"
          >
            <FiVolume2 size={13} className="text-[#ff4d2d]" />
            <span>Test Alert</span>
          </button>
        </div>
      </div>

      {displayedOrders.length === 0 ? (
        <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-slate-200/70 dark:border-zinc-800 p-12 text-center flex flex-col items-center justify-center shadow-xs">
          <div className="w-16 h-16 rounded-2xl bg-orange-50 dark:bg-zinc-800 flex items-center justify-center text-[#ff4d2d] mb-4">
            <FiPackage size={28} />
          </div>
          <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
            {searchQuery
              ? "No matching orders found"
              : activeKdsTab === "incoming"
              ? "No Pending Orders"
              : activeKdsTab === "preparing"
              ? "Kitchen is clear — No dishes currently cooking"
              : activeKdsTab === "ready"
              ? "No orders waiting for pickup"
              : activeKdsTab === "cancelled"
              ? "No Cancelled Orders"
              : "No delivered orders yet"}
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 max-w-sm mt-1">
            {searchQuery
              ? "Try clearing your search filter to view all orders in this stage."
              : activeKdsTab === "incoming"
              ? "New customer orders will chime instantly and appear here."
              : activeKdsTab === "cancelled"
              ? "Any orders cancelled by customer or kitchen will show here with voided receipt."
              : "All customer items have been dispatched to delivery riders."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {displayedOrders.map((order) => {
            const isIncoming = order.status === "pending" || order.status === "placed";
            const isPreparing =
              order.status === "accepted" ||
              order.status === "confirmed" ||
              order.status === "preparing" ||
              order.status === "processing";
            const isReady =
              order.status === "ready" ||
              order.status === "picked" ||
              order.status === "picked_up" ||
              order.status === "out for delivery" ||
              order.status === "out_for_delivery";
            const isCancelled = order.status === "cancelled";

            return (
              <motion.div
                key={order.orderId}
                layout
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className={`bg-white dark:bg-zinc-900 rounded-2xl p-5 border flex flex-col justify-between transition-all ${
                  isCancelled
                    ? "border-rose-300 dark:border-rose-900/60 bg-rose-50/10 dark:bg-rose-950/10 shadow-xs"
                    : isIncoming
                    ? "border-rose-400 dark:border-rose-600/80 shadow-lg shadow-rose-500/10 ring-2 ring-rose-500/15"
                    : "border-slate-200/80 dark:border-zinc-800 shadow-xs"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between pb-3.5 border-b border-slate-100 dark:border-zinc-800">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-sm sm:text-base font-black text-slate-900 dark:text-white">
                        #{order.orderId.slice(-6).toUpperCase()}
                      </span>
                      {isCancelled && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-600 text-white">
                          🚫 CANCELLED
                        </span>
                      )}
                      {isIncoming && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-500 text-white animate-pulse">
                          ACTION REQUIRED
                        </span>
                      )}
                      {isPreparing && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-400">
                          🍳 COOKING ({order.prepTimeMinutes}m)
                        </span>
                      )}
                      {isReady && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 dark:bg-blue-950/40 dark:text-blue-400">
                          📦 READY FOR RIDER
                        </span>
                      )}
                      {order.isScheduled && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300">
                          🕒 {order.scheduledTimeSlot || "Scheduled"}
                        </span>
                      )}
                      {order.isGoldOrder && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-900 border border-amber-300 dark:bg-zinc-950 dark:text-amber-300 dark:border-amber-400/60">
                          👑 GOLD VIP
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-500 dark:text-zinc-400 flex items-center gap-1 font-medium tabular-nums">
                        <FiClock size={12} />
                        {new Date(order.createdAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>

                      <button
                        type="button"
                        onClick={() => setKotOrder(order)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                        title="Print Kitchen Order Ticket (KOT)"
                      >
                        <FiPrinter size={15} />
                      </button>
                    </div>
                  </div>

                  <div className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 text-slate-700 dark:text-zinc-300 font-semibold">
                      <FiUser size={13} className="text-[#ff4d2d]" />
                      <span>{order.customer?.fullName || order.deliveryAddress?.receiverName || "Guest Customer"}</span>
                      {order.deliveryAddress?.city && (
                        <span className="text-slate-400 dark:text-zinc-500 font-normal">
                          · {order.deliveryAddress.city}
                        </span>
                      )}
                    </div>
                    <div className="font-black text-sm text-[#ff4d2d] tabular-nums">
                      Total: ₹{order.subtotal}
                    </div>
                  </div>

                  {order.specialInstructions && (
                    <div className="mb-3 px-3.5 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/40 flex items-start gap-2 text-xs text-amber-900 dark:text-amber-300">
                      <span className="font-extrabold shrink-0">Chef Note:</span>
                      <span className="italic">"{order.specialInstructions}"</span>
                    </div>
                  )}

                  {isCancelled && (
                    <div className="mb-3 px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/50 flex items-center gap-2 text-xs text-rose-700 dark:text-rose-300 font-bold">
                      <FiXCircle size={16} className="text-rose-600 shrink-0" />
                      <span>Order cancelled. Do not prepare items. Payment voided or refunded.</span>
                    </div>
                  )}

                  <div className="bg-slate-50 dark:bg-zinc-950/60 rounded-xl p-3.5 flex flex-col gap-2 border border-slate-200/60 dark:border-zinc-800/60 my-1">
                    {order.items.map((item, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between text-xs sm:text-sm font-semibold text-slate-800 dark:text-zinc-200"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-6 h-6 rounded-md bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 flex items-center justify-center font-black text-[#ff4d2d] text-xs tabular-nums shrink-0">
                            {item.quantity}×
                          </span>
                          <span className="truncate">{item.name}</span>
                        </div>
                        <span className="text-slate-500 dark:text-zinc-400 text-xs shrink-0 tabular-nums font-bold">
                          ₹{item.price * item.quantity}
                        </span>
                      </div>
                    ))}
                  </div>

                  {order.assignedBoy && (
                    <div className="mt-3 p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200/60 dark:border-blue-900/30 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-xs">
                          🛵
                        </div>
                        <div>
                          <p className="font-bold text-slate-900 dark:text-white leading-tight">
                            Rider: {order.assignedBoy.fullName || "Assigned Partner"}
                          </p>
                          <p className="text-[10px] text-blue-700 dark:text-blue-400">
                            {order.assignedBoy.mobile || "Heading to restaurant"}
                          </p>
                        </div>
                      </div>
                      {order.assignedBoy.mobile && (
                        <a
                          href={`tel:${order.assignedBoy.mobile}`}
                          className="p-2 rounded-lg bg-white dark:bg-zinc-800 text-blue-600 dark:text-blue-400 shadow-xs border border-blue-200 dark:border-blue-800"
                          title="Call delivery partner"
                        >
                          <FiPhone size={13} />
                        </a>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-4 border-t border-slate-100 dark:border-zinc-800">
                  {isCancelled ? (
                    <div className="flex items-center justify-between text-xs text-rose-600 dark:text-rose-400 font-bold bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 rounded-xl border border-rose-200 dark:border-rose-900/40">
                      <div className="flex items-center gap-1.5">
                        <FiXCircle size={15} />
                        <span>ORDER CANCELLED</span>
                      </div>
                      <span className="text-[11px] text-slate-500 dark:text-zinc-400 font-normal">
                        Customer / Kitchen Cancelled
                      </span>
                    </div>
                  ) : isIncoming ? (
                    <div className="flex flex-col gap-2.5">
                      <p className="text-[11px] font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider">
                        Select Kitchen Prep Time to Accept:
                      </p>
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          disabled={updatingOrderId === order.orderId}
                          onClick={() =>
                            handleUpdateStatus(order.orderId, order.shopId, "preparing", 15)
                          }
                          className="px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex flex-col items-center justify-center transition shadow-sm active:scale-95 cursor-pointer"
                        >
                          <span>⚡ 15 Mins</span>
                          <span className="text-[9px] font-normal opacity-90">Quick prep</span>
                        </button>
                        <button
                          type="button"
                          disabled={updatingOrderId === order.orderId}
                          onClick={() =>
                            handleUpdateStatus(order.orderId, order.shopId, "preparing", 25)
                          }
                          className="px-3 py-2.5 rounded-xl bg-[#ff4d2d] hover:bg-[#e03d1f] text-white text-xs font-extrabold flex flex-col items-center justify-center transition shadow-sm active:scale-95 cursor-pointer"
                        >
                          <span>⏳ 25 Mins</span>
                          <span className="text-[9px] font-normal opacity-90">Standard</span>
                        </button>
                        <button
                          type="button"
                          disabled={updatingOrderId === order.orderId}
                          onClick={() =>
                            handleUpdateStatus(order.orderId, order.shopId, "preparing", 35)
                          }
                          className="px-3 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold flex flex-col items-center justify-center transition shadow-sm active:scale-95 cursor-pointer"
                        >
                          <span>🕒 35 Mins</span>
                          <span className="text-[9px] font-normal opacity-90">Heavy rush</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={updatingOrderId === order.orderId}
                        onClick={() => setRejectModalOrder(order)}
                        className="w-full py-2 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-bold transition cursor-pointer"
                      >
                        Reject Order
                      </button>
                    </div>
                  ) : isPreparing ? (
                    <button
                      type="button"
                      disabled={updatingOrderId === order.orderId}
                      onClick={() =>
                        handleUpdateStatus(order.orderId, order.shopId, "ready")
                      }
                      className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs sm:text-sm font-extrabold shadow-sm flex items-center justify-center gap-2 cursor-pointer transition active:scale-95"
                    >
                      <FiCheck size={16} />
                      <span>Food Ready for Pickup</span>
                    </button>
                  ) : isReady ? (
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 dark:text-zinc-400">
                        Awaiting rider pickup & delivery OTP
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateStatus(
                            order.orderId,
                            order.shopId,
                            "out for delivery"
                          )
                        }
                        className="text-xs font-bold text-[#ff4d2d] hover:underline cursor-pointer"
                      >
                        Mark Handed to Rider →
                      </button>
                    </div>
                  ) : (
                    <div className="text-xs text-slate-500 dark:text-zinc-400">
                      Status: <span className="font-bold uppercase">{order.status}</span>
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      <AnimatePresence>
        {rejectModalOrder && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
            onClick={() => setRejectModalOrder(null)}
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-zinc-900 rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 dark:border-zinc-800 text-center"
            >
              <div className="w-14 h-14 rounded-2xl mx-auto flex items-center justify-center mb-4 bg-rose-100 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400">
                <FiAlertTriangle size={26} />
              </div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white">
                Reject Order #{rejectModalOrder.orderId.slice(-6).toUpperCase()}?
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-2 leading-relaxed">
                Are you sure you want to reject this order? Frequent cancellations impact restaurant ranking.
              </p>
              <div className="flex gap-2.5 mt-6">
                <button
                  type="button"
                  onClick={() => setRejectModalOrder(null)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-300 font-bold text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-zinc-800 transition"
                >
                  Keep Order
                </button>
                <button
                  type="button"
                  disabled={updatingOrderId === rejectModalOrder.orderId}
                  onClick={() =>
                    handleUpdateStatus(
                      rejectModalOrder.orderId,
                      rejectModalOrder.shopId,
                      "cancelled"
                    )
                  }
                  className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs cursor-pointer shadow-md shadow-rose-600/20 transition"
                >
                  {updatingOrderId === rejectModalOrder.orderId ? "Rejecting..." : "Confirm Reject"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {kotOrder && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
            onClick={() => setKotOrder(null)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white text-slate-900 rounded-2xl max-w-sm w-full p-6 shadow-2xl font-mono text-xs border border-slate-200"
            >
              <div className="text-center pb-3 border-b-2 border-dashed border-slate-400">
                <h3 className="font-black text-base uppercase tracking-tight">
                  {shopData.name}
                </h3>
                <p className="text-[11px] text-slate-600">KITCHEN ORDER TICKET (KOT)</p>
                <p className="text-[10px] text-slate-500 mt-1">
                  Order #{kotOrder.orderId.slice(-6).toUpperCase()} ·{" "}
                  {new Date().toLocaleTimeString()}
                </p>
              </div>

              <div className="py-3 border-b border-dashed border-slate-300">
                <p>
                  <strong>Customer:</strong>{" "}
                  {kotOrder.customer?.fullName || kotOrder.deliveryAddress?.receiverName || "Guest"}
                </p>
                {kotOrder.specialInstructions && (
                  <p className="mt-1 text-red-600 font-bold">
                    *** NOTE: {kotOrder.specialInstructions} ***
                  </p>
                )}
              </div>

              <div className="py-3 flex flex-col gap-2 border-b-2 border-dashed border-slate-400">
                {kotOrder.items.map((item, idx) => (
                  <div key={idx} className="flex justify-between font-bold text-sm">
                    <span>
                      {item.quantity} × {item.name}
                    </span>
                    <span>₹{item.price * item.quantity}</span>
                  </div>
                ))}
              </div>

              <div className="pt-3 flex justify-between font-black text-sm">
                <span>TOTAL AMOUNT:</span>
                <span>₹{kotOrder.subtotal}</span>
              </div>

              <div className="flex gap-2 mt-6">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex-1 py-2.5 rounded-xl bg-slate-900 text-white font-sans font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-md"
                >
                  <FiPrinter size={14} />
                  <span>Print Slip</span>
                </button>
                <button
                  type="button"
                  onClick={() => setKotOrder(null)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-sans font-bold text-xs cursor-pointer"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default VingoLiveOrdersKDS;
