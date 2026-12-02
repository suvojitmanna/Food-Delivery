import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import axios from "axios";
import { FiX, FiCheck } from "react-icons/fi";
import { FaCrown } from "react-icons/fa6";
import { glassToast, serverUrl } from "../../config";
import { setMyShopData, updateShopStatus } from "../../redux/ownerSlice";
import socket from "../../socket";

const ShopGoldForm = ({ shop, goldConfig, myShopData, onClose }) => {
  const dispatch = useDispatch();
  const [isGoldPartner, setIsGoldPartner] = useState(shop?.isGoldPartner !== false);
  const [extraDiscountPercent, setExtraDiscountPercent] = useState(
    shop?.goldExtraDiscountPercent ?? 10
  );
  const [maxCap, setMaxCap] = useState(shop?.goldExtraDiscountMaxCap ?? 100);
  const [minOrderValue, setMinOrderValue] = useState(shop?.goldMinOrderValue ?? 199);
  const [dineOutPercent, setDineOutPercent] = useState(
    shop?.goldDineOutDiscountPercent ?? 25
  );
  const [saving, setSaving] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      const payload = {
        shopId: shop._id,
        isGoldPartner,
        goldExtraDiscountPercent: Math.max(0, Math.min(30, Number(extraDiscountPercent) || 0)),
        goldExtraDiscountMaxCap: Math.max(0, Number(maxCap) || 0),
        goldMinOrderValue: Math.max(0, Number(minOrderValue) || 0),
        goldDineOutDiscountPercent: Math.max(0, Math.min(60, Number(dineOutPercent) || 0)),
      };

      const res = await axios.post(`${serverUrl}/api/shop/toggle-status`, payload, {
        withCredentials: true,
      });

      if (res.data?.success && res.data?.shop) {
        if (!myShopData?._id || myShopData._id.toString() === shop._id.toString()) {
          dispatch(setMyShopData(res.data.shop));
        }
        dispatch(updateShopStatus({ shopId: shop._id, ...payload }));
        socket.emit("update-shop-status", {
          shopId: shop._id,
          ...payload,
          name: shop.name,
        });
        glassToast(`👑 Vingo Gold Partner settings saved for ${shop.name}`, "success");
        onClose();
      }
    } catch (error) {
      console.error("Save Gold settings error:", error);
      glassToast(
        error.response?.data?.message || "Failed to update Gold Partner settings",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="p-5 space-y-4 text-xs sm:text-sm">
      {goldConfig && (
        <div className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-zinc-800/70 border border-slate-200 dark:border-zinc-700 text-[11px] text-slate-600 dark:text-zinc-300 flex items-center justify-between gap-2">
          <span>
            Global Vingo Gold:{" "}
            <strong className={goldConfig.enabled !== false ? "text-emerald-600 dark:text-emerald-400" : "text-rose-500"}>
              {goldConfig.enabled !== false ? "ACTIVE" : "PAUSED BY ADMIN"}
            </strong>
          </span>
          <span className="tabular-nums font-bold">
            MOV ₹{goldConfig.minOrderValue ?? 199} • ≤{goldConfig.maxFreeDeliveryKm ?? 7} km
          </span>
        </div>
      )}
      <div className="flex items-center justify-between p-3.5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/40">
        <div>
          <p className="font-black text-gray-900 dark:text-white text-xs sm:text-sm">
            Participate in Vingo Gold
          </p>
          <p className="text-[11px] text-gray-500 dark:text-zinc-400 mt-0.5">
            Vingo funds Free Delivery; you set optional extra Gold discount.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsGoldPartner((p) => !p)}
          className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer shrink-0 ${isGoldPartner
              ? "bg-amber-500 text-zinc-950 shadow-xs"
              : "bg-gray-200 dark:bg-zinc-800 text-gray-600 dark:text-zinc-400"
            }`}
        >
          {isGoldPartner ? "ACTIVE" : "OFF"}
        </button>
      </div>

      {isGoldPartner && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-zinc-300 mb-1">
                Extra Gold Discount (%)
              </label>
              <input
                type="number"
                min="0"
                max="30"
                value={extraDiscountPercent}
                onChange={(e) => setExtraDiscountPercent(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-white font-bold focus:outline-none focus:border-amber-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-zinc-300 mb-1">
                Max Discount Cap (₹)
              </label>
              <input
                type="number"
                min="0"
                value={maxCap}
                onChange={(e) => setMaxCap(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-white font-bold focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-zinc-300 mb-1">
                Min Order Value (₹)
              </label>
              <input
                type="number"
                min="0"
                value={minOrderValue}
                onChange={(e) => setMinOrderValue(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-white font-bold focus:outline-none focus:border-amber-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-zinc-300 mb-1">
                Dine-Out Gold Off (%)
              </label>
              <input
                type="number"
                min="0"
                max="60"
                value={dineOutPercent}
                onChange={(e) => setDineOutPercent(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-white font-bold focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>
        </div>
      )}

      <div className="pt-2 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-xl bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-300 font-bold text-xs cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 text-zinc-950 font-black text-xs flex items-center gap-1.5 shadow cursor-pointer disabled:opacity-60"
        >
          <FiCheck size={14} />
          <span>{saving ? "Saving..." : "Save Gold Settings"}</span>
        </button>
      </div>
    </form>
  );
};

const ShopGoldSettingsModal = ({ shop, isOpen, onClose }) => {
  const { myShopData, platformSettings } = useSelector((state) => state.owner);
  const goldConfig = platformSettings?.goldConfig;

  if (!isOpen || !shop?._id) return null;

  const formKey = `${shop._id}-${shop.isGoldPartner !== false}-${shop.goldExtraDiscountPercent ?? 10}-${shop.goldExtraDiscountMaxCap ?? 100}-${shop.goldMinOrderValue ?? 199}-${shop.goldDineOutDiscountPercent ?? 25}`;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[999] flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl bg-white dark:bg-zinc-900 border border-amber-300/60 dark:border-amber-700/40 shadow-2xl overflow-hidden"
      >
        <div className="bg-gradient-to-r from-amber-50 via-yellow-50 to-amber-100/80 dark:from-zinc-950 dark:via-[#1f1607] dark:to-zinc-950 border-b border-amber-200/80 dark:border-amber-500/20 p-5 text-amber-950 dark:text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-400/25 dark:bg-amber-400/20 border border-amber-400/60 dark:border-amber-400/40 text-amber-700 dark:text-amber-300 flex items-center justify-center">
              <FaCrown size={16} />
            </div>
            <div>
              <h3 className="font-black text-sm text-amber-900 dark:text-amber-300 uppercase tracking-wider">
                Vingo Gold Partner
              </h3>
              <p className="text-[11px] text-amber-800/85 dark:text-zinc-300 truncate max-w-[230px]">
                {shop.name}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-amber-700 hover:text-amber-950 dark:text-zinc-400 dark:hover:text-white cursor-pointer"
          >
            <FiX size={18} />
          </button>
        </div>

        <ShopGoldForm
          key={formKey}
          shop={shop}
          goldConfig={goldConfig}
          myShopData={myShopData}
          onClose={onClose}
        />
      </div>
    </div>
  );
};

export default ShopGoldSettingsModal;
