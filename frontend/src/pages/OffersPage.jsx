import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import {
  FiTag,
  FiCopy,
  FiCheck,
  FiArrowRight,
  FiInfo,
  FiShoppingBag,
  FiPercent,
  FiZap,
} from "react-icons/fi";
import Nav from "../components/Nav";
import { DUMMY_COUPONS } from "../utils/dummyCoupons";
import { campaignCards } from "../components/offerCard";
import { glassToast } from "../config";

const OffersPage = () => {
  const navigate = useNavigate();
  const { city } = useSelector((state) => state.user);
  const cityName = city?.city || "your city";

  const [activeTab, setActiveTab] = useState("all");
  const [copiedCode, setCopiedCode] = useState("");
  const [expandedTerms, setExpandedTerms] = useState({});

  const handleCopyCode = (code) => {
    navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    glassToast(`Code "${code}" copied to clipboard!`, "success");
    setTimeout(() => setCopiedCode(""), 2000);
  };

  const toggleTerms = (id) => {
    setExpandedTerms((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const filteredCoupons = DUMMY_COUPONS.filter((coupon) => {
    if (activeTab === "percentage") return coupon.discountType === "percentage";
    if (activeTab === "flat") return coupon.discountType === "flat";
    if (activeTab === "freedel") return coupon.id === "freedel";
    return true;
  });

  const campaigns = campaignCards(cityName);

  return (
    <div className="min-h-screen bg-[#F8F9FA] dark:bg-[#0c0c0e] text-slate-800 dark:text-zinc-100 font-sans transition-colors duration-200">
      <Nav />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
        {/* Hero Banner */}
        <div className="relative overflow-hidden rounded-[32px] bg-gradient-to-r from-[#E23744] via-[#ff5f6d] to-[#ff7a18] p-8 sm:p-12 text-white shadow-xl shadow-red-500/15">
          <div className="relative z-10 max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/20 backdrop-blur-md text-white text-xs font-black tracking-wider uppercase">
              <FiZap className="animate-bounce" />
              <span>Exclusive Foodie Deals</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight">
              Best Food Offers & Promo Codes
            </h1>
            <p className="text-sm sm:text-base text-white/90 font-medium">
              Save big on every meal with verified restaurant coupons, flat discounts, and free delivery in{" "}
              <span className="font-bold underline capitalize">{cityName}</span>!
            </p>

            <div className="pt-2 flex items-center gap-3">
              <button
                onClick={() => navigate("/all-restaurants")}
                className="px-6 py-3 rounded-2xl bg-white text-[#E23744] font-black text-sm shadow-lg hover:bg-gray-100 transition-all flex items-center gap-2 cursor-pointer active:scale-95"
              >
                <FiShoppingBag />
                <span>Explore Restaurants</span>
              </button>
            </div>
          </div>

          {/* Decorative Background Elements */}
          <div className="absolute -right-10 -bottom-10 w-72 h-72 rounded-full bg-white/10 blur-2xl pointer-events-none" />
          <div className="absolute right-10 top-1/2 -translate-y-1/2 hidden md:block text-8xl opacity-30 select-none">
            🏷️
          </div>
        </div>

        {/* Campaign Specials (Horizontal Carousel) */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white tracking-tight">
                Special Campaigns & Highlights
              </h2>
              <p className="text-xs sm:text-sm text-gray-500 dark:text-zinc-400 font-medium">
                Handcrafted dining campaigns for maximum savings
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {campaigns.slice(0, 3).map((camp, idx) => (
              <div
                key={idx}
                className="relative overflow-hidden rounded-2xl p-6 bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm hover:shadow-md transition-all group"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-2xl">{camp.icon}</span>
                  <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-950/70 text-[#E23744] dark:text-red-400">
                    {camp.badge}
                  </span>
                </div>
                <h3 className="text-base font-black text-gray-900 dark:text-white">
                  {camp.title}
                </h3>
                <p className="text-xs text-[#E23744] dark:text-red-400 font-bold mb-1">
                  {camp.subtitle}
                </p>
                <p className="text-xs text-gray-500 dark:text-zinc-400 font-medium">
                  {camp.desc}
                </p>

                <div className="mt-4 pt-3 border-t border-gray-100 dark:border-zinc-800 flex items-center justify-between">
                  <button
                    onClick={() => navigate("/all-restaurants")}
                    className="text-xs font-bold text-[#E23744] dark:text-red-400 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <span>{camp.button}</span>
                    <FiArrowRight size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Coupons List Section */}
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white tracking-tight flex items-center gap-2">
                <FiTag className="text-[#E23744]" />
                All Available Coupons
              </h2>
              <p className="text-xs sm:text-sm text-gray-500 dark:text-zinc-400 font-medium">
                Copy coupon code and apply at cart during checkout
              </p>
            </div>

            {/* Filter Pills */}
            <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-1">
              {[
                { id: "all", label: "All Coupons" },
                { id: "percentage", label: "Percentage %" },
                { id: "flat", label: "Flat ₹ OFF" },
                { id: "freedel", label: "Free Delivery" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-4 py-2 rounded-full text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                    activeTab === tab.id
                      ? "bg-[#E23744] text-white shadow-md shadow-red-500/20"
                      : "bg-white dark:bg-zinc-800 text-gray-600 dark:text-zinc-300 border border-gray-200 dark:border-zinc-700 hover:bg-gray-50"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Coupons Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filteredCoupons.map((coupon) => {
              const isCopied = copiedCode === coupon.code;
              const isTermsOpen = Boolean(expandedTerms[coupon.id]);

              return (
                <div
                  key={coupon.id}
                  className="relative rounded-2xl bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 shadow-sm hover:shadow-md transition-all overflow-hidden p-5 flex flex-col justify-between"
                >
                  {/* Decorative Ticket Semicircles */}
                  <div className="absolute -left-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#F8F9FA] dark:bg-[#0c0c0e] border-r border-gray-200 dark:border-zinc-800 pointer-events-none" />
                  <div className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#F8F9FA] dark:bg-[#0c0c0e] border-l border-gray-200 dark:border-zinc-800 pointer-events-none" />

                  <div>
                    {/* Header: Tag + Badge */}
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2">
                        <span className="text-xl">{coupon.icon}</span>
                        <div className="px-3 py-1 rounded-lg border-2 border-dashed border-[#E23744] bg-red-50/80 dark:bg-red-950/40 text-[#E23744] dark:text-red-400 font-black text-xs tracking-wider uppercase flex items-center gap-1.5">
                          <span>{coupon.code}</span>
                        </div>
                      </div>

                      {coupon.tag && (
                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300">
                          {coupon.tag}
                        </span>
                      )}
                    </div>

                    <h3 className="text-base font-black text-gray-900 dark:text-white tracking-tight">
                      {coupon.title}
                    </h3>
                    <p className="text-xs text-[#E23744] dark:text-red-400 font-bold mt-0.5">
                      {coupon.subtitle}
                    </p>
                    <p className="text-xs text-gray-600 dark:text-zinc-300 font-medium mt-1.5">
                      {coupon.description}
                    </p>
                  </div>

                  {/* Actions & Footer */}
                  <div className="mt-4 pt-3 border-t border-gray-100 dark:border-zinc-800 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-gray-500 dark:text-zinc-400 font-medium text-[11px]">
                        {coupon.expiry}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleTerms(coupon.id)}
                        className="text-[11px] font-bold text-gray-500 dark:text-zinc-400 hover:text-[#E23744] dark:hover:text-red-400 flex items-center gap-1 cursor-pointer"
                      >
                        <FiInfo size={12} />
                        {isTermsOpen ? "Hide T&C" : "Terms & Conditions"}
                      </button>
                    </div>

                    {isTermsOpen && (
                      <div className="p-2.5 rounded-lg bg-gray-50 dark:bg-zinc-800/60 text-[11px] text-gray-600 dark:text-zinc-300 border border-gray-200/80 dark:border-zinc-700/60 animate-fadeIn font-medium">
                        {coupon.terms}
                      </div>
                    )}

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleCopyCode(coupon.code)}
                        className={`flex-1 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                          isCopied
                            ? "bg-emerald-600 text-white"
                            : "bg-gray-100 dark:bg-zinc-800 hover:bg-gray-200 dark:hover:bg-zinc-700 text-gray-800 dark:text-zinc-200"
                        }`}
                      >
                        {isCopied ? (
                          <>
                            <FiCheck size={14} />
                            <span>COPIED!</span>
                          </>
                        ) : (
                          <>
                            <FiCopy size={14} />
                            <span>COPY CODE</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => navigate("/all-restaurants")}
                        className="py-2 px-4 rounded-xl text-xs font-black uppercase tracking-wider bg-[#E23744] text-white hover:bg-red-700 transition-all flex items-center gap-1 shadow-sm hover:shadow active:scale-95 cursor-pointer"
                      >
                        <span>USE NOW</span>
                        <FiArrowRight size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
};

export default OffersPage;
