import { useRef, useState, useEffect, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import { FiChevronDown, FiCheck } from "react-icons/fi";
import { motion, AnimatePresence } from "framer-motion";

const FilterDropdown = ({
  id,
  label,
  icon,
  value,
  options,
  onChange,
  openFilter,
  setOpenFilter,
  defaultValue = "",
}) => {
  const isOpen = openFilter === id;
  const isFiltered = Boolean(value && value !== defaultValue);
  const buttonRef = useRef(null);
  const [coords, setCoords] = useState({ top: 0, left: 0 });

  const calculateCoords = () => {
    if (!buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const dropdownWidth = 216;
    let left = rect.left;
    if (left + dropdownWidth > window.innerWidth - 16) {
      left = Math.max(16, window.innerWidth - dropdownWidth - 16);
    }
    setCoords({
      top: rect.bottom + 8,
      left: Math.max(16, left),
    });
  };

  const toggleOpen = () => {
    if (isOpen) {
      setOpenFilter(null);
    } else {
      calculateCoords();
      setOpenFilter(id);
    }
  };

  useLayoutEffect(() => {
    if (isOpen) {
      calculateCoords();
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const handleScrollOrResize = () => {
      setOpenFilter(null);
    };

    window.addEventListener("scroll", handleScrollOrResize, { passive: true, capture: true });
    window.addEventListener("resize", handleScrollOrResize, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, [isOpen, setOpenFilter]);

  return (
    <div className="relative shrink-0">
      <button
        ref={buttonRef}
        type="button"
        onClick={toggleOpen}
        className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-xs whitespace-nowrap ${isFiltered
          ? "border-[#ff4d2d] bg-orange-50 dark:bg-orange-950/30 text-[#ff4d2d]"
          : "border-slate-200/90 dark:border-zinc-700 text-slate-700 dark:text-zinc-300 bg-white dark:bg-zinc-900 hover:border-slate-300 hover:bg-slate-50/60"
          }`}
      >
        {icon}
        <span>{value || label}</span>
        <FiChevronDown className={`transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
      </button>

      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {isOpen && (
              <>
                <div
                  className="fixed inset-0 z-[9998]"
                  onClick={() => setOpenFilter(null)}
                />
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.96 }}
                  transition={{ duration: 0.15 }}
                  style={{
                    position: "fixed",
                    top: `${coords.top}px`,
                    left: `${coords.left}px`,
                    zIndex: 9999,
                  }}
                  className="w-[180px] bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-2xl shadow-2xl py-1.5 overflow-hidden"
                >
                  {options.map((option) => {
                    const isSelected = value === option.value || (!value && option.value === defaultValue);
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => {
                          onChange(option.value);
                          setOpenFilter(null);
                        }}
                        className={`w-full px-3.5 py-2.5 text-left text-xs font-bold flex items-center gap-2.5 transition-colors cursor-pointer border-b border-slate-100 dark:border-zinc-800/60 last:border-b-0 ${isSelected
                          ? "text-[#ff4d2d] bg-orange-50/80 dark:bg-orange-950/30"
                          : "text-slate-700 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800/60"
                          }`}
                      >
                        {option.icon && (
                          <span className="text-[14px] shrink-0 flex items-center justify-center">
                            {option.icon}
                          </span>
                        )}
                        <span className="truncate">{option.label}</span>

                        {isSelected && (
                          <FiCheck className="text-[#ff4d2d] ml-auto shrink-0" size={14} />
                        )}
                      </button>
                    );
                  })}
                </motion.div>
              </>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
};

export default FilterDropdown;
