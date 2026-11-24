import { useState } from "react";
import { roles } from "../constants/roles";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { serverUrl } from "../config";
import { useDispatch, useSelector } from "react-redux";
import { setUserData } from "../redux/userSlice";

export default function RoleSelection() {
  const [selectedRole, setSelectedRole] = useState(null);
  const [hoveredRole, setHoveredRole] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const user = useSelector((state) => state.user.userData);
  const [mobile, setMobile] = useState(user?.mobile || "");

  const isGoogleUser = user?.authType === "google";
  const showMobileInput = isGoogleUser && !user?.mobile;

  const navigate = useNavigate();
  const dispatch = useDispatch();

  const handleSubmit = async () => {
    try {
      if (!selectedRole) return;

      if (showMobileInput && mobile.length !== 10) {
        alert("Enter a valid mobile number");
        return;
      }

      setIsSubmitting(true);

      const payload = {
        role: selectedRole,
      };

      if (showMobileInput) {
        payload.mobile = mobile;
      }

      const { data } = await axios.put(
        `${serverUrl}/api/user/update-role`,
        payload,
        {
          withCredentials: true,
        },
      );

      dispatch(setUserData(data.user));
      const targetRoleConfig = roles.find((r) => r.key === selectedRole);
      const currentPort = window.location.port;
      if (targetRoleConfig?.port && currentPort && currentPort !== targetRoleConfig.port) {
        window.location.href = `http://${window.location.hostname}:${targetRoleConfig.port}/`;
      } else {
        navigate("/");
      }
    } catch (error) {
      console.error("Update role error:", error.response?.data || error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const pageVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.08,
        delayChildren: 0.05,
      },
    },
  };

  const elementVariants = {
    hidden: { y: 25, opacity: 0, scale: 0.98 },
    visible: {
      y: 0,
      opacity: 1,
      scale: 1,
      transition: { type: "spring", stiffness: 220, damping: 22 },
    },
  };

  const activeColor =
    roles.find((r) => r.key === selectedRole)?.color || "#1a1a24";

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 sm:p-6 md:p-8 md:pt-3 bg-[#FAF9F6] dark:bg-[black] text-[#1a1a24] dark:text-zinc-100 font-sans box-border selection:bg-transparent transition-colors duration-200">
      <motion.div
        variants={pageVariants}
        initial="hidden"
        animate="visible"
        className="bg-white dark:bg-zinc-900 rounded-3xl shadow-2xl w-full max-w-[440px] p-6 sm:p-8 sm:pt-2 border border-gray-100 dark:border-zinc-800 flex flex-col justify-between transition-colors"
      >
        <div>

          <motion.div variants={elementVariants} className="mb-5">
            <h1 className="text-[28px] sm:text-[32px] font-black m-0 mb-2 text-[#1a1a24] dark:text-white tracking-tight">
              Choose Your Role
            </h1>
            <p className="text-sm sm:text-base text-gray-500 dark:text-zinc-400 m-0 font-medium leading-relaxed">
              Select how you want to use the platform to continue
            </p>
          </motion.div>

          <div className="flex flex-col gap-3.5 mb-5">
            {roles.map((role) => {
              const isSelected = selectedRole === role.key;
              const isHovered = hoveredRole === role.key;

              return (
                <motion.button
                  key={role.key}
                  variants={elementVariants}
                  onClick={() => setSelectedRole(role.key)}
                  onMouseEnter={() => setHoveredRole(role.key)}
                  onMouseLeave={() => setHoveredRole(null)}
                  whileTap={{ scale: 0.99 }}
                  className="relative flex items-center gap-4 p-4.5 rounded-2xl border-2 text-left cursor-pointer w-full text-inherit outline-none overflow-hidden transition-all duration-300"
                  style={{
                    borderColor: isSelected
                      ? role.color
                      : isHovered
                        ? "rgba(226, 55, 68, 0.4)"
                        : "rgba(128, 128, 128, 0.2)",
                    padding: "1.125rem",
                  }}
                >

                  <AnimatePresence>
                    {isSelected && (
                      <motion.div
                        layoutId="premiumGlowBg"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="absolute inset-0 z-0 pointer-events-none"
                        style={{ backgroundColor: `${role.color}15` }}
                        transition={{
                          type: "spring",
                          stiffness: 300,
                          damping: 28,
                        }}
                      />
                    )}
                  </AnimatePresence>

                  <div className="relative z-10 flex items-center gap-4 w-full">
                    <motion.span
                      animate={{
                        scale: isSelected ? 1.08 : isHovered ? 1.04 : 1,
                      }}
                      transition={{
                        type: "spring",
                        stiffness: 400,
                        damping: 20,
                      }}
                      className="text-[32px] sm:text-[34px] select-none filter drop-shadow-sm flex-shrink-0"
                    >
                      {role.icon}
                    </motion.span>

                    <div className="flex-1 min-w-0">
                      <div className="text-base sm:text-[17px] font-bold mb-0.5 text-gray-900 dark:text-white tracking-tight truncate">
                        {role.label}
                      </div>
                      <div className="text-[13px] sm:text-sm text-gray-500 dark:text-zinc-400 font-medium leading-normal">
                        {role.desc}
                      </div>
                    </div>

                    <div className="flex items-center justify-center w-5 h-5 rounded-full border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 flex-shrink-0">
                      {isSelected && (
                        <motion.div
                          layoutId="premiumActiveDot"
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: role.color }}
                          transition={{
                            type: "spring",
                            stiffness: 500,
                            damping: 26,
                          }}
                        />
                      )}
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </div>

        {isGoogleUser && (
          <motion.div variants={elementVariants} className="mb-5">
            <label className="block text-xs font-bold uppercase tracking-wider mb-2 text-gray-700 dark:text-zinc-300">
              Mobile Number
            </label>

            {user?.mobile ? (
              <input
                type="text"
                value={user.mobile}
                readOnly
                className="w-full h-12 rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 px-4 text-gray-700 dark:text-zinc-300 cursor-not-allowed"
              />
            ) : (
              <input
                type="tel"
                value={mobile}
                onChange={(e) =>
                  setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))
                }
                placeholder="Enter mobile number"
                className="w-full h-12 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-white px-4 outline-none focus:border-[#E23744]"
              />
            )}
          </motion.div>
        )}

        <motion.button
          variants={elementVariants}
          onClick={handleSubmit}
          disabled={!selectedRole || isSubmitting}
          whileTap={selectedRole && !isSubmitting ? { scale: 0.985 } : {}}
          animate={{
            backgroundColor: selectedRole
              ? activeColor
              : "rgba(128, 128, 128, 0.1)",
            color: selectedRole ? "#ffffff" : "rgba(128, 128, 128, 0.5)",
            boxShadow:
              selectedRole && !isSubmitting
                ? `0 14px 28px -8px ${activeColor}40`
                : "0 0px 0px rgba(0,0,0,0)",
          }}
          transition={{ type: "spring", stiffness: 260, damping: 24 }}
          className={`
            w-full p-4 rounded-xl text-[15px] font-bold border-none tracking-wide flex items-center justify-center min-h-[54px] transition-all
            ${selectedRole && !isSubmitting ? "cursor-pointer" : "cursor-not-allowed"}
          `}
        >
          {isSubmitting ? (
            <svg
              className="animate-spin h-5 w-5 text-white"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
          ) : (
            "Continue"
          )}
        </motion.button>
      </motion.div>
    </div>
  );
}
