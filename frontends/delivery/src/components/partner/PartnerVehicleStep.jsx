import { FiCheckCircle, FiClock, FiTruck, FiShield } from "react-icons/fi";
import { MdOutlineCheckroom, MdOutlineLocalShipping } from "react-icons/md";
import {
  VEHICLE_TYPES,
  WORK_TYPES,
  SHIFT_PREFERENCES,
  LANGUAGES_LIST,
  TSHIRT_SIZES,
} from "./deliveryOnboardingConstants";

const PartnerVehicleStep = ({ form, updateField }) => {
  const isBicycle = form.vehicleType === "bicycle";
  const todayStr = new Date().toISOString().split("T")[0];

  const toggleLanguage = (lang) => {
    const current = Array.isArray(form.languagesKnown)
      ? form.languagesKnown
      : [];
    if (current.includes(lang)) {
      if (current.length === 1) return;
      updateField(
        "languagesKnown",
        current.filter((l) => l !== lang)
      );
    } else {
      updateField("languagesKnown", [...current, lang]);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-gray-100 dark:border-zinc-800 p-5 sm:p-6 shadow-sm space-y-5">
        <div>
          <span className="text-[10px] font-black uppercase tracking-widest text-[#E23744]">
            Fleet Vehicle Selection
          </span>
          <h3 className="text-lg font-black text-gray-900 dark:text-white mt-0.5">
            Choose Your Delivery Vehicle
          </h3>
          <p className="text-xs text-gray-500 dark:text-zinc-400">
            Two-wheeler partners receive long-range high-earning orders; bicycle riders get short hyperlocal runs.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {VEHICLE_TYPES.map((vt) => {
            const Icon = vt.icon;
            const selected = form.vehicleType === vt.id;
            return (
              <button
                key={vt.id}
                type="button"
                onClick={() => updateField("vehicleType", vt.id)}
                className={`text-left p-4 rounded-2xl border transition flex items-start gap-3 cursor-pointer ${
                  selected
                    ? "bg-rose-50/70 dark:bg-rose-950/30 border-[#E23744] shadow-xs"
                    : "bg-gray-50/60 dark:bg-zinc-800/40 border-gray-100 dark:border-zinc-800 hover:border-gray-300 dark:hover:border-zinc-700"
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    selected
                      ? "bg-[#E23744] text-white"
                      : "bg-white dark:bg-zinc-900 text-gray-500 dark:text-zinc-300 border border-gray-200 dark:border-zinc-700"
                  }`}
                >
                  <Icon size={20} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-black text-gray-900 dark:text-white">
                      {vt.label}
                    </p>
                    {selected && (
                      <FiCheckCircle
                        size={15}
                        className="text-[#E23744] shrink-0"
                      />
                    )}
                  </div>
                  <p className="text-[11px] text-gray-500 dark:text-zinc-400 mt-1">
                    {vt.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {!isBicycle ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-gray-100 dark:border-zinc-800">
            <div>
              <label className="text-xs font-bold text-gray-700 dark:text-zinc-300 block mb-1.5">
                Vehicle Registration Number *
              </label>
              <input
                type="text"
                value={form.vehicleNumber}
                onChange={(e) =>
                  updateField("vehicleNumber", e.target.value.toUpperCase())
                }
                placeholder="e.g. WB02AB1234"
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800/70 text-sm font-bold uppercase tracking-wider text-gray-900 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-gray-700 dark:text-zinc-300 block mb-1.5">
                Vehicle Make & Model
              </label>
              <input
                type="text"
                value={form.vehicleModel}
                onChange={(e) => updateField("vehicleModel", e.target.value)}
                placeholder="e.g. Honda Activa 6G / Ather 450X"
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800/70 text-sm text-gray-900 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-gray-700 dark:text-zinc-300 block mb-1.5">
                Vehicle Color
              </label>
              <input
                type="text"
                value={form.vehicleColor}
                onChange={(e) => updateField("vehicleColor", e.target.value)}
                placeholder="e.g. Matte Black / Red"
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800/70 text-sm text-gray-900 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-gray-700 dark:text-zinc-300 block mb-1.5">
                Registration Certificate (RC) Number
              </label>
              <input
                type="text"
                value={form.rcNumber}
                onChange={(e) =>
                  updateField("rcNumber", e.target.value.toUpperCase())
                }
                placeholder="e.g. RCWB0220210012"
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800/70 text-sm font-bold uppercase tracking-wider text-gray-900 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-gray-700 dark:text-zinc-300 block mb-1.5">
                Driving License (DL) Number *
              </label>
              <input
                type="text"
                value={form.drivingLicenseNumber}
                onChange={(e) =>
                  updateField(
                    "drivingLicenseNumber",
                    e.target.value.toUpperCase()
                  )
                }
                placeholder="e.g. WB02 20210045678"
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800/70 text-sm font-bold uppercase tracking-wider text-gray-900 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-gray-700 dark:text-zinc-300 block mb-1.5">
                Driving License Expiry Date
              </label>
              <input
                type="date"
                min={todayStr}
                value={form.drivingLicenseExpiry}
                onChange={(e) =>
                  updateField("drivingLicenseExpiry", e.target.value)
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800/70 text-sm text-gray-900 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
              />
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/40 text-xs text-emerald-800 dark:text-emerald-300 font-semibold flex items-center gap-2.5">
            <FiTruck size={17} className="shrink-0" />
            <span>
              Bicycle / E-Cycle partners do not require a Driving License or vehicle RC number. You can still upload a photo of your cycle in Step 3.
            </span>
          </div>
        )}
      </div>

      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-gray-100 dark:border-zinc-800 p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-2">
          <FiClock className="text-[#E23744]" size={18} />
          <div>
            <h3 className="text-base font-black text-gray-900 dark:text-white">
              Work Preference & Shift Timing
            </h3>
            <p className="text-xs text-gray-500 dark:text-zinc-400">
              Select how many hours you plan to ride with Vingo.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {WORK_TYPES.map((wt) => {
            const active = form.workType === wt.id;
            return (
              <button
                key={wt.id}
                type="button"
                onClick={() => updateField("workType", wt.id)}
                className={`text-left p-3.5 rounded-xl border transition cursor-pointer ${
                  active
                    ? "bg-rose-50/70 dark:bg-rose-950/30 border-[#E23744]"
                    : "bg-gray-50/60 dark:bg-zinc-800/40 border-gray-100 dark:border-zinc-800"
                }`}
              >
                <p className="text-xs font-black text-gray-900 dark:text-white">
                  {wt.label}
                </p>
                <p className="text-[11px] text-gray-500 dark:text-zinc-400 mt-1">
                  {wt.subtitle}
                </p>
              </button>
            );
          })}
        </div>

        <div>
          <label className="text-xs font-bold text-gray-700 dark:text-zinc-300 block mb-2">
            Preferred Shift Window
          </label>
          <div className="flex flex-wrap gap-2">
            {SHIFT_PREFERENCES.map((sp) => (
              <button
                key={sp.id}
                type="button"
                onClick={() => updateField("preferredShift", sp.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  form.preferredShift === sp.id
                    ? "bg-gray-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-gray-900 dark:border-zinc-100"
                    : "bg-gray-50 dark:bg-zinc-800 text-gray-700 dark:text-zinc-300 border-gray-200 dark:border-zinc-700"
                }`}
              >
                {sp.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="text-xs font-bold text-gray-700 dark:text-zinc-300 block mb-2">
            Languages Spoken
          </label>
          <div className="flex flex-wrap gap-2">
            {LANGUAGES_LIST.map((lang) => {
              const selected = form.languagesKnown?.includes(lang);
              return (
                <button
                  key={lang}
                  type="button"
                  onClick={() => toggleLanguage(lang)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
                    selected
                      ? "bg-[#E23744] text-white border-[#E23744]"
                      : "bg-gray-50 dark:bg-zinc-800 text-gray-600 dark:text-zinc-300 border-gray-200 dark:border-zinc-700"
                  }`}
                >
                  {lang}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-gray-100 dark:border-zinc-800 p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <MdOutlineCheckroom className="text-[#E23744]" size={20} />
          <div>
            <h3 className="text-base font-black text-gray-900 dark:text-white">
              Rider Gear & Onboarding Kit
            </h3>
            <p className="text-xs text-gray-500 dark:text-zinc-400">
              Your Vingo delivery T-shirt size and safety gear readiness.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-gray-700 dark:text-zinc-300 mr-2">
            T-Shirt Size:
          </span>
          {TSHIRT_SIZES.map((sz) => (
            <button
              key={sz}
              type="button"
              onClick={() => updateField("tshirtSize", sz)}
              className={`w-11 h-9 rounded-xl text-xs font-black border transition cursor-pointer ${
                form.tshirtSize === sz
                  ? "bg-[#E23744] text-white border-[#E23744]"
                  : "bg-gray-50 dark:bg-zinc-800 text-gray-700 dark:text-zinc-300 border-gray-200 dark:border-zinc-700"
              }`}
            >
              {sz}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <label className="p-3.5 rounded-xl bg-gray-50 dark:bg-zinc-800/50 border border-gray-200 dark:border-zinc-700 flex items-center justify-between gap-3 cursor-pointer">
            <div className="flex items-center gap-2.5">
              <FiShield className="text-indigo-500 shrink-0" size={18} />
              <div>
                <p className="text-xs font-bold text-gray-900 dark:text-white">
                  I own an ISI-certified Helmet
                </p>
                <p className="text-[11px] text-gray-500 dark:text-zinc-400">
                  Mandatory for safety on two-wheelers
                </p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={Boolean(form.hasHelmet)}
              onChange={(e) => updateField("hasHelmet", e.target.checked)}
              className="w-4 h-4 accent-[#E23744]"
            />
          </label>

          <label className="p-3.5 rounded-xl bg-gray-50 dark:bg-zinc-800/50 border border-gray-200 dark:border-zinc-700 flex items-center justify-between gap-3 cursor-pointer">
            <div className="flex items-center gap-2.5">
              <MdOutlineLocalShipping
                className="text-[#E23744] shrink-0"
                size={18}
              />
              <div>
                <p className="text-xs font-bold text-gray-900 dark:text-white">
                  I already have a Thermal Delivery Bag
                </p>
                <p className="text-[11px] text-gray-500 dark:text-zinc-400">
                  Leave unchecked to request a Vingo bag kit
                </p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={Boolean(form.hasThermalBag)}
              onChange={(e) => updateField("hasThermalBag", e.target.checked)}
              className="w-4 h-4 accent-[#E23744]"
            />
          </label>
        </div>
      </div>
    </div>
  );
};

export default PartnerVehicleStep;
