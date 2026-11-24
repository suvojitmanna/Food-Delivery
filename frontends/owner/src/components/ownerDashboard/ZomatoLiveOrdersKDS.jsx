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
  FiMapPin,
  FiUser,
  FiRefreshCw,
  FiVolume2,
  FiCheck,
  FiX,
  FiXCircle,
} from "react-icons/fi";
import { MdOutlineTimer, MdSoupKitchen } from "react-icons/md";
import { serverUrl, glassToast, playNotificationSound } from "../../config";
import { updateRealtimeOrderStatus, setMyOrders } from "../../redux/userSlice";

const ZomatoLiveOrdersKDS = ({ shopData, onNavigate }) => {
  const dispatch = useDispatch();
  const { myOrders, userData } = useSelector((state) => state.user);
  const [activeKdsTab, setActiveKdsTab] = useState("incoming");
  const [updatingOrderId, setUpdatingOrderId] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [kotOrder, setKotOrder] = useState(null);
  const [customPrepMinutes, setCustomPrepMinutes] = useState(20);

  const handleManualRefresh = async () => {
    try {
      setRefreshing(true);
      const res = await axios.get(`${serverUrl}/api/order/my-orders`, {
        withCredentials: true,
      });
      if (res.data) {
        dispatch(setMyOrders(res.data));
        glassToast("Live orders refreshed", "success");
      }
    } catch (error) {
      console.error("Refresh orders failed:", error);
      glassToast("Failed to refresh orders", "error");
    } finally {
      setRefreshing(false);
    }
  };

  const shopOrdersList = useMemo(() => {
    if (!Array.isArray(myOrders)) return [];

    const results = [];
    myOrders.forEach((order) => {
      if (!order.shopOrders) return;
      order.shopOrders.forEach((so) => {
        const soShopId = (so.shop?._id || so.shop)?.toString();
        if (soShopId === shopData._id?.toString()) {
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
            specialInstructions: so.specialInstructions || order.specialInstructions || "",
          });
        }
      });
    });

    return results.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }, [myOrders, shopData._id]);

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
  const completedOrders = shopOrdersList.filter(
    (o) => o.status === "delivered"
  );
  const cancelledOrders = shopOrdersList.filter(
    (o) => o.status === "cancelled"
  );

  const displayedOrders = useMemo(() => {
    switch (activeKdsTab) {
      case "incoming":
        return incomingOrders;
      case "preparing":
        return preparingOrders;
      case "ready":
        return readyOrders;
      case "completed":
        return completedOrders;
      case "cancelled":
        return cancelledOrders;
      default:
        return shopOrdersList;
    }
  }, [
    activeKdsTab,
    incomingOrders,
    preparingOrders,
    readyOrders,
    completedOrders,
    cancelledOrders,
    shopOrdersList,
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
      }
    } catch (error) {
      console.error("KDS status update failed:", error);
      glassToast("Failed to update order status", "error");
    } finally {
      setUpdatingOrderId(null);
    }
  };

  return (
    <div className="w-full flex flex-col gap-6">

      <div className="bg-white dark:bg-zinc-900 rounded-2xl p-2 sm:p-3 border border-orange-100/70 dark:border-zinc-800 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">

          <button
            onClick={() => setActiveKdsTab("incoming")}
            className={`relative flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeKdsTab === "incoming"
                ? "bg-rose-500 text-white shadow-md shadow-rose-500/25"
                : "text-gray-600 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800"
            }`}
          >
            <FiAlertCircle size={15} />
            <span>New Orders</span>
            {incomingOrders.length > 0 && (
              <span
                className={`ml-1 px-2 py-0.5 rounded-full text-[11px] font-black ${
                  activeKdsTab === "incoming"
                    ? "bg-white text-rose-600 animate-pulse"
                    : "bg-rose-500 text-white animate-bounce"
                }`}
              >
                {incomingOrders.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveKdsTab("preparing")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeKdsTab === "preparing"
                ? "bg-[#ff4d2d] text-white shadow-md shadow-orange-500/25"
                : "text-gray-600 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800"
            }`}
          >
            <MdSoupKitchen size={16} />
            <span>In Kitchen (Prep)</span>
            {preparingOrders.length > 0 && (
              <span
                className={`ml-1 px-2 py-0.5 rounded-full text-[11px] font-black ${
                  activeKdsTab === "preparing"
                    ? "bg-white text-[#ff4d2d]"
                    : "bg-orange-100 text-orange-700 dark:bg-zinc-800 dark:text-orange-400"
                }`}
              >
                {preparingOrders.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveKdsTab("ready")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeKdsTab === "ready"
                ? "bg-blue-600 text-white shadow-md shadow-blue-500/25"
                : "text-gray-600 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800"
            }`}
          >
            <FiTruck size={15} />
            <span>Ready for Pickup</span>
            {readyOrders.length > 0 && (
              <span
                className={`ml-1 px-2 py-0.5 rounded-full text-[11px] font-black ${
                  activeKdsTab === "ready"
                    ? "bg-white text-blue-600"
                    : "bg-blue-100 text-blue-700 dark:bg-zinc-800 dark:text-blue-400"
                }`}
              >
                {readyOrders.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveKdsTab("completed")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeKdsTab === "completed"
                ? "bg-emerald-700 text-white shadow-sm"
                : "text-gray-500 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800"
            }`}
          >
            <FiCheckCircle size={15} />
            <span>Delivered ({completedOrders.length})</span>
          </button>

          <button
            onClick={() => setActiveKdsTab("cancelled")}
            className={`relative flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeKdsTab === "cancelled"
                ? "bg-rose-600 text-white shadow-md shadow-rose-600/25"
                : "text-gray-500 dark:text-zinc-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-zinc-800"
            }`}
          >
            <FiXCircle size={15} />
            <span>Cancelled</span>
            {cancelledOrders.length > 0 && (
              <span
                className={`ml-1 px-2 py-0.5 rounded-full text-[11px] font-black ${
                  activeKdsTab === "cancelled"
                    ? "bg-white text-rose-600"
                    : "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                }`}
              >
                {cancelledOrders.length}
              </span>
            )}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            disabled={refreshing}
            onClick={handleManualRefresh}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-gray-600 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-zinc-800 border border-gray-200 dark:border-zinc-700 cursor-pointer transition disabled:opacity-50"
            title="Sync live orders with server"
          >
            <FiRefreshCw size={13} className={`text-[#ff4d2d] ${refreshing ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>

          <button
            onClick={() => {
              playNotificationSound();
              glassToast("🔔 Kitchen Chime Test OK", "success");
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-gray-600 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-zinc-800 border border-gray-200 dark:border-zinc-700 cursor-pointer transition"
            title="Test kitchen incoming order chime"
          >
            <FiVolume2 size={13} className="text-[#ff4d2d]" />
            <span>Test Alert</span>
          </button>
        </div>
      </div>

      {displayedOrders.length === 0 ? (
        <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-gray-200/70 dark:border-zinc-800 p-12 text-center flex flex-col items-center justify-center">
          <div className="w-16 h-16 rounded-2xl bg-orange-50 dark:bg-zinc-800 flex items-center justify-center text-[#ff4d2d] mb-4">
            <FiPackage size={28} />
          </div>
          <h3 className="text-lg font-bold text-gray-900 dark:text-white">
            {activeKdsTab === "incoming"
              ? "No Pending Orders"
              : activeKdsTab === "preparing"
              ? "Kitchen is clear — No dishes currently cooking"
              : activeKdsTab === "ready"
              ? "No orders waiting for pickup"
              : activeKdsTab === "cancelled"
              ? "No Cancelled Orders"
              : "No delivered orders yet"}
          </h3>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-zinc-400 max-w-sm mt-1">
            {activeKdsTab === "incoming"
              ? "New customer orders will chime instantly and appear here."
              : activeKdsTab === "cancelled"
              ? "Any orders cancelled by customer or kitchen will show here with voided receipt."
              : "All customer items have been dispatched to delivery riders."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {displayedOrders.map((order) => {
            const isIncoming =
              order.status === "pending" || order.status === "placed";
            const isPreparing =
              order.status === "accepted" ||
              order.status === "confirmed" ||
              order.status === "preparing" ||
              order.status === "processing";
            const isReady =
              order.status === "ready" ||
              order.status === "picked" ||
              order.status === "out for delivery";
            const isCancelled = order.status === "cancelled";

            return (
              <motion.div
                key={order.orderId}
                layout
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className={`bg-white dark:bg-zinc-900 rounded-3xl p-5 sm:p-6 border ${
                  isCancelled
                    ? "border-rose-300 dark:border-rose-900/60 bg-rose-50/10 dark:bg-rose-950/10 shadow-sm"
                    : isIncoming
                    ? "border-rose-400 dark:border-rose-600/80 shadow-lg shadow-rose-500/10 ring-2 ring-rose-500/20"
                    : "border-gray-200/80 dark:border-zinc-800 shadow-sm"
                } flex flex-col justify-between transition-all`}
              >
                <div>

                  <div className="flex items-center justify-between pb-3.5 border-b border-gray-100 dark:border-zinc-800">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-sm sm:text-base font-black text-gray-900 dark:text-white">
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
                          🍳 COOKING
                        </span>
                      )}
                      {isReady && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 dark:bg-blue-950/40 dark:text-blue-400">
                          📦 READY FOR RIDER
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs text-gray-500 dark:text-zinc-400 flex items-center gap-1 font-medium">
                        <FiClock size={12} />
                        {new Date(order.createdAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>

                      <button
                        onClick={() => setKotOrder(order)}
                        className="p-1.5 rounded-lg text-gray-500 hover:text-gray-900 dark:text-zinc-400 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                        title="Print Kitchen Order Ticket (KOT)"
                      >
                        <FiPrinter size={15} />
                      </button>
                    </div>
                  </div>

                  <div className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 text-gray-700 dark:text-zinc-300 font-medium">
                      <FiUser size={13} className="text-[#ff4d2d]" />
                      <span>{order.customer?.fullName || "Guest Customer"}</span>
                      {order.deliveryAddress?.city && (
                        <span className="text-gray-400 dark:text-zinc-500">
                          · {order.deliveryAddress.city}
                        </span>
                      )}
                    </div>
                    <div className="font-black text-sm text-[#ff4d2d]">
                      Total: ₹{order.subtotal}
                    </div>
                  </div>

                  {order.specialInstructions && (
                    <div className="mb-3 px-3.5 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 flex items-start gap-2 text-xs text-amber-800 dark:text-amber-300">
                      <span className="font-bold shrink-0">Chef Note:</span>
                      <span className="italic">"{order.specialInstructions}"</span>
                    </div>
                  )}

                  {isCancelled && (
                    <div className="mb-3 px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/50 flex items-center gap-2 text-xs text-rose-700 dark:text-rose-300 font-bold">
                      <FiXCircle size={16} className="text-rose-600 shrink-0" />
                      <span>Order cancelled. Do not prepare items. Payment voided or refunded.</span>
                    </div>
                  )}

                  <div className="bg-gray-50 dark:bg-zinc-950/60 rounded-2xl p-3.5 flex flex-col gap-2 border border-gray-100 dark:border-zinc-800/60 my-2">
                    {order.items.map((item, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between text-xs sm:text-sm font-semibold text-gray-800 dark:text-zinc-200"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-6 h-6 rounded-md bg-white dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 flex items-center justify-center font-bold text-[#ff4d2d] text-xs">
                            {item.quantity}×
                          </span>
                          <span className="truncate">{item.name}</span>
                        </div>
                        <span className="text-gray-500 dark:text-zinc-400 text-xs shrink-0">
                          ₹{item.price * item.quantity}
                        </span>
                      </div>
                    ))}
                  </div>

                  {order.assignedBoy && (
                    <div className="mt-3 p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/30 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-xs">
                          🛵
                        </div>
                        <div>
                          <p className="font-bold text-gray-900 dark:text-white leading-tight">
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
                          className="p-2 rounded-lg bg-white dark:bg-zinc-800 text-blue-600 dark:text-blue-400 shadow-sm border border-blue-200 dark:border-blue-800"
                        >
                          <FiPhone size={13} />
                        </a>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-4 border-t border-gray-100 dark:border-zinc-800">
                  {isCancelled ? (
                    <div className="flex items-center justify-between text-xs text-rose-600 dark:text-rose-400 font-bold bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 rounded-xl border border-rose-200 dark:border-rose-900/40">
                      <div className="flex items-center gap-1.5">
                        <FiXCircle size={15} />
                        <span>ORDER CANCELLED</span>
                      </div>
                      <span className="text-[11px] text-gray-500 dark:text-zinc-400 font-normal">
                        Customer / Kitchen Cancelled
                      </span>
                    </div>
                  ) : isIncoming ? (
                    <div className="flex flex-col gap-2.5">
                      <p className="text-[11px] font-bold text-gray-500 dark:text-zinc-400 uppercase tracking-wider">
                        Select Kitchen Prep Time to Accept:
                      </p>
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          disabled={updatingOrderId === order.orderId}
                          onClick={() =>
                            handleUpdateStatus(
                              order.orderId,
                              order.shopId,
                              "preparing",
                              15
                            )
                          }
                          className="px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex flex-col items-center justify-center transition shadow-md shadow-emerald-600/20 active:scale-95 cursor-pointer"
                        >
                          <span>⚡ 15 Mins</span>
                          <span className="text-[9px] font-normal opacity-90">Quick prep</span>
                        </button>
                        <button
                          disabled={updatingOrderId === order.orderId}
                          onClick={() =>
                            handleUpdateStatus(
                              order.orderId,
                              order.shopId,
                              "preparing",
                              25
                            )
                          }
                          className="px-3 py-2.5 rounded-xl bg-[#ff4d2d] hover:bg-[#e03d1f] text-white text-xs font-extrabold flex flex-col items-center justify-center transition shadow-md shadow-orange-500/20 active:scale-95 cursor-pointer"
                        >
                          <span>⏳ 25 Mins</span>
                          <span className="text-[9px] font-normal opacity-90">Standard</span>
                        </button>
                        <button
                          disabled={updatingOrderId === order.orderId}
                          onClick={() =>
                            handleUpdateStatus(
                              order.orderId,
                              order.shopId,
                              "preparing",
                              35
                            )
                          }
                          className="px-3 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold flex flex-col items-center justify-center transition shadow-md shadow-amber-600/20 active:scale-95 cursor-pointer"
                        >
                          <span>🕒 35 Mins</span>
                          <span className="text-[9px] font-normal opacity-90">Heavy rush</span>
                        </button>
                      </div>

                      <button
                        disabled={updatingOrderId === order.orderId}
                        onClick={() => {
                          const confirmReject = window.confirm(
                            "Are you sure you want to reject this order? Frequent cancellations impact restaurant ranking."
                          );
                          if (confirmReject) {
                            handleUpdateStatus(
                              order.orderId,
                              order.shopId,
                              "cancelled"
                            );
                          }
                        }}
                        className="w-full py-2 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-bold transition cursor-pointer"
                      >
                        Reject Order
                      </button>
                    </div>
                  ) : isPreparing ? (
                    <div className="flex items-center gap-2.5">
                      <button
                        disabled={updatingOrderId === order.orderId}
                        onClick={() =>
                          handleUpdateStatus(order.orderId, order.shopId, "ready")
                        }
                        className="flex-1 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs sm:text-sm font-extrabold shadow-md shadow-emerald-500/20 flex items-center justify-center gap-2 cursor-pointer transition active:scale-95"
                      >
                        <FiCheck size={16} />
                        <span>Food Ready for Pickup</span>
                      </button>
                    </div>
                  ) : isReady ? (
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-gray-500 dark:text-zinc-400">
                        Awaiting rider pickup & delivery OTP
                      </span>
                      <button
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
                    <div className="text-xs text-gray-500 dark:text-zinc-400">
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
        {kotOrder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white text-gray-900 rounded-2xl max-w-sm w-full p-6 shadow-2xl font-mono text-xs border border-gray-200"
            >
              <div className="text-center pb-3 border-b-2 border-dashed border-gray-400">
                <h3 className="font-black text-base uppercase tracking-tight">
                  {shopData.name}
                </h3>
                <p className="text-[11px] text-gray-600">KITCHEN ORDER TICKET (KOT)</p>
                <p className="text-[10px] text-gray-500 mt-1">
                  Order #{kotOrder.orderId.slice(-6).toUpperCase()} ·{" "}
                  {new Date().toLocaleTimeString()}
                </p>
              </div>

              <div className="py-3 border-b border-dashed border-gray-300">
                <p>
                  <strong>Customer:</strong> {kotOrder.customer?.fullName || "Guest"}
                </p>
                {kotOrder.specialInstructions && (
                  <p className="mt-1 text-red-600 font-bold">
                    *** NOTE: {kotOrder.specialInstructions} ***
                  </p>
                )}
              </div>

              <div className="py-3 flex flex-col gap-2 border-b-2 border-dashed border-gray-400">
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
                  onClick={() => window.print()}
                  className="flex-1 py-2.5 rounded-xl bg-gray-900 text-white font-sans font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-md"
                >
                  <FiPrinter size={14} />
                  <span>Print Slip</span>
                </button>
                <button
                  onClick={() => setKotOrder(null)}
                  className="px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-sans font-bold text-xs cursor-pointer"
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

export default ZomatoLiveOrdersKDS;
