import { MdStorefront } from "react-icons/md";
import { FiArrowRight } from "react-icons/fi";
import { motion } from "framer-motion";

const ShopPartnershipStep = ({
  registrationType,
  restaurantTypes,
  myShops,
  selectedBrandId,
  onSelectExistingBrand,
  onContinue,
}) => {
  return (
    <>
      <div className="bg-orange-50/60 dark:bg-zinc-800/50 rounded-2xl p-4 sm:p-5 border border-orange-200/70 dark:border-zinc-700 space-y-4">
        <div>
          <span className="text-[10px] font-black tracking-widest text-[#ff4d2d] uppercase">
            Outlet Onboarding Model
          </span>
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2 mt-0.5">
            <MdStorefront className="text-[#ff4d2d]" size={18} />
            Select Restaurant Partnership Type
          </h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
            Choose how you want to onboard this outlet—partner with a verified franchise brand, launch an independent kitchen, or expand your existing brand.
          </p>
        </div>

        <div className="space-y-3">
          {restaurantTypes.map((typeOption) => {
            const isSelected = registrationType === typeOption.id;
            return (
              <button
                key={typeOption.id}
                type="button"
                onClick={typeOption.onSelect}
                className={`w-full p-3.5 sm:p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                  isSelected
                    ? "border-[#ff4d2d] bg-white dark:bg-zinc-900 ring-2 ring-[#ff4d2d]/20 shadow-sm"
                    : "border-slate-200 dark:border-zinc-700 bg-white/70 dark:bg-zinc-800/60 hover:border-orange-200"
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span
                    className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full flex items-center gap-1 ${typeOption.badgeClass}`}
                  >
                    {typeOption.badgeIcon}
                    {typeOption.badge}
                  </span>
                  {isSelected && (
                    <span className="w-5 h-5 rounded-full bg-[#ff4d2d] text-white flex items-center justify-center text-xs font-bold">
                      ✓
                    </span>
                  )}
                </div>
                <h4 className="font-extrabold text-sm text-slate-900 dark:text-white">
                  {typeOption.title}
                </h4>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 leading-relaxed">
                  {typeOption.description}
                </p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {typeOption.highlights.map((item) => (
                    <span
                      key={item}
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${
                        isSelected
                          ? "bg-orange-50/80 dark:bg-orange-950/30 border-orange-200/80 dark:border-orange-900/50 text-slate-700 dark:text-zinc-200"
                          : "bg-slate-50 dark:bg-zinc-800/80 border-slate-200/80 dark:border-zinc-700/80 text-slate-500 dark:text-zinc-400"
                      }`}
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </button>
            );
          })}
        </div>

        {registrationType === "existing-brand" && myShops.length > 1 && (
          <div className="pt-0.5">
            <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 block">
              Select Existing Brand to Expand:
            </label>
            <select
              value={selectedBrandId}
              onChange={(e) => onSelectExistingBrand(e.target.value)}
              className="w-full h-11 px-4 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-bold text-slate-800 dark:text-zinc-100 outline-none focus:border-[#ff4d2d]"
            >
              {myShops.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name} ({s.outletName || s.city || "Branch"})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <motion.button
        type="button"
        whileHover={{ scale: 1.01 }}
        whileTap={{ scale: 0.985 }}
        onClick={onContinue}
        className="w-full h-12 px-5 rounded-2xl bg-gradient-to-r from-[#ff4d2d] to-orange-500 text-white font-extrabold text-sm tracking-wide flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-orange-500/20"
      >
        <span>Register New Shop Outlet</span>
        <FiArrowRight size={16} />
      </motion.button>
    </>
  );
};

export default ShopPartnershipStep;
