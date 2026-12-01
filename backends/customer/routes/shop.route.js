import express from "express";
import { isAuth } from "../middleware/isAuth.js";
import {
  createOrEditShop,
  getMyShop,
  getShopByCity,
  getShopEarnings,
  requestShopPayout,
  deleteShop,
  toggleShopStatus,
  getBrands,
  getAvailableShops,
  getPlatformSettings,
} from "../controllers/shop.controller.js";
import upload from "../middleware/multer.js";

const shopRouter = express.Router();
shopRouter.get("/brands", getBrands);
shopRouter.get("/platform-settings", getPlatformSettings);
shopRouter.get("/available-shops", isAuth, getAvailableShops);
shopRouter.post("/create-edit", isAuth, upload.single("image"), createOrEditShop);
shopRouter.post("/toggle-status", isAuth, toggleShopStatus);
shopRouter.get("/get-my", isAuth, getMyShop);
shopRouter.get("/get-by-city/:city", isAuth, getShopByCity);
shopRouter.get("/earnings", isAuth, getShopEarnings);
shopRouter.post("/payout", isAuth, requestShopPayout);
shopRouter.delete("/:shopId", isAuth, deleteShop);

export default shopRouter;
