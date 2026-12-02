export const getTodayISTDateStr = () => {
  const now = new Date();
  try {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Kolkata",
      hour12: false,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    const parts = formatter.formatToParts(now);
    const map = {};
    parts.forEach((p) => {
      map[p.type] = p.value;
    });
    return `${map.year}-${map.month}-${map.day}`;
  } catch {
    return now.toISOString().split("T")[0];
  }
};

export const parseDailyQuantityInput = (rawValue) => {
  if (rawValue === undefined) {
    return { provided: false, value: undefined };
  }
  if (rawValue === null || String(rawValue).trim() === "") {
    return { provided: true, value: null };
  }
  const num = Number(rawValue);
  if (!Number.isFinite(num) || num < 0) {
    return {
      provided: true,
      error: "Quantity per day must be a valid non-negative number.",
    };
  }
  return { provided: true, value: Math.floor(num) };
};

export const formatItemStockPayload = (item, availabilityChanged = false) => ({
  itemId: item._id?.toString(),
  shopId: (item.shop?._id || item.shop)?.toString(),
  name: item.name,
  isAvailable: item.isAvailable !== false,
  dailyQuantity: item.dailyQuantity ?? null,
  remainingQuantity: item.remainingQuantity ?? null,
  lastQuantityResetDate: item.lastQuantityResetDate || "",
  availabilityChanged: Boolean(availabilityChanged),
});

export const syncDailyStockForItems = async (ItemModel, items = []) => {
  if (!Array.isArray(items) || items.length === 0) return items;

  const todayStr = getTodayISTDateStr();
  const updates = [];

  for (const item of items) {
    if (!item || !item._id) continue;
    if (item.dailyQuantity === null || item.dailyQuantity === undefined)
      continue;

    const dailyQty = Math.max(0, Math.floor(Number(item.dailyQuantity)));
    const needsNewDayReset = item.lastQuantityResetDate !== todayStr;
    const needsRemainingInit =
      item.remainingQuantity === null || item.remainingQuantity === undefined;

    if (!needsNewDayReset && !needsRemainingInit) continue;

    const nextRemaining = dailyQty;
    let nextIsAvailable = item.isAvailable !== false;
    let nextAutoOutOfStock = Boolean(item.autoOutOfStock);

    if (needsNewDayReset) {
      if (dailyQty === 0) {
        nextIsAvailable = false;
        nextAutoOutOfStock = true;
      } else if (
        item.autoOutOfStock === true ||
        item.remainingQuantity === 0 ||
        !item.lastQuantityResetDate
      ) {
        nextIsAvailable = true;
        nextAutoOutOfStock = false;
      }
    } else if (dailyQty === 0) {
      nextIsAvailable = false;
      nextAutoOutOfStock = true;
    }

    item.remainingQuantity = nextRemaining;
    item.lastQuantityResetDate = todayStr;
    item.isAvailable = nextIsAvailable;
    item.autoOutOfStock = nextAutoOutOfStock;

    updates.push(
      ItemModel.updateOne(
        needsNewDayReset
          ? { _id: item._id, lastQuantityResetDate: { $ne: todayStr } }
          : { _id: item._id, remainingQuantity: null },
        {
          $set: {
            remainingQuantity: nextRemaining,
            lastQuantityResetDate: todayStr,
            isAvailable: nextIsAvailable,
            autoOutOfStock: nextAutoOutOfStock,
          },
        },
      ),
    );
  }

  if (updates.length > 0) {
    await Promise.all(updates);
  }

  return items;
};

export const syncDailyStockForShops = async (ItemModel, shops = []) => {
  const list = Array.isArray(shops) ? shops : shops ? [shops] : [];
  const allItems = [];
  for (const shop of list) {
    if (shop && Array.isArray(shop.items)) {
      allItems.push(...shop.items);
    }
  }
  if (allItems.length > 0) {
    await syncDailyStockForItems(ItemModel, allItems);
  }
  return shops;
};

const aggregateOrderItems = (shopOrders = []) => {
  const map = new Map();
  for (const shopOrder of shopOrders || []) {
    for (const entry of shopOrder?.items || []) {
      const rawId = entry?.item?._id || entry?.item || entry?._id;
      if (!rawId) continue;
      const itemId = rawId.toString();
      const qty = Math.max(1, Math.floor(Number(entry?.quantity || 1)));
      const existing = map.get(itemId);
      if (existing) {
        existing.quantity += qty;
      } else {
        map.set(itemId, {
          itemId,
          quantity: qty,
          name: entry?.name || "Item",
        });
      }
    }
  }
  return Array.from(map.values());
};

export const reserveOrderItemsStock = async (
  ItemModel,
  shopOrders = [],
  { deduct = true, strictStock = true } = {},
) => {
  const aggregated = aggregateOrderItems(shopOrders);
  if (aggregated.length === 0) {
    return { ok: true, updatedItems: [] };
  }

  const itemIds = aggregated.map((a) => a.itemId);
  const dbItems = await ItemModel.find({ _id: { $in: itemIds } });
  await syncDailyStockForItems(ItemModel, dbItems);

  const itemMap = new Map(dbItems.map((it) => [it._id.toString(), it]));

  for (const { itemId, quantity, name } of aggregated) {
    const dbItem = itemMap.get(itemId);
    if (!dbItem) {
      return {
        ok: false,
        status: 404,
        message: `"${name}" is no longer available on the menu.`,
      };
    }

    if (strictStock && dbItem.isAvailable === false) {
      return {
        ok: false,
        status: 400,
        message: `"${dbItem.name}" is currently out of stock.`,
      };
    }

    if (dbItem.dailyQuantity !== null && dbItem.dailyQuantity !== undefined) {
      const avail = Math.max(0, Number(dbItem.remainingQuantity ?? 0));
      if (strictStock && avail < quantity) {
        return {
          ok: false,
          status: 400,
          message:
            avail <= 0
              ? `"${dbItem.name}" is sold out for today.`
              : `Only ${avail} left for "${dbItem.name}" today (requested ${quantity}).`,
        };
      }
    }
  }

  if (!deduct) {
    return { ok: true, updatedItems: [] };
  }

  const appliedDeductions = [];
  const updatedItems = [];

  for (const { itemId, quantity } of aggregated) {
    const dbItem = itemMap.get(itemId);
    if (
      !dbItem ||
      dbItem.dailyQuantity === null ||
      dbItem.dailyQuantity === undefined
    ) {
      continue;
    }

    const prevAvailable = dbItem.isAvailable !== false;

    let updated = await ItemModel.findOneAndUpdate(
      {
        _id: itemId,
        dailyQuantity: { $ne: null },
        isAvailable: { $ne: false },
        remainingQuantity: { $gte: quantity },
      },
      { $inc: { remainingQuantity: -quantity } },
      { returnDocument: "after" },
    );

    if (!updated) {
      if (strictStock) {
        for (const prev of appliedDeductions) {
          await ItemModel.updateOne(
            { _id: prev.itemId },
            {
              $inc: { remainingQuantity: prev.quantity },
              ...(prev.flippedOutOfStock
                ? { $set: { isAvailable: true, autoOutOfStock: false } }
                : {}),
            },
          );
        }

        const freshItem = await ItemModel.findById(itemId);
        const avail = Math.max(0, Number(freshItem?.remainingQuantity ?? 0));
        const itemName = freshItem?.name || dbItem.name;
        return {
          ok: false,
          status: 400,
          message:
            freshItem?.isAvailable === false || avail <= 0
              ? `"${itemName}" just sold out for today.`
              : `Only ${avail} left for "${itemName}" today (requested ${quantity}).`,
        };
      }

      const latest = await ItemModel.findById(itemId);
      if (
        latest &&
        latest.dailyQuantity !== null &&
        latest.dailyQuantity !== undefined
      ) {
        const nextRemaining = Math.max(
          0,
          Number(latest.remainingQuantity ?? 0) - quantity,
        );
        latest.remainingQuantity = nextRemaining;
        if (nextRemaining <= 0) {
          latest.isAvailable = false;
          latest.autoOutOfStock = true;
        }
        await latest.save();
        updated = latest;
      }
    }

    if (updated) {
      let flippedOutOfStock = false;
      if (updated.remainingQuantity <= 0) {
        const zeroed = await ItemModel.findOneAndUpdate(
          { _id: itemId, remainingQuantity: { $lte: 0 } },
          {
            $set: {
              remainingQuantity: 0,
              isAvailable: false,
              autoOutOfStock: true,
            },
          },
          { returnDocument: "after" },
        );
        if (zeroed) {
          updated = zeroed;
        }
        flippedOutOfStock = prevAvailable;
      }

      appliedDeductions.push({ itemId, quantity, flippedOutOfStock });
      updatedItems.push(
        formatItemStockPayload(
          updated,
          prevAvailable !== (updated.isAvailable !== false),
        ),
      );
    }
  }

  return { ok: true, updatedItems };
};

export const restoreOrderItemsStock = async (ItemModel, shopOrders = []) => {
  const aggregated = aggregateOrderItems(shopOrders);
  if (aggregated.length === 0) return [];

  const todayStr = getTodayISTDateStr();
  const itemIds = aggregated.map((a) => a.itemId);
  const dbItems = await ItemModel.find({ _id: { $in: itemIds } });
  await syncDailyStockForItems(ItemModel, dbItems);

  const itemMap = new Map(dbItems.map((it) => [it._id.toString(), it]));
  const updatedItems = [];

  for (const { itemId, quantity } of aggregated) {
    const dbItem = itemMap.get(itemId);
    if (
      !dbItem ||
      dbItem.dailyQuantity === null ||
      dbItem.dailyQuantity === undefined ||
      dbItem.lastQuantityResetDate !== todayStr
    ) {
      continue;
    }

    const prevAvailable = dbItem.isAvailable !== false;
    const dailyMax = Math.max(0, Number(dbItem.dailyQuantity));

    let updated = await ItemModel.findOneAndUpdate(
      {
        _id: itemId,
        dailyQuantity: { $ne: null },
        lastQuantityResetDate: todayStr,
      },
      { $inc: { remainingQuantity: quantity } },
      { returnDocument: "after" },
    );

    if (updated && Number(updated.remainingQuantity) > dailyMax) {
      updated =
        (await ItemModel.findOneAndUpdate(
          { _id: itemId, remainingQuantity: { $gt: dailyMax } },
          { $set: { remainingQuantity: dailyMax } },
          { returnDocument: "after" },
        )) || updated;
    }

    if (
      updated &&
      updated.autoOutOfStock === true &&
      Number(updated.remainingQuantity) > 0
    ) {
      updated =
        (await ItemModel.findOneAndUpdate(
          { _id: itemId, autoOutOfStock: true, remainingQuantity: { $gt: 0 } },
          { $set: { isAvailable: true, autoOutOfStock: false } },
          { returnDocument: "after" },
        )) || updated;
    }

    if (updated) {
      updatedItems.push(
        formatItemStockPayload(
          updated,
          prevAvailable !== (updated.isAvailable !== false),
        ),
      );
    }
  }

  return updatedItems;
};

export const emitItemStockUpdates = (io, updatedItems = []) => {
  if (!io || !Array.isArray(updatedItems) || updatedItems.length === 0) return;

  for (const payload of updatedItems) {
    io.emit("item-stock-updated", payload);
    if (payload.availabilityChanged) {
      io.emit("item-availability-updated", payload);
    }
  }
};
