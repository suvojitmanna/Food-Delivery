import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import axios from "axios";
import { FiDollarSign } from "react-icons/fi";
import { glassToast, serverUrl } from "../../config";
import { updateShopStatus } from "../../redux/ownerSlice";
import socket from "../../socket";

const ShopCodToggle = ({ shop }) => {
  const dispatch = useDispatch();
  const platformCodEnabled = useSelector(
    (state) => state.owner.platformSettings?.isCodEnabled !== false
  );
  const [updating, setUpdating] = useState(false);

  if (!shop?._id) return null;

  const isCodOn = shop.isCodEnabled !== false;

  const handleToggleCod = async (nextIsCodEnabled) => {
    if (updating || nextIsCodEnabled === isCodOn) return;

    setUpdating(true);
    dispatch(updateShopStatus({ shopId: shop._id, isCodEnabled: nextIsCodEnabled }));

    socket.emit("update-shop-status", {
      shopId: shop._id,
      isCodEnabled: nextIsCodEnabled,
      name: shop.name,
    });

    try {
      const res = await axios.post(
        `${serverUrl}/api/shop/toggle-status`,
        { shopId: shop._id, isCodEnabled: nextIsCodEnabled },
        { withCredentials: true }
      );
      if (res.data?.success) {
        glassToast(
          nextIsCodEnabled
            ? `💵 Cash on Delivery turned ON for ${shop.name}`
            : `💳 Cash on Delivery turned OFF for ${shop.name} (Online Payment Only)`,
          nextIsCodEnabled ? "success" : "error"
        );
      }
    } catch (error) {
      dispatch(updateShopStatus({ shopId: shop._id, isCodEnabled: isCodOn }));
      socket.emit("update-shop-status", {
        shopId: shop._id,
        isCodEnabled: isCodOn,
        name: shop.name,
      });
      console.error("COD toggle error:", error);
      glassToast(
        error.response?.data?.message || `Failed to update COD setting for ${shop.name}`,
        "error"
      );
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="inline-flex items-center gap-2 flex-wrap">
      <div
        role="group"
        aria-label={`Set Cash on Delivery for ${shop.name || "shop"}`}
        title={
          platformCodEnabled
            ? "Allow or block Cash on Delivery (COD) for customers"
            : "Vingo Admin has paused COD globally; your outlet preference is saved"
        }
        className={`inline-flex items-center rounded-xl border border-slate-200/80 dark:border-zinc-700/80 bg-slate-100/90 dark:bg-zinc-900 p-0.5 shrink-0 ${
          updating ? "opacity-70" : ""
        }`}
      >
        <span className="px-2 text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-zinc-400 inline-flex items-center gap-1 select-none">
          <FiDollarSign size={11} className="text-emerald-600 dark:text-emerald-400" />
          COD
        </span>
        <button
          type="button"
          disabled={updating}
          aria-pressed={isCodOn}
          onClick={() => handleToggleCod(true)}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition cursor-pointer disabled:cursor-wait ${
            isCodOn
              ? "bg-emerald-600 text-white shadow-xs"
              : "text-slate-600 dark:text-zinc-400 hover:text-emerald-700 dark:hover:text-emerald-400"
          }`}
        >
          ON
        </button>
        <button
          type="button"
          disabled={updating}
          aria-pressed={!isCodOn}
          onClick={() => handleToggleCod(false)}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition cursor-pointer disabled:cursor-wait ${
            !isCodOn
              ? "bg-amber-600 text-white shadow-xs"
              : "text-slate-600 dark:text-zinc-400 hover:text-amber-700 dark:hover:text-amber-400"
          }`}
        >
          OFF
        </button>
      </div>

      {!platformCodEnabled && (
        <span
          title="Vingo Admin has turned off Cash on Delivery platform-wide"
          className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60"
        >
          Paused by Admin
        </span>
      )}
    </div>
  );
};

export default ShopCodToggle;
