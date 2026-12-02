import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  FiArrowLeft,
  FiPhone,
  FiCopy,
  FiCheck,
  FiFileText,
  FiDownload,
  FiCreditCard,
  FiCalendar,
  FiMapPin,
  FiUser,
  FiHeadphones,
  FiAlertCircle,
} from "react-icons/fi";
import { FaStore, FaMotorcycle } from "react-icons/fa";
import axios from "axios";
import { serverUrl, glassToast } from "../config";

const OrderDetails = () => {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState(false);
  const [showSupportModal, setShowSupportModal] = useState(false);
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
          console.error("Error fetching order details:", error);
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
  const shop = shopOrder?.shop;
  const deliveryAddress = order?.deliveryAddress;
  const user = order?.user;

  const currentStatus = (shopOrder?.status || order?.orderStatus || "pending").toLowerCase();
  const isDelivered = currentStatus === "delivered";
  const isCancelled = currentStatus.includes("cancel");
  const isActive = !isDelivered && !isCancelled;

  const getStatusText = (status) => {
    if (status.includes("cancel")) return "Order was cancelled";
    if (status.includes("deliver")) return "Order was delivered";
    if (status.includes("out") || status.includes("way"))
      return "Order is out for delivery";
    if (status.includes("ready") || status.includes("pick"))
      return "Food is ready & collected by rider";
    if (status.includes("prepar") || status.includes("cook") || status.includes("process"))
      return "Food is being prepared in kitchen";
    if (status.includes("accept") || status.includes("confirm"))
      return "Order was confirmed";
    return "Order was placed";
  };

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
          name: order?.user?.fullName || "",
          contact: order?.user?.mobile || "",
          email: order?.user?.email || "",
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
          "Payment failed. If money was debited, it will be refunded within 4–7 business days. You can pay via Cash on Delivery (COD).",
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

  const handleCopyOrderId = () => {
    if (!orderId) return;
    navigator.clipboard.writeText(orderId);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  const isNonVegItem = (item) => {
    if (item?.type?.toLowerCase() === "non-veg") return true;
    if (item?.type?.toLowerCase() === "veg") return false;
    const name = (item?.name || "").toLowerCase();
    const nonVegTerms = [
      "chicken",
      "mutton",
      "egg",
      "fish",
      "prawn",
      "beef",
      "pork",
      "meat",
      "chaap",
      "kebab",
      "wings",
      "biryani with chicken",
      "non-veg",
    ];
    return nonVegTerms.some((term) => name.includes(term));
  };

  const formatPaymentDate = (dateString) => {
    if (!dateString) return "Recently";
    const date = new Date(dateString);
    const options = {
      month: "long",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    };
    return date.toLocaleDateString("en-US", options);
  };

  const itemTotal = order?.itemTotal ?? shopOrder?.subtotal ?? 0;
  const gstTotal = order?.gst ?? 0;
  const deliveryFee = order?.deliveryFee ?? 0;
  const platformFee = order?.platformFee ?? 8;
  const grandTotal = order?.totalAmount ?? 0;
  const couponDiscount = order?.couponDiscount ?? 0;
  const couponCode = order?.couponCode || "DISCOUNT";
  const goldDiscount = order?.goldDiscount ?? 0;
  const goldDeliverySaved = order?.goldDeliverySaved ?? 0;
  const isGoldOrder = Boolean(order?.isGoldOrder);
  const packingFee = order?.packingFee ?? 0;

  const totalSavings = (couponDiscount || 0) + (goldDiscount || 0) + (goldDeliverySaved || 0);

  const handleDownloadInvoice = () => {
    if (!order) return;
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;

    const receiptHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Invoice #${orderId?.slice(-8)}</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 40px; color: #1f2937; max-width: 600px; margin: 0 auto; line-height: 1.5; }
            .header { border-bottom: 2px solid #f3f4f6; padding-bottom: 20px; margin-bottom: 24px; }
            .title { font-size: 24px; font-weight: 800; color: #111827; margin: 0 0 6px 0; }
            .meta { font-size: 13px; color: #6b7280; }
            .shop-box { background: #f9fafb; padding: 16px; border-radius: 12px; margin-bottom: 24px; }
            .shop-name { font-size: 16px; font-weight: 700; margin: 0 0 4px 0; }
            .item-table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
            .item-table th { text-align: left; font-size: 12px; text-transform: uppercase; color: #9ca3af; padding: 8px 0; border-bottom: 1px solid #e5e7eb; }
            .item-table td { padding: 12px 0; border-bottom: 1px solid #f3f4f6; font-size: 14px; }
            .bill-row { display: flex; justify-content: space-between; font-size: 14px; margin-bottom: 8px; color: #4b5563; }
            .total-row { display: flex; justify-content: space-between; font-size: 18px; font-weight: 800; color: #111827; border-top: 2px dashed #e5e7eb; padding-top: 14px; margin-top: 14px; }
            .footer { text-align: center; margin-top: 40px; font-size: 12px; color: #9ca3af; border-top: 1px solid #e5e7eb; padding-top: 20px; }
            @media print { body { padding: 0; } }
          </style>
        </head>
        <body>
          <div class="header">
            <h1 class="title">Tax Invoice / Receipt</h1>
            <div class="meta">Order ID: #${orderId}</div>
            <div class="meta">Date: ${formatPaymentDate(order.createdAt)}</div>
          </div>
          <div class="shop-box">
            <div class="shop-name">${shop?.name || "Restaurant"}</div>
            <div style="font-size: 13px; color: #6b7280;">${shop?.address || "Address not provided"}</div>
          </div>
          <table class="item-table">
            <thead>
              <tr>
                <th>Item</th>
                <th style="text-align: center;">Qty</th>
                <th style="text-align: right;">Amount</th>
              </tr>
            </thead>
            <tbody>
              ${(shopOrder?.items || [])
                .map(
                  (i) => `
                <tr>
                  <td style="font-weight: 600;">${i.name}</td>
                  <td style="text-align: center;">${i.quantity}</td>
                  <td style="text-align: right; font-weight: 600;">₹${(i.price * i.quantity).toFixed(2)}</td>
                </tr>
              `,
                )
                .join("")}
            </tbody>
          </table>
          <div>
            <div class="bill-row"><span>Item Total</span><span>₹${Number(itemTotal).toFixed(2)}</span></div>
            ${gstTotal > 0 ? `<div class="bill-row"><span>GST (Govt. Taxes)</span><span>₹${Number(gstTotal).toFixed(2)}</span></div>` : ""}
            ${packingFee > 0 ? `<div class="bill-row"><span>Restaurant Packaging</span><span>₹${Number(packingFee).toFixed(2)}</span></div>` : ""}
            <div class="bill-row"><span>Delivery Partner Fee</span><span>${deliveryFee > 0 ? `₹${Number(deliveryFee).toFixed(2)}` : "FREE"}</span></div>
            <div class="bill-row"><span>Platform Fee</span><span>₹${Number(platformFee).toFixed(2)}</span></div>
            ${couponDiscount > 0 ? `<div class="bill-row" style="color: #2563eb; font-weight: 700;"><span>Coupon Applied (${couponCode})</span><span>- ₹${Number(couponDiscount).toFixed(2)}</span></div>` : ""}
            ${goldDiscount > 0 ? `<div class="bill-row" style="color: #b45309; font-weight: 700;"><span>Vingo Gold Extra Discount</span><span>- ₹${Number(goldDiscount).toFixed(2)}</span></div>` : ""}
            ${goldDeliverySaved > 0 ? `<div class="bill-row" style="color: #b45309; font-weight: 600;"><span>Gold Free Delivery Saved</span><span>₹${Number(goldDeliverySaved).toFixed(2)}</span></div>` : ""}
            <div class="total-row"><span>Grand Total Paid</span><span>₹${Number(grandTotal).toFixed(2)}</span></div>
          </div>
          <div class="footer">
            <p>Thank you for ordering with Vingo!</p>
            <p>FSSAI Lic. No. 22821039000924</p>
          </div>
          <script>
            window.onload = function() { window.print(); }
          </script>
        </body>
      </html>
    `;
    printWindow.document.write(receiptHtml);
    printWindow.document.close();
  };

  if (loading) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-[#FAF9F6] dark:bg-[#0e0e11] text-slate-600 dark:text-zinc-400 font-sans transition-colors">
        <div className="w-12 h-12 rounded-full border-4 border-[#ff4d2d]/20 border-t-[#ff4d2d] animate-spin mb-3"></div>
        <p className="text-sm font-semibold tracking-wide text-slate-800 dark:text-zinc-300">
          Loading order details...
        </p>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-[#FAF9F6] dark:bg-[#0e0e11] px-4 text-center font-sans transition-colors">
        <div className="w-14 h-14 rounded-2xl bg-red-500/10 text-red-500 flex items-center justify-center text-2xl mb-3">
          <FiAlertCircle />
        </div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Order Not Found</h2>
        <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-xs mt-1 mb-5">
          We could not locate this order or it may have been deleted.
        </p>
        <button
          onClick={() => navigate("/my-orders")}
          className="px-5 py-2.5 bg-[#ff4d2d] text-white rounded-xl font-bold text-xs shadow-md shadow-orange-500/20 hover:bg-[#e03d1e] transition cursor-pointer"
        >
          Back to My Orders
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-[#FAF9F6] dark:bg-[#0e0e11] text-slate-800 dark:text-zinc-100 font-sans pb-12 selection:bg-[#ff4d2d]/30 transition-colors duration-200">
      <header className="sticky top-0 z-40 w-full bg-white/90 dark:bg-[#0e0e11]/90 backdrop-blur-md border-b border-slate-200/80 dark:border-zinc-800/80 px-4 py-3.5 transition-colors">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <button
            onClick={() => navigate("/my-orders")}
            aria-label="Back to orders"
            className="p-2 -ml-2 text-slate-700 dark:text-zinc-200 hover:text-slate-900 dark:hover:text-white rounded-full hover:bg-slate-100 dark:hover:bg-zinc-800/60 transition cursor-pointer"
          >
            <FiArrowLeft size={20} />
          </button>

          <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
            Order Details
          </h1>

          <button
            onClick={() => setShowSupportModal(true)}
            className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#ff4d2d] dark:text-rose-500 hover:text-[#e03d1e] dark:hover:text-rose-400 transition cursor-pointer"
          >
            <FiHeadphones size={15} />
            <span>Support</span>
          </button>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-3.5">
        <div className="bg-white dark:bg-[#18181b] border border-slate-200/80 dark:border-zinc-800/80 rounded-2xl p-4 flex items-center justify-between gap-3 shadow-[0_2px_12px_-3px_rgba(0,0,0,0.04)] dark:shadow-sm transition-colors">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-orange-50 dark:bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center text-xl shrink-0">
              🛍️
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-zinc-100 truncate">
                {getStatusText(currentStatus)}
              </h3>
              {shopOrder?.deliveredAt && isDelivered && (
                <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5 font-medium">
                  Delivered on {formatPaymentDate(shopOrder.deliveredAt)}
                </p>
              )}
            </div>
          </div>

          {isActive && (
            <button
              onClick={() => navigate(`/track-order/${orderId}`)}
              className="px-3 py-1.5 rounded-xl bg-[#ff4d2d] hover:bg-[#e03d1e] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm shadow-orange-500/20 transition cursor-pointer shrink-0"
            >
              <FaMotorcycle size={13} />
              <span>Track Live</span>
            </button>
          )}
        </div>

        <div className="bg-white dark:bg-[#18181b] border border-slate-200/80 dark:border-zinc-800/80 rounded-2xl p-4 space-y-3.5 shadow-[0_2px_12px_-3px_rgba(0,0,0,0.04)] dark:shadow-sm transition-colors">
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-zinc-800/70">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-full overflow-hidden bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700/60 shrink-0 flex items-center justify-center">
                {shop?.image ? (
                  <img
                    src={shop.image}
                    alt={shop.name || "Restaurant"}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <FaStore size={18} className="text-slate-400 dark:text-zinc-400" />
                )}
              </div>

              <div className="min-w-0">
                <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-white truncate">
                  {shop?.name || "Restaurant"}
                </h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400 truncate mt-0.5 font-medium">
                  {shop?.address || "Location unavailable"}
                </p>
              </div>
            </div>

            {shopOrder?.owner?.mobile && (
              <a
                href={`tel:${shopOrder.owner.mobile}`}
                aria-label="Call restaurant"
                className="w-9 h-9 rounded-full border border-rose-200 dark:border-rose-500/40 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 flex items-center justify-center transition cursor-pointer shrink-0"
              >
                <FiPhone size={14} />
              </a>
            )}
          </div>

          <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-zinc-300 font-mono">
            <span>Order ID: #{orderId?.slice(-10)}</span>
            <button
              onClick={handleCopyOrderId}
              aria-label="Copy order ID"
              className="p-1 text-slate-400 hover:text-slate-700 dark:text-zinc-400 dark:hover:text-white transition cursor-pointer rounded"
              title="Copy Order ID"
            >
              {copiedId ? (
                <FiCheck size={13} className="text-emerald-500" />
              ) : (
                <FiCopy size={13} />
              )}
            </button>
          </div>

          <div className="space-y-2.5 pt-1">
            {shopOrder?.items?.map((item, index) => {
              const isNonVeg = isNonVegItem(item);
              return (
                <div
                  key={index}
                  className="flex items-center justify-between gap-3 text-xs sm:text-sm"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {isNonVeg ? (
                      <div className="w-3.5 h-3.5 border border-rose-600 flex items-center justify-center p-0.5 rounded-xs shrink-0 bg-transparent">
                        <div className="w-1.5 h-1.5 rounded-full bg-rose-600"></div>
                      </div>
                    ) : (
                      <div className="w-3.5 h-3.5 border border-emerald-500 flex items-center justify-center p-0.5 rounded-xs shrink-0 bg-transparent">
                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500"></div>
                      </div>
                    )}
                    <span className="font-medium text-slate-800 dark:text-zinc-100 truncate">
                      {item.quantity} x {item.name}
                    </span>
                  </div>

                  <span className="font-semibold text-slate-900 dark:text-zinc-100 shrink-0">
                    ₹{Number(item.price * item.quantity).toFixed(0)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white dark:bg-[#18181b] border border-slate-200/80 dark:border-zinc-800/80 rounded-2xl overflow-hidden shadow-[0_2px_12px_-3px_rgba(0,0,0,0.04)] dark:shadow-sm transition-colors">
          <div className="p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between pb-1">
              <div className="flex items-center gap-2">
                <FiFileText size={17} className="text-slate-500 dark:text-zinc-400" />
                <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-white">
                  Bill Summary
                </h3>
              </div>

              <button
                onClick={handleDownloadInvoice}
                aria-label="Download invoice receipt"
                className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-zinc-800 flex items-center justify-center text-rose-600 dark:text-rose-500 hover:text-rose-700 dark:hover:text-rose-400 transition cursor-pointer"
                title="Download Receipt"
              >
                <FiDownload size={16} />
              </button>
            </div>

            <div className="space-y-2 text-xs sm:text-sm text-slate-600 dark:text-zinc-400 pt-1">
              <div className="flex justify-between items-center">
                <span>Item total</span>
                <span className="text-slate-900 dark:text-zinc-200 font-medium">
                  ₹{Number(itemTotal).toFixed(2)}
                </span>
              </div>

              {gstTotal > 0 && (
                <div className="flex justify-between items-center">
                  <span>GST (govt. taxes)</span>
                  <span className="text-slate-900 dark:text-zinc-200 font-medium">
                    ₹{Number(gstTotal).toFixed(2)}
                  </span>
                </div>
              )}

              {packingFee > 0 && (
                <div className="flex justify-between items-center">
                  <span>Restaurant packaging</span>
                  <span className="text-slate-900 dark:text-zinc-200 font-medium">
                    ₹{Number(packingFee).toFixed(2)}
                  </span>
                </div>
              )}

              <div className="flex justify-between items-center">
                <span>Delivery partner fee</span>
                <span className="font-medium flex items-center gap-1.5">
                  {deliveryFee === 0 ? (
                    <span className="text-blue-600 dark:text-sky-400 font-bold">
                      {isGoldOrder && goldDeliverySaved > 0 ? `FREE • GOLD (₹${goldDeliverySaved} saved)` : "FREE"}
                    </span>
                  ) : (
                    <span className="text-slate-900 dark:text-zinc-200 font-medium">
                      ₹{Number(deliveryFee).toFixed(2)}
                    </span>
                  )}
                </span>
              </div>

              <div className="flex justify-between items-center">
                <span>Platform fee</span>
                <span className="text-slate-900 dark:text-zinc-200 font-medium">
                  ₹{Number(platformFee).toFixed(2)}
                </span>
              </div>

              <div className="border-t border-slate-200 dark:border-zinc-800/80 pt-3 mt-3 flex justify-between items-center">
                <span className="font-bold text-sm text-slate-900 dark:text-white">Grand total</span>
                <span className="font-bold text-sm text-slate-900 dark:text-white">
                  ₹{Number(grandTotal + (couponDiscount || 0) + (goldDiscount || 0)).toFixed(2)}
                </span>
              </div>

              {couponDiscount > 0 && (
                <div className="flex justify-between items-center text-blue-600 dark:text-sky-400 font-medium">
                  <span>Coupon applied - {couponCode}</span>
                  <span>- ₹{Number(couponDiscount).toFixed(2)}</span>
                </div>
              )}

              {goldDiscount > 0 && (
                <div className="flex justify-between items-center text-amber-600 dark:text-amber-400 font-bold">
                  <span>👑 Vingo Gold Extra Discount</span>
                  <span>- ₹{Number(goldDiscount).toFixed(2)}</span>
                </div>
              )}

              <div className="flex justify-between items-center pt-1 font-bold text-sm sm:text-base text-slate-900 dark:text-white">
                <span>Paid</span>
                <span>₹{Number(grandTotal).toFixed(2)}</span>
              </div>
            </div>
          </div>

          {totalSavings > 0 && (
            <div className="relative bg-[#1d4ed8] text-white px-4 py-2.5 shadow-inner">
              <div className="absolute -top-1.5 left-0 right-0 h-2 overflow-hidden leading-none pointer-events-none">
                <svg
                  viewBox="0 0 400 10"
                  className="w-full h-2 fill-[#1d4ed8]"
                  preserveAspectRatio="none"
                >
                  <path d="M0,10 L0,5 Q10,0 20,5 T40,5 T60,5 T80,5 T100,5 T120,5 T140,5 T160,5 T180,5 T200,5 T220,5 T240,5 T260,5 T280,5 T300,5 T320,5 T340,5 T360,5 T380,5 T400,5 L400,10 Z"></path>
                </svg>
              </div>
              <div className="flex items-center justify-center gap-2 text-xs sm:text-sm font-bold">
                <span>🥳</span>
                <span>You saved ₹{totalSavings.toFixed(2)} on this order!</span>
              </div>
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-[#18181b] border border-slate-200/80 dark:border-zinc-800/80 rounded-2xl p-4 sm:p-5 space-y-4 shadow-[0_2px_12px_-3px_rgba(0,0,0,0.04)] dark:shadow-sm transition-colors">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 flex items-center justify-center shrink-0 border border-slate-200 dark:border-zinc-700/60">
              <FiUser size={18} />
            </div>
            <div className="min-w-0">
              <h4 className="font-bold text-sm sm:text-base text-slate-900 dark:text-white truncate">
                {user?.fullName ||
                  deliveryAddress?.receiverName ||
                  "Account Holder"}
              </h4>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                {user?.mobile || deliveryAddress?.mobileNumber || "909372XXXX"}
              </p>
            </div>
          </div>

          <div className="space-y-3.5 pt-1 text-xs sm:text-sm">
            <div className="flex items-start gap-3">
              <div className="w-5 flex items-center justify-center mt-0.5 text-slate-400 dark:text-zinc-400 shrink-0">
                <FiCreditCard size={16} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <p className="text-slate-400 dark:text-zinc-400 text-xs">Payment method</p>
                    <p className="text-slate-800 dark:text-zinc-200 font-medium mt-0.5">
                      {order?.paymentMethod?.toLowerCase() === "online" || order?.paymentStatus === "paid" ? (
                        <span className="text-emerald-600 dark:text-emerald-400 font-bold inline-flex items-center gap-1">
                          <FiCheck size={14} className="stroke-[3]" />
                          <span>Paid via: Online (UPI / Card)</span>
                        </span>
                      ) : (
                        <span>Pay on Delivery (Cash / Online UPI)</span>
                      )}
                    </p>
                  </div>
                  {(order?.paymentMethod?.toLowerCase() === "cod" || order?.paymentMethod?.toLowerCase() === "cash on delivery") &&
                    order?.paymentStatus !== "paid" &&
                    isActive && (
                      <button
                        type="button"
                        disabled={isPayingOnline}
                        onClick={handlePayOnline}
                        className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 active:scale-95 text-white text-xs font-extrabold shadow-sm shadow-emerald-600/20 transition-all cursor-pointer disabled:opacity-60"
                      >
                        {isPayingOnline ? "Opening..." : `Pay ₹${Number(grandTotal).toFixed(2)} Online Now`}
                      </button>
                    )}
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-5 flex items-center justify-center mt-0.5 text-slate-400 dark:text-zinc-400 shrink-0">
                <FiCalendar size={16} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-slate-400 dark:text-zinc-400 text-xs">Payment date</p>
                <p className="text-slate-800 dark:text-zinc-200 font-medium mt-0.5">
                  {formatPaymentDate(order?.createdAt)}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-5 flex items-center justify-center mt-0.5 text-slate-400 dark:text-zinc-400 shrink-0">
                <FiMapPin size={16} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-slate-400 dark:text-zinc-400 text-xs">Delivery address</p>
                <p className="text-slate-800 dark:text-zinc-200 font-medium mt-0.5 leading-snug break-words">
                  {deliveryAddress?.flatNo && `${deliveryAddress.flatNo}, `}
                  {deliveryAddress?.buildingName &&
                    `${deliveryAddress.buildingName}, `}
                  {deliveryAddress?.streetArea ||
                    deliveryAddress?.address ||
                    deliveryAddress?.areaName ||
                    deliveryAddress?.city ||
                    "Address recorded"}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="pt-2 text-center text-slate-400 dark:text-zinc-500 text-xs space-y-1">
          <div className="flex items-center justify-center gap-1.5 font-serif italic text-sm text-slate-600 dark:text-zinc-400">
            <span>fssai</span>
          </div>
          <p className="text-[11px] font-mono">Lic. No. 22821039000924</p>
        </div>

        <div className="pt-2">
          <button
            onClick={handleDownloadInvoice}
            className="w-full py-3.5 rounded-2xl border border-rose-300 dark:border-rose-500/50 bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 font-bold text-sm flex items-center justify-center gap-2 transition active:scale-[0.99] cursor-pointer"
          >
            <FiDownload size={16} />
            <span>Invoice</span>
          </button>
        </div>
      </main>

      {showSupportModal && (
        <div className="fixed inset-0 z-50 bg-black/60 dark:bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-4">
          <div className="bg-white dark:bg-[#18181b] border border-slate-200 dark:border-zinc-800 rounded-3xl p-5 max-w-sm w-full text-center space-y-4 shadow-xl animate-in fade-in zoom-in-95 duration-200">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center text-xl mx-auto">
              <FiHeadphones />
            </div>
            <div>
              <h3 className="font-bold text-base text-slate-900 dark:text-white">
                Customer Support
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                Need help with Order #{orderId?.slice(-8)}? Our customer support
                team is active 24/7.
              </p>
            </div>
            <div className="space-y-2 pt-1">
              <a
                href="tel:1800123456"
                className="w-full py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs flex items-center justify-center gap-2 transition block"
              >
                <FiPhone size={14} />
                <span>Call Support (Toll-Free)</span>
              </a>
              <button
                onClick={() => setShowSupportModal(false)}
                className="w-full py-2.5 rounded-xl bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-300 font-bold text-xs transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default OrderDetails;