import { useMemo, useEffect, useState } from "react";
import {
  FiPhone,
  FiMapPin,
  FiClock,
  FiBox,
  FiCheckCircle,
  FiHelpCircle,
  FiShoppingBag,
  FiNavigation,
} from "react-icons/fi";
import { FaMotorcycle } from "react-icons/fa";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import Boy from "../assets/scooter.png";
import Routing from "./routing";

const deliveryIcon = new L.Icon({
  iconUrl: Boy,
  iconSize: [45, 45],
  iconAnchor: [22, 45],
});

const customerIcon = L.divIcon({
  className: "",
  html: `<div style="width:34px;height:34px;border-radius:9999px;background:#10b981;border:3px solid #ffffff;box-shadow:0 4px 12px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;color:#fff;font-weight:900;font-size:14px;">📍</div>`,
  iconSize: [34, 34],
  iconAnchor: [17, 34],
});

const MapUpdater = ({ center }) => {
  const map = useMap();
  useEffect(() => {
    if (center[0] !== 0 && center[1] !== 0) {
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

const DeliveryBoyTrackOrder = ({ currentOrder }) => {
  const [progressWidth, setProgressWidth] = useState(0);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [routeInfo, setRouteInfo] = useState({
    distance: 0,
    duration: 0,
  });

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const deliveryBoyLat = Number(currentOrder?.deliveryBoyLocation?.lat);
  const deliveryBoyLon = Number(currentOrder?.deliveryBoyLocation?.lon);
  const customerLat = Number(currentOrder?.customerLocation?.lat);
  const customerLon = Number(currentOrder?.customerLocation?.lon);

  const isLocationValid =
    !isNaN(deliveryBoyLat) &&
    !isNaN(deliveryBoyLon) &&
    !isNaN(customerLat) &&
    !isNaN(customerLon);

  const shopOrder = currentOrder?.shopOrder;
  const shopOrderStatus = shopOrder?.status;

  const estimatedTime = useMemo(() => {
    if (!isLocationValid) return "--";
    const minsPerKm = 3;
    const distanceKm = calculateDistance(
      deliveryBoyLat,
      deliveryBoyLon,
      customerLat,
      customerLon,
    );
    if (distanceKm !== null && !isNaN(distanceKm)) {
      const mins = Math.ceil(distanceKm * minsPerKm);
      return mins <= 0 ? 1 : mins;
    }
    return "--";
  }, [isLocationValid, deliveryBoyLat, deliveryBoyLon, customerLat, customerLon]);

  const timeline = useMemo(() => {
    const currentStatus = (shopOrderStatus || "pending").toLowerCase();
    const steps = [
      { id: "pending", label: "Order Placed" },
      { id: "accepted", label: "Accepted" },
      { id: "preparing", label: "Preparing" },
      { id: "picked", label: "Picked Up" },
      { id: "out for delivery", label: "Out for Delivery" },
      { id: "delivered", label: "Delivered" },
    ];

    let currentIndex = steps.findIndex(
      (s) =>
        s.id === currentStatus ||
        (s.id === "accepted" && currentStatus === "confirmed") ||
        (s.id === "preparing" && currentStatus === "processing") ||
        (s.id === "picked" &&
          (currentStatus === "pickup" ||
            currentStatus === "ready" ||
            currentStatus === "picked_up")),
    );
    if (currentIndex === -1) currentIndex = 0;

    return steps.map((step, index) => ({
      ...step,
      completed: index < currentIndex,
      active: index === currentIndex,
    }));
  }, [shopOrderStatus]);

  useEffect(() => {
    const updateProgress = () => {
      if (!shopOrder) return;

      if (shopOrder.status?.toLowerCase() === "delivered") {
        setProgressWidth(100);
        return;
      }

      const activeIndex = timeline.findIndex((t) => t.active);
      const minProgress = (activeIndex / timeline.length) * 100;
      const maxProgress = ((activeIndex + 1) / timeline.length) * 100;

      if (!shopOrder.createdAt || estimatedTime === "--") {
        setProgressWidth(maxProgress);
        return;
      }

      const createdTime = new Date(shopOrder.createdAt).getTime();
      const now = Date.now();
      const elapsedMs = Math.max(0, now - createdTime);
      const remainingMs = estimatedTime * 60 * 1000;
      const totalMs = elapsedMs + remainingMs;

      let calculatedProgress = (elapsedMs / totalMs) * 100;

      if (calculatedProgress < minProgress)
        calculatedProgress = minProgress + 2;
      if (calculatedProgress > maxProgress)
        calculatedProgress = maxProgress - 2;

      setProgressWidth(calculatedProgress);
    };

    updateProgress();
    const interval = setInterval(updateProgress, 10000);
    return () => clearInterval(interval);
  }, [shopOrder, timeline, estimatedTime]);

  if (!currentOrder) {
    return (
      <div className="w-full py-16 flex items-center justify-center font-medium text-slate-500 dark:text-zinc-400">
        Loading active delivery...
      </div>
    );
  }

  if (!isLocationValid) {
    return (
      <div className="w-full py-16 flex items-center justify-center text-[#E23744] font-semibold">
        Location data is currently unavailable
      </div>
    );
  }

  const { shop, deliveryAddress, orderId } = currentOrder;
  const boyPosition = [deliveryBoyLat, deliveryBoyLon];
  const customerPosition = [customerLat, customerLon];

  const getProgressDetails = (status) => {
    const stat = status?.toLowerCase() || "processing";

    if (stat.includes("place") || stat === "pending") {
      return { width: 15, label: "Order Placed" };
    }
    if (stat.includes("accept")) {
      return { width: 45, label: "Order Accepted" };
    }
    if (stat.includes("prepar")) {
      return { width: 45, label: "Food Preparing" };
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

  const { label: statusLabel } = getProgressDetails(shopOrder?.status);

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

  const formatTimeWithSeconds = (date) => {
    return date.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  };

  const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${customerLat},${customerLon}`;

  return (
    <div className="w-full flex flex-col gap-4">
      <div className="w-full bg-gradient-to-br from-[#18181b] via-[#271216] to-[#18181b] rounded-3xl p-5 sm:p-6 text-white shadow-xl relative overflow-hidden border border-white/10">
        <div className="absolute top-0 right-0 w-36 h-36 bg-[#E23744]/25 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none" />
        <div className="relative z-10">
          <div className="flex justify-between items-start gap-3 mb-5">
            <div>
              <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider bg-[#E23744] text-white px-2.5 py-0.5 rounded-full">
                  <FiCheckCircle size={12} />
                  {statusLabel}
                </span>
                {(currentOrder?.isGoldOrder || currentOrder?.isVipPriority) && (
                  <span className="text-[10px] font-black uppercase tracking-wider text-amber-950 bg-gradient-to-r from-amber-300 to-yellow-400 border border-amber-200 px-2.5 py-0.5 rounded-full">
                    👑 GOLD VIP
                  </span>
                )}
                {shopOrder?.updatedAt && (
                  <span className="text-zinc-300 text-[11px] font-semibold bg-white/10 px-2 py-0.5 rounded-full border border-white/10">
                    {new Date(shopOrder.updatedAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-6 sm:gap-8 mt-3">
                <div>
                  <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-widest">
                    Distance
                  </p>
                  <p className="text-lg sm:text-xl font-black tabular-nums">
                    {routeInfo.distance > 0
                      ? `${routeInfo.distance.toFixed(1)} km`
                      : `${calculateDistance(
                        deliveryBoyLat,
                        deliveryBoyLon,
                        customerLat,
                        customerLon,
                      )?.toFixed(1) || 0
                      } km`}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-widest">
                    ETA
                  </p>
                  <p className="text-lg sm:text-xl font-black text-emerald-400 tabular-nums">
                    {durationInMinutes} min
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-col items-end gap-2 shrink-0">
              <p className="flex items-center gap-1 text-[10px] text-zinc-400 font-medium font-mono">
                <FiClock size={11} />
                {formatTimeWithSeconds(currentTime)}
              </p>
              <div className="bg-white/10 backdrop-blur-md rounded-2xl px-3.5 py-2.5 flex flex-col items-center justify-center border border-white/10 min-w-[96px]">
                <FaMotorcycle size={19} className="text-[#E23744] mb-1" />
                <p className="text-[9px] text-zinc-400 uppercase tracking-widest font-bold">
                  Drop By
                </p>
                <p className="text-sm font-black text-white tracking-wide tabular-nums">
                  {durationInMinutes === "--"
                    ? "--:--"
                    : formatTime(expectedDeliveryTime)}
                </p>
              </div>
            </div>
          </div>

          <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#E23744] to-emerald-400 rounded-full relative overflow-hidden transition-all duration-1000 ease-out"
              style={{ width: `${progressWidth}%` }}
            >
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent w-full animate-[shimmer_2s_infinite]" />
            </div>
          </div>
        </div>
      </div>

      <div className="w-full h-[34vh] min-h-[240px] sm:h-[360px] bg-slate-200 dark:bg-zinc-900 relative rounded-3xl overflow-hidden shadow-sm border border-gray-200 dark:border-zinc-800 z-0">
        {(boyPosition[0] !== 0 || customerPosition[0] !== 0) && (
          <MapContainer
            center={boyPosition}
            zoom={15}
            style={{ width: "100%", height: "100%" }}
            zoomControl={false}
          >
            <MapUpdater center={boyPosition} />
            <TileLayer
              attribution="© OpenStreetMap contributors"
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <Routing
              start={[
                currentOrder.deliveryBoyLocation.lat,
                currentOrder.deliveryBoyLocation.lon,
              ]}
              end={[
                currentOrder.customerLocation.lat,
                currentOrder.customerLocation.lon,
              ]}
              onRouteFound={setRouteInfo}
            />
            <Marker position={boyPosition} icon={deliveryIcon}>
              <Popup>You (Delivery Partner)</Popup>
            </Marker>
            <Marker position={customerPosition} icon={customerIcon}>
              <Popup>{deliveryAddress?.receiverName || "Customer"}</Popup>
            </Marker>
          </MapContainer>
        )}

        <a
          href={googleMapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="absolute bottom-3 right-3 z-[400] inline-flex items-center gap-2 bg-[#18181b]/95 hover:bg-black text-white text-xs font-black uppercase tracking-wider px-4 py-2.5 rounded-2xl shadow-lg border border-white/15 transition active:scale-95"
        >
          <FiNavigation size={14} className="text-[#E23744]" />
          Navigate
        </a>
      </div>

      <div className="bg-white dark:bg-zinc-900 rounded-3xl p-4 sm:p-5 shadow-sm border border-gray-200/80 dark:border-zinc-800 flex items-start gap-3.5">
        <div className="w-10 h-10 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center shrink-0">
          <FiMapPin size={20} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex justify-between items-center mb-1 gap-2">
            <h4 className="text-[10px] font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-widest">
              Drop Location
            </h4>
            {deliveryAddress?.addressType && (
              <span className="text-[10px] font-black text-[#E23744] bg-rose-50 dark:bg-rose-950/40 px-2 py-0.5 rounded-md uppercase">
                {deliveryAddress.addressType}
              </span>
            )}
          </div>

          <p className="font-black text-gray-900 dark:text-white text-base capitalize mb-0.5 truncate">
            {deliveryAddress?.receiverName}
          </p>
          <p className="text-xs sm:text-sm font-medium text-gray-500 dark:text-zinc-400 leading-snug break-words">
            {deliveryAddress?.flatNo}, {deliveryAddress?.buildingName}
            <br />
            {deliveryAddress?.streetArea}
          </p>
          {deliveryAddress?.mobileNumber && (
            <p className="text-xs font-bold text-gray-700 dark:text-zinc-300 mt-2 flex items-center gap-1.5">
              <FiPhone size={12} className="text-emerald-500" /> +91{" "}
              {deliveryAddress.mobileNumber}
            </p>
          )}
        </div>
        {deliveryAddress?.mobileNumber && (
          <a
            href={`tel:${deliveryAddress.mobileNumber}`}
            aria-label="Call customer"
            className="w-10 h-10 shrink-0 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors"
          >
            <FiPhone size={17} />
          </a>
        )}
      </div>

      <div className="bg-white dark:bg-zinc-900 rounded-3xl p-4 sm:p-5 shadow-sm border border-gray-200/80 dark:border-zinc-800">
        <div className="flex items-center gap-3 mb-4 pb-4 border-b border-gray-100 dark:border-zinc-800 w-full">
          <div className="w-11 h-11 bg-gray-50 dark:bg-zinc-800 rounded-2xl overflow-hidden border border-gray-100 dark:border-zinc-700 shrink-0 flex items-center justify-center">
            {shop?.image ? (
              <img
                src={shop.image}
                alt={shop.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <FiShoppingBag size={18} className="text-gray-400" />
            )}
          </div>

          <div className="flex-1 min-w-0">
            <p className="text-[10px] font-black uppercase tracking-widest text-[#E23744]">
              Pickup Restaurant
            </p>
            <h3 className="font-black text-gray-900 dark:text-white text-base capitalize truncate">
              {shop?.name}
            </h3>
            <p className="text-[11px] font-mono text-gray-500 dark:text-zinc-400 uppercase tracking-wider">
              Order #{orderId?.slice(-8)}
            </p>
          </div>
          {currentOrder?.shopMobile && (
            <a
              href={`tel:${currentOrder.shopMobile}`}
              aria-label="Call restaurant"
              className="w-10 h-10 shrink-0 rounded-full bg-rose-50 dark:bg-rose-950/40 text-[#E23744] flex items-center justify-center hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-colors"
            >
              <FiPhone size={17} />
            </a>
          )}
        </div>

        <div className="space-y-3">
          <h4 className="text-[10px] font-black text-gray-400 dark:text-zinc-500 uppercase tracking-widest flex items-center gap-1.5">
            <FiBox size={12} /> Items in Bag
          </h4>
          {shopOrder?.items?.map((item, index) => (
            <div
              key={index}
              className="flex justify-between items-center border-b border-dashed border-gray-100 dark:border-zinc-800 pb-2.5 last:border-0 last:pb-0 gap-2"
            >
              <div className="flex items-center gap-3 min-w-0">
                {item.image && (
                  <div className="w-9 h-9 rounded-xl overflow-hidden shrink-0 bg-gray-50 dark:bg-zinc-800 border border-gray-100 dark:border-zinc-700">
                    <img
                      src={item.image}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <div className="flex flex-col min-w-0">
                  <span className="font-bold text-sm text-gray-800 dark:text-zinc-200 capitalize truncate">
                    {item.name || "Item"}
                  </span>
                  <span className="text-xs text-gray-400 dark:text-zinc-500 font-medium">
                    ₹{item.price}
                  </span>
                </div>
              </div>
              <span className="font-black text-gray-900 dark:text-white bg-gray-100 dark:bg-zinc-800 px-2.5 py-1 rounded-xl text-xs shrink-0">
                ×{item.quantity}
              </span>
            </div>
          ))}
          <div className="pt-3 mt-2 border-t border-gray-100 dark:border-zinc-800 flex justify-between items-center">
            <span className="font-bold text-sm text-gray-500 dark:text-zinc-400">
              Order Subtotal
            </span>
            <span className="font-black text-gray-900 dark:text-white text-base tabular-nums">
              ₹{shopOrder?.subtotal}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between bg-zinc-900 dark:bg-zinc-950 text-white rounded-3xl p-4 shadow-sm border border-zinc-800">
        <div className="flex items-center gap-3">
          <FiHelpCircle size={22} className="text-[#E23744] shrink-0" />
          <div>
            <h4 className="font-black text-sm">Rider Support</h4>
            <p className="text-[11px] text-zinc-400 font-medium">
              Need help with pickup or drop?
            </p>
          </div>
        </div>
        <button
          type="button"
          className="px-4 py-2 bg-white/10 hover:bg-white/20 transition-colors rounded-xl font-bold text-xs cursor-pointer shrink-0"
        >
          Get Help
        </button>
      </div>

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

export default DeliveryBoyTrackOrder;
