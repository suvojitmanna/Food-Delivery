import express from "express";
import { isAuth } from "../middleware/isAuth.js";
import {
  getAdminOverview,
  getAllShops,
  updateShopStatus,
  deleteShop,
  getAllDeliveryBoys,
  updateDeliveryBoy,
  deleteDeliveryBoy,
  getAllUsers,
  updateUserRole,
  deleteUser,
  getAllOrders,
  updateOrderStatusByAdmin,
  getAllItems,
  updateItemByAdmin,
  deleteItemByAdmin,
  addItemByAdmin,
  claimAdminRole,
} from "../controllers/admin.controller.js";

const adminRouter = express.Router();

// Middleware: must be logged in
adminRouter.use(isAuth);

// Overview / Analytics
adminRouter.get("/overview", getAdminOverview);

// Shops
adminRouter.get("/shops", getAllShops);
adminRouter.put("/shops/:shopId", updateShopStatus);
adminRouter.delete("/shops/:shopId", deleteShop);

// Delivery Partners
adminRouter.get("/delivery-boys", getAllDeliveryBoys);
adminRouter.put("/delivery-boys/:boyId", updateDeliveryBoy);
adminRouter.delete("/delivery-boys/:boyId", deleteDeliveryBoy);

// Users / Customers
adminRouter.get("/users", getAllUsers);
adminRouter.put("/users/:userId/role", updateUserRole);
adminRouter.delete("/users/:userId", deleteUser);

// Orders
adminRouter.get("/orders", getAllOrders);
adminRouter.put("/orders/:orderId/status", updateOrderStatusByAdmin);

// Menu Items
adminRouter.get("/items", getAllItems);
adminRouter.post("/items", addItemByAdmin);
adminRouter.put("/items/:itemId", updateItemByAdmin);
adminRouter.delete("/items/:itemId", deleteItemByAdmin);

// Claim Admin role
adminRouter.post("/claim-admin", claimAdminRole);

export default adminRouter;
