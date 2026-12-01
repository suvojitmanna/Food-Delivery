import { useEffect, useState } from "react";
import axios from "axios";
import { FiCheck, FiCopy, FiTag } from "react-icons/fi";
import { glassToast, serverUrl } from "../../config";
import { normalizeCoupons } from "../../utils/dummyCoupons";

const LiveOffersBanner = ({ onNavigate }) => {
  const [coupons, setCoupons] = useState([]);
  const [copiedCode, setCopiedCode] = useState("");

  useEffect(() => {
    let ignore = false;
    const fetchAllOffers = async () => {
      try {
        const { data } = await axios.get(`${serverUrl}/api/coupon/available`, {
          params: { includeShopOffers: "true" },
          withCredentials: true,
        });
        if (!ignore && data.success && Array.isArray(data.coupons)) {
          setCoupons(normalizeCoupons(data.coupons));
        }
      } catch {
        if (!ignore) setCoupons([]);
      }
    };

    fetchAllOffers();
    const handleRefresh = () => fetchAllOffers();
    window.addEventListener("coupons-updated", handleRefresh);
    return () => {
      ignore = true;
      window.removeEventListener("coupons-updated", handleRefresh);
    };
  }, []);

  if (coupons.length === 0) return null;

  const handleCopy = (code, e) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    glassToast(`Coupon "${code}" copied! Apply at checkout.`, "success");
    setTimeout(() => setCopiedCode(""), 2000);
  };

  return (
    <section className="w-full -mt-2">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-[#E23744] flex items-center justify-center">
            <FiTag size={14} />
          </span>
          <div>
            <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight">
              Live Coupons &amp; Promo Deals
            </h2>
          </div>
        </div>
        <span className="text-[11px] font-bold text-slate-500 dark:text-zinc-400">
          {coupons.length} {coupons.length === 1 ? "offer" : "offers"} live
        </span>
      </div>

      <div className="flex items-stretch gap-3 overflow-x-auto scrollbar-none pb-1">
        {coupons.map((coupon) => {
          const isShopOffer = coupon.scope === "shop" && coupon.shop?._id;
          const isCopied = copiedCode === coupon.code;
          const headline =
            coupon.discountType === "percentage"
              ? `${coupon.discountValue}% OFF${coupon.maxDiscount > 0 ? ` up to ₹${coupon.maxDiscount}` : ""}`
              : `Flat ₹${coupon.discountValue} OFF`;

          return (
            <div
              key={coupon.id}
              onClick={() => {
                if (isShopOffer && onNavigate) {
                  onNavigate(`/menu/${coupon.shop._id}`);
                }
              }}
              className={`min-w-[240px] max-w-[280px] shrink-0 rounded-2xl p-3.5 border border-orange-200/80 dark:border-zinc-800 bg-gradient-to-br from-white via-orange-50/40 to-rose-50/50 dark:from-zinc-900 dark:via-zinc-900 dark:to-rose-950/20 shadow-xs flex flex-col justify-between gap-2.5 transition-all ${
                isShopOffer ? "cursor-pointer hover:border-[#E23744]/60 hover:shadow-md" : ""
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="inline-block text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-rose-100/90 dark:bg-rose-500/15 text-[#E23744] dark:text-rose-400">
                    {headline}
                  </span>
                  <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white mt-1.5 truncate">
                    {coupon.title}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400 font-medium truncate">
                    {isShopOffer ? `Valid at ${coupon.shop.name}` : "Valid on all restaurants"}
                    {coupon.minOrderValue > 0 ? ` • Min ₹${coupon.minOrderValue}` : ""}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-dashed border-orange-200/80 dark:border-zinc-800">
                <span className="font-mono font-black text-xs uppercase tracking-wider text-slate-800 dark:text-zinc-100">
                  {coupon.code}
                </span>
                <button
                  type="button"
                  onClick={(e) => handleCopy(coupon.code, e)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-[11px] font-bold text-[#E23744] dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-zinc-700 cursor-pointer transition"
                >
                  {isCopied ? <FiCheck size={12} /> : <FiCopy size={12} />}
                  <span>{isCopied ? "Copied" : "Copy"}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default LiveOffersBanner;
