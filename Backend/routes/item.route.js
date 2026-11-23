import express from "express";
import { isAuth } from "../middleware/isAuth.js";
import {
    addItem,
    deleteItem,
    editItem,
    getItemByCity,
    getSingleItem,
    globalSearch,
    toggleItemAvailability,
} from "../controllers/item.controller.js";
import upload from "../middleware/multer.js";

const itemRouter = express.Router();

itemRouter.post("/add-item", isAuth, upload.single("image"), addItem);
itemRouter.post("/edit-item/:itemId", isAuth, upload.single("image"), editItem);
itemRouter.post("/toggle-availability/:itemId", isAuth, toggleItemAvailability);
itemRouter.patch("/toggle-availability/:itemId", isAuth, toggleItemAvailability);
itemRouter.delete("/delete/:itemId", isAuth, deleteItem);
itemRouter.get("/get-by-city/:city", isAuth, getItemByCity);

itemRouter.get("/search", isAuth, globalSearch);
itemRouter.get("/:itemId", isAuth, getSingleItem);


export default itemRouter;