import { useRef, useState, useEffect } from "react";
import { FiChevronLeft, FiChevronRight } from "react-icons/fi";
import { category } from "../../category";

const InspirationSection = ({ city, selectedCategory, onSelectCategory }) => {
  const inspirationRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const checkScroll = () => {
    if (inspirationRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = inspirationRef.current;
      setCanScrollLeft(scrollLeft > 10);
      setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 10);
    }
  };

  useEffect(() => {
    const el = inspirationRef.current;
    if (el) {
      el.addEventListener("scroll", checkScroll);
      checkScroll();
      return () => el.removeEventListener("scroll", checkScroll);
    }
  }, []);

  const scroll = (direction) => {
    if (inspirationRef.current) {
      inspirationRef.current.scrollBy({
        left: direction === "left" ? -340 : 340,
        behavior: "smooth",
      });
      setTimeout(checkScroll, 350);
    }
  };

  return (
    <section className="w-full pl-2.5 relative overflow-hidden -mt-5">
      <div className="flex items-center justify-between mb-2">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            Inspiration for your first order
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mt-0.5 font-medium">
            Top categories handpicked for{" "}
            <span className="capitalize font-bold text-slate-800 dark:text-zinc-200">
              {city}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            disabled={!canScrollLeft}
            onClick={() => scroll("left")}
            aria-label="Previous categories"
            className={`w-9 h-9 rounded-full bg-slate-50 hover:bg-white dark:bg-zinc-800 shadow-xs border border-slate-200/80 dark:border-zinc-700 flex items-center justify-center transition-all ${canScrollLeft
              ? "text-slate-700 dark:text-zinc-200 hover:text-[#ff4d2d] hover:border-[#ff4d2d] cursor-pointer"
              : "text-slate-300 dark:text-zinc-700 cursor-not-allowed opacity-40"
              }`}
          >
            <FiChevronLeft size={18} />
          </button>
          <button
            disabled={!canScrollRight}
            onClick={() => scroll("right")}
            aria-label="Next categories"
            className={`w-9 h-9 rounded-full bg-slate-50 hover:bg-white dark:bg-zinc-800 shadow-xs border border-slate-200/80 dark:border-zinc-700 flex items-center justify-center transition-all ${canScrollRight
              ? "text-slate-700 dark:text-zinc-200 hover:text-[#ff4d2d] hover:border-[#ff4d2d] cursor-pointer"
              : "text-slate-300 dark:text-zinc-700 cursor-not-allowed opacity-40"
              }`}
          >
            <FiChevronRight size={18} />
          </button>
        </div>
      </div>

      <div
        ref={inspirationRef}
        className="flex items-center gap-6 sm:gap-8 overflow-x-auto scrollbar-none pt-2.5 scroll-smooth -mx-2 px-2"
      >
        {category.map((item) => {
          const isSelected = selectedCategory === item.category;
          return (
            <button
              key={item.category}
              onClick={() =>
                onSelectCategory(isSelected ? "All" : item.category)
              }
              className="flex flex-col items-center gap-2.5 flex-shrink-0 group cursor-pointer focus:outline-none"
            >
              <div
                className={`relative w-22 h-22 sm:w-28 sm:h-28 rounded-full overflow-hidden transition-all duration-300 shadow-xs ${isSelected
                  ? "ring-4 ring-[#ff4d2d] ring-offset-2 ring-offset-white dark:ring-offset-zinc-900 scale-105 shadow-md shadow-[#ff4d2d]/25"
                  : "ring-1 ring-slate-200/80 dark:ring-white/10 group-hover:shadow-md group-hover:scale-105 group-hover:ring-orange-200"
                  }`}
              >
                <img
                  src={item.image}
                  alt={item.category}
                  className="w-full h-full object-cover rounded-full group-hover:scale-110 transition-transform duration-500 ease-out"
                />
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/5 rounded-full transition-colors" />
              </div>
              <span
                className={`text-xs sm:text-sm transition-colors duration-200 text-center ${isSelected
                  ? "text-[#ff4d2d] font-bold"
                  : "text-slate-700 dark:text-zinc-300 group-hover:text-slate-950 dark:group-hover:text-white font-semibold"
                  }`}
              >
                {item.category}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
};

export default InspirationSection;
