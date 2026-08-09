import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  FiX,
  FiCheck,
  FiClock,
  FiMessageSquare,
  FiHeart,
} from "react-icons/fi";
import { FaStar, FaUtensils } from "react-icons/fa";

const OrderDeliveredPopup = ({
  isOpen,
  onClose,
  deliveryBoy,
  shopName = "Restaurant",
  shopImage,
  deliveryTime = new Date(),
}) => {
  const navigate = useNavigate();

  const [deliveryRating, setDeliveryRating] = useState(0);
  const [hoverDeliveryRating, setHoverDeliveryRating] = useState(0);
  const [selectedDeliveryTags, setSelectedDeliveryTags] = useState([]);
  const [deliveryComment, setDeliveryComment] = useState("");
  const [selectedTip, setSelectedTip] = useState(0);

  const [restaurantRating, setRestaurantRating] = useState(0);
  const [hoverRestaurantRating, setHoverRestaurantRating] = useState(0);
  const [selectedRestaurantTags, setSelectedRestaurantTags] = useState([]);
  const [restaurantComment, setRestaurantComment] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [msgIndex, setMsgIndex] = useState(0);

  const redirectTimeoutRef = useRef(null);

  const successMessages = [
    "Your feedback fuels our passion! 🚀",
    "We love delivering happiness to you. 🎁",
    "You're the best part of Vingo! 🌟",
    "Stay awesome, stay hungry! 🍔",
  ];

  useEffect(() => {
    if (isOpen) {
      setDeliveryRating(0);
      setSelectedDeliveryTags([]);
      setDeliveryComment("");
      setSelectedTip(0);

      setRestaurantRating(0);
      setSelectedRestaurantTags([]);
      setRestaurantComment("");

      setIsSuccess(false);
      setMsgIndex(0);
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }

    return () => {
      document.body.style.overflow = "";
      if (redirectTimeoutRef.current) {
        clearTimeout(redirectTimeoutRef.current);
      }
    };
  }, [isOpen]);

  // Rotate success messages
  useEffect(() => {
    let interval;
    if (isSuccess) {
      interval = setInterval(() => {
        setMsgIndex((prev) => (prev + 1) % successMessages.length);
      }, 1200);
    }
    return () => clearInterval(interval);
  }, [isSuccess, successMessages.length]);

  // Delivery Tags
  const posDeliveryTags = [
    "Polite & Professional",
    "Lightning Fast",
    "Perfect Packaging",
    "Followed Instructions",
  ];
  const negDeliveryTags = [
    "Delayed",
    "Damaged Package",
    "Unprofessional",
    "Missing Items",
  ];
  const currentDeliveryTags =
    deliveryRating >= 4 ? posDeliveryTags : negDeliveryTags;

  // Restaurant Tags
  const posRestaurantTags = [
    "Delicious Taste",
    "Good Portion Size",
    "Great Packaging",
    "Fresh & Hot",
  ];
  const negRestaurantTags = [
    "Cold Food",
    "Spilled / Leaked",
    "Bad Taste",
    "Wrong Item",
  ];
  const currentRestaurantTags =
    restaurantRating >= 4 ? posRestaurantTags : negRestaurantTags;

  const tipOptions = [10, 20, 50, 100];

  const toggleDeliveryTag = (tag) => {
    setSelectedDeliveryTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  };

  const toggleRestaurantTag = (tag) => {
    setSelectedRestaurantTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  };

  const handleSkip = () => {
    onClose();
    navigate("/");
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    // Simulate API Call
    await new Promise((resolve) => setTimeout(resolve, 1500));

    console.log("Submission Data:", {
      deliveryPartner: {
        partnerId: deliveryBoy?._id,
        rating: deliveryRating,
        tags: selectedDeliveryTags,
        comment: deliveryComment,
        tip: selectedTip,
      },
      restaurant: {
        shopName,
        rating: restaurantRating,
        tags: selectedRestaurantTags,
        comment: restaurantComment,
      },
    });

    setIsSubmitting(false);
    setIsSuccess(true);

    redirectTimeoutRef.current = setTimeout(() => {
      onClose();
      navigate("/");
    }, 4500);
  };

  const formattedTime = new Date(deliveryTime).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  const canSubmit = deliveryRating > 0 || restaurantRating > 0;

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center md:items-center sm:p-4">
          {/* Glassmorphic Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            onClick={!isSubmitting && !isSuccess ? onClose : undefined}
            className="absolute inset-0 bg-zinc-900/60 backdrop-blur-md"
          />

          {/* Modal Container */}
          <motion.div
            initial={{ y: "100%", opacity: 0.5 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: "100%", opacity: 0 }}
            transition={{
              type: "spring",
              damping: 30,
              stiffness: 300,
              mass: 0.8,
            }}
            drag={!isSuccess ? "y" : false}
            dragConstraints={{ top: 0 }}
            dragElastic={0.1}
            onDragEnd={(_, info) => {
              if (info.offset.y > 150 && !isSubmitting && !isSuccess) onClose();
            }}
            className="relative w-full md:w-[500px] bg-white rounded-t-3xl md:rounded-3xl shadow-2xl shadow-black/40 overflow-hidden flex flex-col max-h-[92vh] md:max-h-[85vh] z-[101]"
          >
            {!isSuccess && (
              <div className="md:hidden absolute top-0 inset-x-0 h-8 flex justify-center items-center z-20">
                <div className="w-12 h-1.5 bg-zinc-300 rounded-full" />
              </div>
            )}

            {!isSuccess && (
              <button
                onClick={onClose}
                disabled={isSubmitting}
                aria-label="Close modal"
                className="absolute top-4 right-4 p-2.5 bg-zinc-100/80 hover:bg-zinc-200 rounded-full text-zinc-500 hover:text-zinc-800 transition-colors z-20 backdrop-blur-sm hidden md:flex"
              >
                <FiX size={18} strokeWidth={2.5} />
              </button>
            )}

            <AnimatePresence mode="wait">
              {!isSuccess ? (
                <motion.div
                  key="form"
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="flex flex-col flex-1 min-h-0 w-full"
                >
                  {/* Scrollable Area */}
                  <div className="flex-1 overflow-y-auto no-scrollbar pt-10 md:pt-8 pb-6">
                    {/* Header */}
                    <div className="px-6 md:px-8 flex flex-col items-center text-center mb-6">
                      <motion.div
                        initial={{ scale: 0.8, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ delay: 0.1, type: "spring" }}
                        className="w-16 h-16 bg-green-50 text-green-500 rounded-2xl flex items-center justify-center mb-3 shadow-sm border border-green-100 rotate-3"
                      >
                        <FiCheck
                          size={32}
                          strokeWidth={3}
                          className="-rotate-3"
                        />
                      </motion.div>
                      <h2 className="text-2xl font-bold text-zinc-900 tracking-tight">
                        Order Delivered
                      </h2>
                      <div className="flex items-center gap-1.5 mt-1.5 text-zinc-500 text-sm font-medium">
                        <FiClock size={14} />
                        <span>Dropped off safely at {formattedTime}</span>
                      </div>
                    </div>

                    <div className="px-6 md:px-8 space-y-8">
                      {/*SECTION 1: DELIVERY PARTNER*/}
                      <div className="border-b border-zinc-100 pb-8 space-y-5">
                        <div className="bg-zinc-50 rounded-2xl p-4 flex items-center gap-4 border border-zinc-100">
                          <div className="w-12 h-12 rounded-full bg-zinc-200 border border-black/5 overflow-hidden shrink-0">
                            {deliveryBoy?.profilePic ? (
                              <img
                                src={deliveryBoy.profilePic}
                                alt="Partner"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-zinc-500 font-semibold text-lg">
                                {deliveryBoy?.fullName?.charAt(0) || "D"}
                              </div>
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <h3 className="font-bold text-zinc-900 text-base truncate">
                              {deliveryBoy?.fullName || "Your Delivery Partner"}
                            </h3>
                            <p className="text-xs font-medium text-zinc-500">
                              Rate delivery experience
                            </p>
                          </div>
                        </div>

                        {/* Stars */}
                        <div className="flex justify-center gap-2">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              aria-label={`Rate delivery ${star} stars`}
                              onMouseEnter={() => setHoverDeliveryRating(star)}
                              onMouseLeave={() => setHoverDeliveryRating(0)}
                              onClick={() => {
                                setDeliveryRating(star);
                                setSelectedDeliveryTags([]);
                              }}
                              className="p-1 focus:outline-none transition-transform active:scale-95"
                            >
                              <FaStar
                                size={36}
                                className={`transition-all duration-200 ${
                                  star <=
                                  (hoverDeliveryRating || deliveryRating)
                                    ? "text-amber-400 drop-shadow-[0_2px_6px_rgba(251,191,36,0.4)] scale-105"
                                    : "text-zinc-200"
                                }`}
                              />
                            </button>
                          ))}
                        </div>

                        {/* Expandable Delivery Details */}
                        <AnimatePresence>
                          {deliveryRating > 0 && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: "auto" }}
                              exit={{ opacity: 0, height: 0 }}
                              className="space-y-5 overflow-hidden pt-2"
                            >
                              {/* Tags */}
                              <div>
                                <p className="text-xs font-semibold text-zinc-800 mb-2.5">
                                  {deliveryRating >= 4
                                    ? "What stood out?"
                                    : "What went wrong?"}
                                </p>
                                <div className="flex flex-wrap gap-2">
                                  {currentDeliveryTags.map((tag) => {
                                    const isSelected =
                                      selectedDeliveryTags.includes(tag);
                                    return (
                                      <button
                                        key={tag}
                                        onClick={() => toggleDeliveryTag(tag)}
                                        className={`px-3 py-2 rounded-xl text-xs font-medium transition-all duration-200 border ${
                                          isSelected
                                            ? "bg-zinc-900 border-zinc-900 text-white shadow-md"
                                            : "bg-white border-zinc-200 text-zinc-600 hover:border-zinc-300 hover:bg-zinc-50"
                                        }`}
                                      >
                                        {tag}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>

                              {/* Delivery Comment */}
                              <div className="relative">
                                <FiMessageSquare className="absolute top-3 left-3.5 text-zinc-400" />
                                <textarea
                                  placeholder="Note for delivery partner (optional)"
                                  value={deliveryComment}
                                  onChange={(e) =>
                                    setDeliveryComment(e.target.value)
                                  }
                                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl pl-10 pr-3 py-2.5 text-xs text-zinc-800 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-900 transition-all resize-none h-20"
                                />
                              </div>

                              {/* Tip Section */}
                              {deliveryRating >= 4 && (
                                <div className="bg-gradient-to-br from-amber-50 to-orange-50 rounded-2xl p-4 border border-amber-100/60">
                                  <div className="flex items-center gap-1.5 mb-3">
                                    <FiHeart
                                      className="text-amber-500 fill-amber-500"
                                      size={14}
                                    />
                                    <h4 className="font-bold text-zinc-900 text-xs">
                                      Add a tip for partner
                                    </h4>
                                  </div>
                                  <div className="flex gap-2">
                                    {tipOptions.map((amount) => (
                                      <button
                                        key={amount}
                                        onClick={() =>
                                          setSelectedTip(
                                            selectedTip === amount ? 0 : amount,
                                          )
                                        }
                                        className={`flex-1 py-2 rounded-lg font-bold text-xs transition-all border ${
                                          selectedTip === amount
                                            ? "bg-amber-500 border-amber-500 text-white shadow-md shadow-amber-500/20"
                                            : "bg-white border-amber-200/60 text-amber-700 hover:bg-amber-50"
                                        }`}
                                      >
                                        ₹{amount}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>

                      {/*SECTION 2: RESTAURANT*/}
                      <div className="space-y-5">
                        <div className="bg-zinc-50 rounded-2xl p-4 flex items-center gap-4 border border-zinc-100">
                          <div className="w-12 h-12 rounded-full bg-amber-100 border border-amber-200/50 flex items-center justify-center text-amber-600 shrink-0 overflow-hidden">
                            {shopImage ? (
                              <img
                                src={shopImage}
                                alt={shopName}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <FaUtensils size={18} />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <h3 className="font-bold text-zinc-900 text-base truncate">
                              {shopName}
                            </h3>
                            <p className="text-xs font-medium text-zinc-500">
                              Rate food & quality
                            </p>
                          </div>
                        </div>

                        {/* Stars */}
                        <div className="flex justify-center gap-2">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              aria-label={`Rate restaurant ${star} stars`}
                              onMouseEnter={() =>
                                setHoverRestaurantRating(star)
                              }
                              onMouseLeave={() => setHoverRestaurantRating(0)}
                              onClick={() => {
                                setRestaurantRating(star);
                                setSelectedRestaurantTags([]);
                              }}
                              className="p-1 focus:outline-none transition-transform active:scale-95"
                            >
                              <FaStar
                                size={36}
                                className={`transition-all duration-200 ${
                                  star <=
                                  (hoverRestaurantRating || restaurantRating)
                                    ? "text-amber-400 drop-shadow-[0_2px_6px_rgba(251,191,36,0.4)] scale-105"
                                    : "text-zinc-200"
                                }`}
                              />
                            </button>
                          ))}
                        </div>

                        {/* Expandable Restaurant Details */}
                        <AnimatePresence>
                          {restaurantRating > 0 && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: "auto" }}
                              exit={{ opacity: 0, height: 0 }}
                              className="space-y-5 overflow-hidden pt-2"
                            >
                              {/* Tags */}
                              <div>
                                <p className="text-xs font-semibold text-zinc-800 mb-2.5">
                                  {restaurantRating >= 4
                                    ? "What was good?"
                                    : "What can be improved?"}
                                </p>
                                <div className="flex flex-wrap gap-2">
                                  {currentRestaurantTags.map((tag) => {
                                    const isSelected =
                                      selectedRestaurantTags.includes(tag);
                                    return (
                                      <button
                                        key={tag}
                                        onClick={() => toggleRestaurantTag(tag)}
                                        className={`px-3 py-2 rounded-xl text-xs font-medium transition-all duration-200 border ${
                                          isSelected
                                            ? "bg-zinc-900 border-zinc-900 text-white shadow-md"
                                            : "bg-white border-zinc-200 text-zinc-600 hover:border-zinc-300 hover:bg-zinc-50"
                                        }`}
                                      >
                                        {tag}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>

                              {/* Restaurant Comment */}
                              <div className="relative">
                                <FiMessageSquare className="absolute top-3 left-3.5 text-zinc-400" />
                                <textarea
                                  placeholder={`Add a note for ${shopName} (optional)`}
                                  value={restaurantComment}
                                  onChange={(e) =>
                                    setRestaurantComment(e.target.value)
                                  }
                                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl pl-10 pr-3 py-2.5 text-xs text-zinc-800 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-900 transition-all resize-none h-20"
                                />
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>
                  </div>

                  {/* Sticky Bottom Action Bar */}
                  <div className="shrink-0 w-full p-4 md:p-5 bg-white/90 backdrop-blur-xl border-t border-zinc-100 z-20">
                    <div className="flex gap-3">
                      <button
                        onClick={handleSkip}
                        disabled={isSubmitting}
                        className="px-6 py-3.5 rounded-2xl font-semibold text-zinc-600 bg-zinc-100 hover:bg-zinc-200 transition-colors disabled:opacity-50 text-sm"
                      >
                        Skip
                      </button>
                      <motion.button
                        whileTap={
                          canSubmit && !isSubmitting ? { scale: 0.98 } : {}
                        }
                        onClick={handleSubmit}
                        disabled={!canSubmit || isSubmitting}
                        className={`flex-1 py-3.5 rounded-2xl font-semibold text-sm transition-all duration-300 flex items-center justify-center gap-2 ${
                          canSubmit
                            ? "bg-zinc-900 text-white shadow-xl shadow-zinc-900/20 hover:bg-zinc-800"
                            : "bg-zinc-100 text-zinc-400 cursor-not-allowed"
                        }`}
                      >
                        {isSubmitting ? (
                          <>
                            <div className="w-4 h-4 border-2 border-zinc-500 border-t-white rounded-full animate-spin" />
                            Submitting...
                          </>
                        ) : (
                          "Submit Feedback"
                        )}
                      </motion.button>
                    </div>
                  </div>
                </motion.div>
              ) : (
                /* --- SUCCESS VIEW --- */
                <motion.div
                  key="success"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex flex-col items-center justify-center h-full min-h-[480px] px-8 text-center bg-white"
                >
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{
                      type: "spring",
                      damping: 15,
                      stiffness: 200,
                      delay: 0.1,
                    }}
                    className="w-24 h-24 bg-green-50 text-green-500 rounded-full flex items-center justify-center mb-6 shadow-lg shadow-green-500/20"
                  >
                    <FiCheck size={48} strokeWidth={3} />
                  </motion.div>

                  <h2 className="text-2xl font-bold text-zinc-900 mb-2">
                    Thanks for submitting!
                  </h2>
                  <p className="text-lg font-medium text-amber-500 mb-8">
                    Thanks for choosing Vingo ❤️
                  </p>

                  <div className="h-8 mb-12 relative flex justify-center items-center w-full">
                    <AnimatePresence mode="wait">
                      <motion.p
                        key={msgIndex}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.3 }}
                        className="text-zinc-500 font-medium absolute"
                      >
                        {successMessages[msgIndex]}
                      </motion.p>
                    </AnimatePresence>
                  </div>

                  <div className="flex flex-col items-center gap-3 mt-4">
                    <div className="relative w-14 h-14 flex items-center justify-center">
                      <svg
                        className="absolute inset-0 w-full h-full text-zinc-100"
                        viewBox="0 0 40 40"
                      >
                        <circle
                          cx="20"
                          cy="20"
                          r="16"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="4"
                        />
                      </svg>
                      <svg
                        className="absolute inset-0 w-full h-full origin-center -rotate-90"
                        viewBox="0 0 40 40"
                      >
                        <motion.circle
                          cx="20"
                          cy="20"
                          r="16"
                          fill="none"
                          stroke="#10b981"
                          strokeWidth="4"
                          strokeLinecap="round"
                          initial={{ pathLength: 0 }}
                          animate={{ pathLength: 1 }}
                          transition={{ duration: 4.5, ease: "linear" }}
                        />
                      </svg>
                    </div>
                    <p className="text-xs font-semibold text-zinc-400 uppercase tracking-widest">
                      Redirecting
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default OrderDeliveredPopup;
