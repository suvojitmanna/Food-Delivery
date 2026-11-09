import { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";

const cardEntranceVariants = {
  hidden: { opacity: 0, y: 40 },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      type: "spring",
      stiffness: 140,
      damping: 18,
    },
  },
};

const CateGoryCard = ({ data }) => {
  const ref = useRef(null);

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });

  const imageY = useTransform(scrollYProgress, [0, 1], [20, -20]);

  const imageScale = useTransform(scrollYProgress, [0, 0.5, 1], [1, 1.08, 1]);

  return (
    <motion.div
      ref={ref}
      variants={cardEntranceVariants}
      whileHover={{
        scale: 1.04,
        y: -6,
      }}
      whileTap={{ scale: 0.97 }}
      className="w-[130px] h-[130px] sm:w-[160px] sm:h-[160px] md:w-[170px] md:h-[170px] rounded-[26px] border border-orange-100/70 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden relative group/card cursor-pointer flex-shrink-0 shadow-[0_10px_30px_-15px_rgba(226,55,68,0.1)] hover:shadow-[0_28px_55px_-14px_rgba(226,55,68,0.25)] transition-all duration-500"
    >

      <div className="absolute inset-0 overflow-hidden">
        <motion.img
          src={data?.image}
          alt={data?.category}
          style={{
            y: imageY,
            scale: imageScale,
          }}
          className="w-full h-[115%] object-cover will-change-transform"
          transition={{
            type: "spring",
            stiffness: 120,
          }}
        />

        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent opacity-60 group-hover/card:opacity-30 transition-all duration-500" />
      </div>

      <motion.div
        initial={{ y: 10, opacity: 0 }}
        whileInView={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.1 }}
        className="absolute bottom-3 left-3 right-3"
      >
        <div className="bg-white/85 dark:bg-zinc-900/85 backdrop-blur-xl border border-white/40 dark:border-zinc-700/60 rounded-2xl px-3 py-2.5 shadow-[0_10px_25px_rgba(0,0,0,0.1)] group-hover/card:bg-white dark:group-hover/card:bg-zinc-800 transition-all duration-300">
          <p className="text-[11px] sm:text-xs font-black tracking-wide text-center text-gray-900 dark:text-zinc-100 group-hover/card:text-[#E23744] transition-colors duration-300 truncate">
            {data?.category}
          </p>
        </div>
      </motion.div>

      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 -left-[120%] h-full w-[70%] rotate-12 bg-gradient-to-r from-transparent via-white/25 to-transparent group-hover/card:left-[140%] transition-all duration-1000" />
      </div>
    </motion.div>
  );
};

export default CateGoryCard;
