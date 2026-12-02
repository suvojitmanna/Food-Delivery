import express from "express";
import { isAuth } from "../middleware/isAuth.js";
import {
  getAdminOverview,
  getAllShops,
  getShopFullDetails,
  getOwnerFullDetails,
  verifyShop,
  updateShopStatus,
  deleteShop,
  getAllDeliveryBoys,
  getDeliveryBoyFullDetails,
  verifyDeliveryBoy,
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
  getAdminEarnings,
  processPlatformPayout,
  getPlatformSettings,
  updatePlatformSettings,
  getAdminGoldOverview,
  grantOrExtendGoldMember,
  updateGoldMemberStatus,
} from "../controllers/admin.controller.js";

const adminRouter = express.Router();

adminRouter.use(isAuth);

adminRouter.get("/overview", getAdminOverview);
adminRouter.get("/gold", getAdminGoldOverview);
adminRouter.post("/gold/members", grantOrExtendGoldMember);
adminRouter.put("/gold/members/:userId", updateGoldMemberStatus);
adminRouter.get("/settings", getPlatformSettings);
adminRouter.put("/settings", updatePlatformSettings);

adminRouter.get("/earnings", getAdminEarnings);
adminRouter.post("/payout", processPlatformPayout);

adminRouter.get("/shops", getAllShops);
adminRouter.get("/shops/:shopId/details", getShopFullDetails);
adminRouter.put("/shops/:shopId/verify", verifyShop);
adminRouter.put("/shops/:shopId", updateShopStatus);
adminRouter.delete("/shops/:shopId", deleteShop);
adminRouter.get("/owners/:ownerId/details", getOwnerFullDetails);

adminRouter.get("/delivery-boys", getAllDeliveryBoys);
adminRouter.get("/delivery-boys/:boyId/details", getDeliveryBoyFullDetails);
adminRouter.put("/delivery-boys/:boyId/verify", verifyDeliveryBoy);
adminRouter.put("/delivery-boys/:boyId", updateDeliveryBoy);
adminRouter.delete("/delivery-boys/:boyId", deleteDeliveryBoy);

adminRouter.get("/users", getAllUsers);
adminRouter.put("/users/:userId/role", updateUserRole);
adminRouter.delete("/users/:userId", deleteUser);

adminRouter.get("/orders", getAllOrders);
adminRouter.put("/orders/:orderId/status", updateOrderStatusByAdmin);

adminRouter.get("/items", getAllItems);
adminRouter.post("/items", addItemByAdmin);
adminRouter.put("/items/:itemId", updateItemByAdmin);
adminRouter.delete("/items/:itemId", deleteItemByAdmin);

adminRouter.post("/claim-admin", claimAdminRole);

export default adminRouter;
