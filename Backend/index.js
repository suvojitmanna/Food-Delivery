import express from "express";
import dotenv from "dotenv";
import connectDb from "./config/db.js";
import cookieParser from "cookie-parser";
import authRouter from "./routes/auth.route.js";
import cors from "cors";
import session from "express-session";
import passport from "passport";
import "./config/passport.js";
import userRouter from "./routes/user.route.js";
import shopRouter from "./routes/shop.route.js";
import itemRouter from "./routes/item.route.js";
import orderRouter from "./routes/order.route.js";
import addressRouter from "./routes/address.route.js";
import adminRouter from "./routes/admin.route.js";
import couponRouter from "./routes/coupon.route.js";
import http from "http"
import { Server } from "socket.io";
import { socketHandler } from "./socket.js";

dotenv.config();

const app = express();
const port = process.env.PORT || 8000;

const server = http.createServer(app);
const corsOriginHandler = (origin, callback) => {
  callback(null, true);
};

const io = new Server(server, {
  cors: {
    origin: corsOriginHandler,
    credentials: true,
    methods: ["POST", "GET", "PUT", "DELETE", "OPTIONS"]
  }
});

app.set("io", io);
app.use(
  cors({
    origin: corsOriginHandler,
    credentials: true,
  })
);

app.use(express.json());
app.use(cookieParser());

app.use(
  session({
    secret: "googleauthsecret",
    resave: false,
    saveUninitialized: false,
  })
);

app.use(passport.initialize());
app.use(passport.session());

app.use("/api/auth", authRouter);
app.use("/api/user", userRouter);
app.use("/api/shop", shopRouter);
app.use("/api/item", itemRouter);
app.use("/api/delivery-address", addressRouter);
app.use("/api/order", orderRouter);
app.use("/api/admin", adminRouter);
app.use("/api/coupon", couponRouter);

socketHandler(io)
connectDb();

app.get("/", (req, res) => {
  res.send("Server is running...");
});

server.listen(port, () => {
  console.log(`Server started at http://localhost:${port}`);
});