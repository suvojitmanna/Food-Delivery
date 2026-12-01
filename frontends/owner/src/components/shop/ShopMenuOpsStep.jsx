import { useEffect, useState } from "react";
import { MdOutlineImage, MdRestaurantMenu, MdOutlineDeliveryDining } from "react-icons/md";
import {
  FiClock,
  FiCheck,
  FiPlus,
  FiTrash2,
  FiArrowLeft,
  FiArrowRight,
  FiInfo,
} from "react-icons/fi";
import { glassToast } from "../../config";
import { DRAFT_KEYS, mergeSubDraft, readDraft } from "../../utils/draftStorage";
import {
  SERVICE_TYPES,
  CUISINE_OPTIONS,
  OPERATING_DAYS,
  STARTER_ITEM_CATEGORIES,
} from "./vingoOnboardingConstants";

const ShopMenuOpsStep = ({
  isNewMode,
  registrationType,
  serviceType,
  setServiceType,
  cuisines,
  setCuisines,
  frontendImage,
  setFrontendImage,
  setBackendImage,
  menuImagePreview,
  setMenuImagePreview,
  setMenuImageFile,
  starterItems,
  setStarterItems,
  openTime,
  setOpenTime,
  closeTime,
  setCloseTime,
  deliveryTime,
  setDeliveryTime,
  openDays,
  setOpenDays,
  scheduleForLater,
  setScheduleForLater,
  isCodEnabled = true,
  setIsCodEnabled,
  canToggleShopOpen = false,
  isOpen = true,
  setIsOpen,
  draftScopeKey,
  onBack,
  onNext,
}) => {
  const [customCuisine, setCustomCuisine] = useState(
    () =>
      (draftScopeKey
        ? readDraft(DRAFT_KEYS.shopSubInputs(draftScopeKey))?.customCuisine || ""
        : "")
  );
  const [draftItem, setDraftItem] = useState(() => {
    const saved = draftScopeKey
      ? readDraft(DRAFT_KEYS.shopSubInputs(draftScopeKey))?.draftItem
      : null;
    if (saved && typeof saved === "object") {
      return {
        name: saved.name || "",
        price: saved.price ?? "",
        category: saved.category || "North Indian",
        type: saved.type || "Veg",
        description: saved.description || "",
      };
    }
    return {
      name: "",
      price: "",
      category: "North Indian",
      type: "Veg",
      description: "",
    };
  });

  useEffect(() => {
    if (!draftScopeKey) return;
    mergeSubDraft(draftScopeKey, { customCuisine, draftItem });
  }, [draftScopeKey, customCuisine, draftItem]);

  const toggleCuisine = (cuisine) => {
    setCuisines((prev) => {
      if (prev.includes(cuisine)) {
        return prev.filter((item) => item !== cuisine);
      }
      if (prev.length >= 8) {
        glassToast("You can select up to 8 cuisines.", "error");
        return prev;
      }
      return [...prev, cuisine];
    });
  };

  const handleAddCustomCuisine = () => {
    const cleaned = customCuisine.trim();
    if (!cleaned) return;
    if (cuisines.includes(cleaned)) {
      setCustomCuisine("");
      return;
    }
    if (cuisines.length >= 8) {
      glassToast("You can select up to 8 cuisines.", "error");
      return;
    }
    setCuisines((prev) => [...prev, cleaned]);
    setCustomCuisine("");
  };

  const toggleDay = (day) => {
    setOpenDays((prev) => {
      if (prev.includes(day)) {
        if (prev.length === 1) {
          glassToast("At least one operating day must remain selected.", "error");
          return prev;
        }
        return prev.filter((d) => d !== day);
      }
      return [...prev, day];
    });
  };

  const handleMainImage = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setBackendImage(file);
      setFrontendImage(URL.createObjectURL(file));
    }
  };

  const handleMenuImage = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setMenuImageFile(file);
      setMenuImagePreview(URL.createObjectURL(file));
    }
  };

  const handleAddStarterItem = () => {
    if (!draftItem.name.trim()) {
      glassToast("Enter a dish name first.", "error");
      return;
    }
    if (!draftItem.price || Number(draftItem.price) <= 0) {
      glassToast("Enter a valid dish price.", "error");
      return;
    }
    setStarterItems((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: draftItem.name.trim(),
        price: Number(draftItem.price),
        category: draftItem.category,
        type: draftItem.type,
        description: draftItem.description.trim(),
      },
    ]);
    setDraftItem((prev) => ({
      ...prev,
      name: "",
      price: "",
      description: "",
    }));
  };

  const handleRemoveStarterItem = (id) => {
    setStarterItems((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <div className="space-y-6">
      <div>
        <span className="text-[11px] font-black uppercase tracking-widest text-[#E23744]">
          Step 2 of 4
        </span>
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight mt-0.5">
          Menu & Operational Details
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mt-1">
          Configure your Vingo service type, cuisines, outlet photos, menu, and daily operating schedule.
        </p>
      </div>

      <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-zinc-800 space-y-3">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <MdOutlineDeliveryDining className="text-[#E23744]" size={18} />
            Service Type *
          </h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
            Select how customers can order from or visit your restaurant
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {SERVICE_TYPES.map((option) => {
            const active = serviceType === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => setServiceType(option.id)}
                className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                  active
                    ? "border-[#E23744] bg-rose-50/70 dark:bg-rose-950/25 ring-2 ring-[#E23744]/15"
                    : "border-slate-200 dark:border-zinc-700 bg-slate-50/50 dark:bg-zinc-800/40 hover:border-rose-200"
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-white dark:bg-zinc-800 text-[#E23744] border border-rose-200/70 dark:border-zinc-700">
                    {option.badge}
                  </span>
                  {active && (
                    <span className="w-5 h-5 rounded-full bg-[#E23744] text-white flex items-center justify-center">
                      <FiCheck size={12} />
                    </span>
                  )}
                </div>
                <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                  {option.title}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1 leading-snug">
                  {option.subtitle}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-zinc-800 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Select Cuisines Offered *
            </h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Pick up to 8 cuisines customers search for ({cuisines.length}/8 selected)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {CUISINE_OPTIONS.map((cuisine) => {
            const selected = cuisines.includes(cuisine);
            return (
              <button
                key={cuisine}
                type="button"
                onClick={() => toggleCuisine(cuisine)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer flex items-center gap-1.5 ${
                  selected
                    ? "bg-[#E23744] text-white border-[#E23744] shadow-xs"
                    : "bg-slate-50 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border-slate-200 dark:border-zinc-700 hover:border-rose-300"
                }`}
              >
                {selected && <FiCheck size={12} />}
                <span>{cuisine}</span>
              </button>
            );
          })}

          {cuisines
            .filter((c) => !CUISINE_OPTIONS.includes(c))
            .map((custom) => (
              <button
                key={custom}
                type="button"
                onClick={() => toggleCuisine(custom)}
                className="px-3 py-1.5 rounded-full text-xs font-bold border bg-[#E23744] text-white border-[#E23744] cursor-pointer flex items-center gap-1.5"
              >
                <FiCheck size={12} />
                <span>{custom}</span>
              </button>
            ))}
        </div>

        <div className="flex gap-2 pt-1">
          <input
            type="text"
            value={customCuisine}
            onChange={(e) => setCustomCuisine(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddCustomCuisine();
              }
            }}
            placeholder="Add another cuisine (e.g. Bengali, Tandoori)..."
            className="flex-1 h-10 px-3.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-xs font-medium text-slate-800 dark:text-zinc-100 outline-none focus:border-[#E23744]"
          />
          <button
            type="button"
            onClick={handleAddCustomCuisine}
            className="px-4 h-10 rounded-xl bg-slate-900 dark:bg-zinc-700 text-white text-xs font-bold hover:opacity-90 cursor-pointer"
          >
            Add
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-zinc-800 space-y-4">
        <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
          Restaurant Profile & Menu Images
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 block">
              Storefront / Hero Food Image *
            </label>
            <label className="relative flex flex-col items-center justify-center border-2 border-dashed border-slate-300 dark:border-zinc-700 hover:border-[#E23744] rounded-2xl p-4 cursor-pointer bg-slate-50 dark:bg-zinc-800/40 transition-all overflow-hidden group h-44">
              {frontendImage ? (
                <div className="relative w-full h-full rounded-xl overflow-hidden">
                  <img
                    src={frontendImage}
                    alt="Restaurant storefront preview"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <span className="text-white text-xs font-bold bg-black/60 px-3 py-1.5 rounded-full">
                      Replace Photo
                    </span>
                  </div>
                </div>
              ) : (
                <div className="text-center">
                  <div className="w-11 h-11 rounded-2xl bg-rose-50 dark:bg-zinc-700 flex items-center justify-center text-[#E23744] mx-auto mb-2">
                    <MdOutlineImage size={22} />
                  </div>
                  <p className="text-xs font-bold text-slate-700 dark:text-zinc-200">
                    Upload Outlet / Food Banner
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    JPG, PNG, WEBP (Shown to customers)
                  </p>
                </div>
              )}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleMainImage}
              />
            </label>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 block">
              Printed / Digital Menu Card (Optional)
            </label>
            <label className="relative flex flex-col items-center justify-center border-2 border-dashed border-slate-300 dark:border-zinc-700 hover:border-[#E23744] rounded-2xl p-4 cursor-pointer bg-slate-50 dark:bg-zinc-800/40 transition-all overflow-hidden group h-44">
              {menuImagePreview ? (
                <div className="relative w-full h-full rounded-xl overflow-hidden">
                  <img
                    src={menuImagePreview}
                    alt="Menu card preview"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <span className="text-white text-xs font-bold bg-black/60 px-3 py-1.5 rounded-full">
                      Replace Menu Card
                    </span>
                  </div>
                </div>
              ) : (
                <div className="text-center">
                  <div className="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-zinc-700 flex items-center justify-center text-slate-600 dark:text-zinc-300 mx-auto mb-2">
                    <MdRestaurantMenu size={22} />
                  </div>
                  <p className="text-xs font-bold text-slate-700 dark:text-zinc-200">
                    Upload Menu Photo / Reference
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Used by Vingo menu digitization team
                  </p>
                </div>
              )}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleMenuImage}
              />
            </label>
          </div>
        </div>
      </div>

      {isNewMode && (
        <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-zinc-800 space-y-4">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Quick Starter Dishes (Optional)
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                {registrationType === "existing-brand"
                  ? "Your existing brand menu & categories will be automatically copied to this new branch."
                  : "Add signature dishes now so your outlet can go live immediately, or add dishes later from Dashboard."}
              </p>
            </div>
          </div>

          {registrationType === "existing-brand" ? (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/40 text-xs text-emerald-700 dark:text-emerald-300 font-semibold flex items-center gap-2">
              <FiInfo className="shrink-0" />
              <span>Menu replication is active — all dishes from your selected branch will copy over automatically.</span>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                <div className="sm:col-span-4">
                  <label className="text-[11px] font-bold text-slate-600 dark:text-zinc-400 mb-1 block">
                    Dish Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Paneer Butter Masala"
                    value={draftItem.name}
                    onChange={(e) =>
                      setDraftItem((p) => ({ ...p, name: e.target.value }))
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-xs font-medium text-slate-800 dark:text-zinc-100 outline-none focus:border-[#E23744]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="text-[11px] font-bold text-slate-600 dark:text-zinc-400 mb-1 block">
                    Price (₹)
                  </label>
                  <input
                    type="number"
                    min="1"
                    placeholder="249"
                    value={draftItem.price}
                    onChange={(e) =>
                      setDraftItem((p) => ({ ...p, price: e.target.value }))
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-xs font-medium text-slate-800 dark:text-zinc-100 outline-none focus:border-[#E23744] tabular-nums"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="text-[11px] font-bold text-slate-600 dark:text-zinc-400 mb-1 block">
                    Category
                  </label>
                  <select
                    value={draftItem.category}
                    onChange={(e) =>
                      setDraftItem((p) => ({ ...p, category: e.target.value }))
                    }
                    className="w-full h-10 px-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-xs font-medium text-slate-800 dark:text-zinc-100 outline-none focus:border-[#E23744]"
                  >
                    {STARTER_ITEM_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-3 flex gap-2">
                  <select
                    value={draftItem.type}
                    onChange={(e) =>
                      setDraftItem((p) => ({ ...p, type: e.target.value }))
                    }
                    className="flex-1 h-10 px-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-xs font-bold text-slate-800 dark:text-zinc-100 outline-none focus:border-[#E23744]"
                  >
                    <option value="Veg">Veg</option>
                    <option value="Non-Veg">Non-Veg</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleAddStarterItem}
                    className="h-10 px-3.5 rounded-xl bg-[#E23744] hover:bg-[#cc2c39] text-white text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <FiPlus size={14} />
                    <span>Add</span>
                  </button>
                </div>
              </div>

              {starterItems.length > 0 && (
                <div className="divide-y divide-slate-100 dark:divide-zinc-800 rounded-xl border border-slate-200/70 dark:border-zinc-800 overflow-hidden">
                  {starterItems.map((item) => (
                    <div
                      key={item.id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-slate-50/50 dark:bg-zinc-800/30 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-extrabold text-slate-800 dark:text-zinc-100">
                          {item.name}
                        </span>
                        <span className="ml-2 text-[11px] font-semibold text-slate-500 dark:text-zinc-400">
                          {item.category} · {item.type}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-extrabold text-slate-900 dark:text-white tabular-nums">
                          ₹{item.price}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveStarterItem(item.id)}
                          className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
                          aria-label={`Remove ${item.name}`}
                        >
                          <FiTrash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      <div className="bg-white dark:bg-zinc-900 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-zinc-800 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <FiClock className="text-[#E23744]" />
              Operational Days, Timings & Pre-Orders
            </h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              Set opening days, daily hours, and preparation time
            </p>
          </div>
          <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-rose-50 dark:bg-zinc-800 text-[#E23744] border border-rose-200/70 dark:border-zinc-700 tabular-nums">
            {openTime} – {closeTime}
          </span>
        </div>

        <div>
          <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 mb-2 block">
            Operational Days
          </label>
          <div className="flex flex-wrap gap-2">
            {OPERATING_DAYS.map((day) => {
              const active = openDays.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => toggleDay(day)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    active
                      ? "bg-slate-900 dark:bg-[#E23744] text-white border-slate-900 dark:border-[#E23744]"
                      : "bg-slate-50 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400 border-slate-200 dark:border-zinc-700"
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 block">
              Opening Time *
            </label>
            <input
              type="time"
              value={openTime}
              onChange={(e) => setOpenTime(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-800 dark:text-zinc-100 font-bold text-sm focus:border-[#E23744] outline-none"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 block">
              Closing Time *
            </label>
            <input
              type="time"
              value={closeTime}
              onChange={(e) => setCloseTime(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-800 dark:text-zinc-100 font-bold text-sm focus:border-[#E23744] outline-none"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 block">
              Avg. Delivery Time (mins)
            </label>
            <input
              type="number"
              min="10"
              max="120"
              value={deliveryTime}
              onChange={(e) => setDeliveryTime(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-800 dark:text-zinc-100 font-bold text-sm focus:border-[#E23744] outline-none tabular-nums"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-xs sm:text-sm text-slate-900 dark:text-white">
                Schedule For Later Orders
              </span>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  scheduleForLater
                    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400"
                    : "bg-slate-200 dark:bg-zinc-700 text-slate-600 dark:text-zinc-300"
                }`}
              >
                {scheduleForLater ? "Enabled" : "Disabled"}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              Allow customers to book advance time slots between {openTime} and {closeTime}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setScheduleForLater(!scheduleForLater)}
            className={`w-12 h-7 flex items-center rounded-full p-1 transition-colors cursor-pointer shrink-0 ${
              scheduleForLater ? "bg-emerald-500" : "bg-slate-300 dark:bg-zinc-700"
            }`}
            aria-label="Toggle schedule for later"
          >
            <div
              className={`bg-white w-5 h-5 rounded-full shadow-sm transform transition-transform ${
                scheduleForLater ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        {setIsCodEnabled && (
          <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-xs sm:text-sm text-slate-900 dark:text-white">
                  Accept Cash on Delivery (COD)
                </span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    isCodEnabled
                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400"
                      : "bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300"
                  }`}
                >
                  {isCodEnabled ? "COD ON" : "COD OFF"}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                Allow customers to pay cash upon delivery, or turn OFF to accept only online payments
              </p>
            </div>

            <button
              type="button"
              onClick={() => setIsCodEnabled(!isCodEnabled)}
              className={`w-12 h-7 flex items-center rounded-full p-1 transition-colors cursor-pointer shrink-0 ${
                isCodEnabled ? "bg-emerald-500" : "bg-slate-300 dark:bg-zinc-700"
              }`}
              aria-label="Toggle Cash on Delivery"
            >
              <div
                className={`bg-white w-5 h-5 rounded-full shadow-sm transform transition-transform ${
                  isCodEnabled ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>
        )}

        {canToggleShopOpen && setIsOpen && (
          <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-xs sm:text-sm text-slate-900 dark:text-white">
                  Shop Status (Open / Close)
                </span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    isOpen
                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400"
                      : "bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-400"
                  }`}
                >
                  {isOpen ? "Shop Open" : "Shop Closed"}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                {isOpen
                  ? "Shop is currently open and accepting customer orders"
                  : "Shop is currently closed and paused for incoming orders"}
              </p>
            </div>

            <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-100 dark:bg-zinc-800 p-0.5 shrink-0 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setIsOpen(true)}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                  isOpen
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "text-slate-600 dark:text-zinc-400 hover:text-emerald-700"
                }`}
              >
                Shop Open
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                  !isOpen
                    ? "bg-rose-600 text-white shadow-xs"
                    : "text-slate-600 dark:text-zinc-400 hover:text-rose-700"
                }`}
              >
                Shop Closed
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="w-full sm:w-auto px-5 h-11 rounded-2xl border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
        >
          <FiArrowLeft size={15} />
          <span>Back to Restaurant Info</span>
        </button>

        <button
          type="button"
          onClick={onNext}
          className="w-full sm:w-auto px-7 h-12 rounded-2xl bg-[#E23744] hover:bg-[#cc2c39] text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg shadow-rose-500/20 transition cursor-pointer"
        >
          <span>Save & Continue to Documents</span>
          <FiArrowRight size={16} />
        </button>
      </div>
    </div>
  );
};

export default ShopMenuOpsStep;
