import { useState } from "react";
import { motion } from "framer-motion";
import { IoEyeOutline, IoEyeOffOutline } from "react-icons/io5";
import { FcGoogle } from "react-icons/fc";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { serverUrl } from "../config";
import { FiUserPlus } from "react-icons/fi";
import toast from "react-hot-toast";
import { useDispatch } from "react-redux";
import { setUserData } from "../redux/userSlice";

const Signup = () => {
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullname] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mobile, setMobile] = useState("");

  const dispatch = useDispatch();
  const navigate = useNavigate();

  const handleSignup = async (e) => {
    e.preventDefault();
    try {
      const result = await axios.post(
        `${serverUrl}/api/auth/signup`,
        {
          fullName,
          email,
          password,
          mobile,
        },
        { withCredentials: true },
      );
      dispatch(setUserData(result.data.user));
      toast.success("Signup successful 🎉");
      setTimeout(() => {
        navigate("/select-role");
      }, 1000);
    } catch (error) {
      const errorMessage =
        error.response?.data?.message ||
        error.response?.data ||
        error.message ||
        "Something went wrong";
      toast.error(errorMessage);
    }
  };

  const isFormValid =
    fullName.trim() && email.trim() && mobile.trim() && password.length >= 6;

  const handleGoogleLogin = () => {
    try {
      window.location.href = `${serverUrl}/api/auth/google`;
    } catch (error) {
      console.error("Google signup error:", error.message);
      toast.error("Google Login Failed");
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
      className="min-h-screen w-full flex items-center justify-center p-4 bg-[#FAF9F6] dark:bg-[#0c0c0e] text-gray-800 dark:text-zinc-200 transition-colors duration-200"
    >
      <motion.div
        initial={{ y: 40, opacity: 0, scale: 0.95 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
        className="bg-white dark:bg-zinc-900 rounded-3xl shadow-2xl w-full max-w-md p-6 sm:p-8 border border-gray-100 dark:border-zinc-800 transition-colors"
      >

        <motion.h1
          initial={{ x: -30, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="text-3xl font-black mb-1 tracking-tight text-[#E23744]"
        >
          Vingo
        </motion.h1>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="text-gray-500 dark:text-zinc-400 mb-6 text-sm"
        >
          Create your account to get started with delicious food deliveries.
        </motion.p>

        <motion.form
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
        >

          <motion.div
            initial={{ x: -20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ delay: 0.5 }}
            className="mb-4"
          >
            <label
              htmlFor="fullName"
              className="block text-gray-700 dark:text-zinc-300 font-bold text-xs uppercase tracking-wider mb-1.5"
            >
              Full Name
            </label>

            <input
              id="fullName"
              type="text"
              placeholder="Enter your full name"
              className="w-full rounded-xl px-3.5 py-2.5 outline-none border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-zinc-500 focus:ring-2 focus:ring-[#E23744]/20 focus:border-[#E23744] transition-all duration-200 text-sm"
              required
              onChange={(e) => setFullname(e.target.value)}
              value={fullName}
            />
          </motion.div>

          <motion.div
            initial={{ x: 20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ delay: 0.6 }}
            className="mb-4"
          >
            <label
              htmlFor="email"
              className="block text-gray-700 dark:text-zinc-300 font-bold text-xs uppercase tracking-wider mb-1.5"
            >
              Email
            </label>

            <input
              id="email"
              type="email"
              placeholder="Enter your email"
              className="w-full rounded-xl px-3.5 py-2.5 outline-none border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-zinc-500 focus:ring-2 focus:ring-[#E23744]/20 focus:border-[#E23744] transition-all duration-200 text-sm"
              required
              onChange={(e) => setEmail(e.target.value)}
              value={email}
            />
          </motion.div>

          <motion.div
            initial={{ x: -20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ delay: 0.7 }}
            className="mb-4"
          >
            <label
              htmlFor="mobileNumber"
              className="block text-gray-700 dark:text-zinc-300 font-bold text-xs uppercase tracking-wider mb-1.5"
            >
              Mobile Number
            </label>

            <input
              id="mobileNumber"
              type="tel"
              placeholder="Enter your mobile number"
              pattern="[0-9]{10}"
              className="w-full rounded-xl px-3.5 py-2.5 outline-none border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-zinc-500 focus:ring-2 focus:ring-[#E23744]/20 focus:border-[#E23744] transition-all duration-200 text-sm"
              required
              onChange={(e) => setMobile(e.target.value)}
              value={mobile}
            />
          </motion.div>

          <motion.div
            initial={{ x: 20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ delay: 0.8 }}
            className="mb-4"
          >
            <label
              htmlFor="password"
              className="block text-gray-700 dark:text-zinc-300 font-bold text-xs uppercase tracking-wider mb-1.5"
            >
              Password
            </label>

            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password (min 6 chars)"
                minLength={6}
                autoComplete="new-password"
                className="w-full rounded-xl pl-3.5 pr-10 py-2.5 outline-none border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-zinc-500 focus:ring-2 focus:ring-[#E23744]/20 focus:border-[#E23744] transition-all duration-200 text-sm"
                required
                onChange={(e) => setPassword(e.target.value)}
                value={password}
              />

              <motion.button
                whileTap={{ scale: 0.9 }}
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 dark:text-zinc-500 hover:text-gray-600 dark:hover:text-zinc-300 cursor-pointer"
              >
                {showPassword ? (
                  <IoEyeOutline size={20} />
                ) : (
                  <IoEyeOffOutline size={20} />
                )}
              </motion.button>
            </div>
          </motion.div>

          <motion.button
            whileHover={isFormValid ? { scale: 1.01 } : {}}
            whileTap={isFormValid ? { scale: 0.98 } : {}}
            type="submit"
            disabled={!isFormValid}
            className={`
              w-full text-white font-bold py-3 rounded-xl shadow-md transition-all flex items-center justify-center gap-2
              disabled:bg-gray-300 dark:disabled:bg-zinc-800 disabled:text-gray-400 dark:disabled:text-zinc-600 disabled:cursor-not-allowed disabled:shadow-none
              ${isFormValid ? "bg-[#E23744] hover:bg-[#d02835] shadow-[#E23744]/25 cursor-pointer" : ""}
            `}
            onClick={handleSignup}
          >
            <motion.span
              animate={
                isFormValid ? { rotate: [0, 10, -10, 0] } : { rotate: 0 }
              }
              transition={{
                duration: 1.2,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            >
              <FiUserPlus size={20} />
            </motion.span>

            <motion.span
              animate={isFormValid ? { opacity: [1, 0.8, 1] } : { opacity: 1 }}
              transition={{
                duration: 1.2,
                repeat: Infinity,
              }}
            >
              Sign Up
            </motion.span>
          </motion.button>

          <motion.button
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.98 }}
            type="button"
            className="w-full mt-3 flex items-center justify-center gap-2 border border-gray-200 dark:border-zinc-700/80 rounded-xl px-4 py-2.5 transition-colors duration-200 cursor-pointer bg-white dark:bg-zinc-800/90 text-gray-700 dark:text-zinc-200 hover:bg-gray-50 dark:hover:bg-zinc-700/80 hover:border-gray-300 dark:hover:border-zinc-600 font-medium text-sm shadow-sm"
            onClick={handleGoogleLogin}
          >
            <FcGoogle size={20} />
            <span>Sign in with Google</span>
          </motion.button>

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1 }}
            className="text-center mt-5 text-xs text-gray-500 dark:text-zinc-400"
          >
            Already have an account?{" "}
            <span
              className="text-[#E23744] font-bold cursor-pointer hover:underline"
              onClick={() => navigate("/signin")}
            >
              Sign in
            </span>
          </motion.p>
        </motion.form>
      </motion.div>
    </motion.div>
  );
};

export default Signup;
