import { useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { FiMapPin, FiCheck } from "react-icons/fi";

const OrderPlaced = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const addressData = location.state?.address;
  const orderId = location.state?.orderId;
  const isScheduled = location.state?.isScheduled;
  const scheduledDate = location.state?.scheduledDate;
  const scheduledTimeSlot = location.state?.scheduledTimeSlot;
  const displayAddress = addressData
    ? `${addressData.flatNo}, ${addressData.streetArea}`
    : "Your saved delivery address";

  const addressType = addressData?.addressType || "Home";

  useEffect(() => {
    const timer = setTimeout(() => {
      navigate(`/track-order/${orderId}`, { replace: true });
    }, 2500);

    return () => clearTimeout(timer);
  }, [navigate, orderId]);

  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#0c0c0e] text-slate-800 dark:text-zinc-100 flex flex-col items-center justify-center p-6 font-sans transition-colors duration-200">
      <div className="max-w-sm w-full flex flex-col items-center text-center">
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{
            type: "spring",
            stiffness: 260,
            damping: 20,
            delay: 0.1,
          }}
          className="w-24 h-24 bg-green-500 rounded-full flex items-center justify-center mb-6 shadow-xl shadow-green-500/30"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.3, duration: 0.2 }}
          >
            <FiCheck className="text-white text-5xl stroke-[3]" />
          </motion.div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
        >
          <h1 className="text-3xl font-black text-gray-900 dark:text-white mb-2">
            {isScheduled ? "Order Scheduled!" : "Order Placed!"}
          </h1>
          <p className="text-gray-500 dark:text-zinc-400 font-medium mb-8">
            {isScheduled
              ? `Scheduled for ${scheduledDate || "upcoming time"} (${scheduledTimeSlot || ""}). The restaurant will prepare it fresh for your window!`
              : "Sit tight! The restaurant is preparing your food."}
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          className="w-full bg-gray-50 dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-2xl p-4 flex items-start gap-3 text-left mb-8 shadow-sm"
        >
          <div className="bg-white dark:bg-zinc-800 p-2 rounded-full shadow-sm text-green-600 dark:text-green-400 mt-0.5">
            <FiMapPin size={18} />
          </div>
          <div>
            <h3 className="font-bold text-gray-900 dark:text-white text-sm mb-0.5">
              Delivering to {addressType}
            </h3>

            <p className="text-gray-600 dark:text-zinc-400 text-xs line-clamp-2 font-medium leading-relaxed">
              {displayAddress}
            </p>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1 }}
          className="flex flex-col items-center gap-3"
        >
          <div className="flex gap-1.5">
            {[0, 1, 2].map((i) => (
              <motion.div
                key={i}
                animate={{ scale: [1, 1.5, 1], opacity: [0.3, 1, 0.3] }}
                transition={{
                  duration: 1,
                  repeat: Infinity,
                  delay: i * 0.2,
                }}
                className="w-2 h-2 bg-green-500 rounded-full"
              />
            ))}
          </div>
          <p className="text-xs font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-widest">
            Redirecting to tracking
          </p>
        </motion.div>
      </div>
    </div>
  );
};

export default OrderPlaced;
