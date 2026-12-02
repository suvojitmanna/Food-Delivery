import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, "../.env") });
dotenv.config();

import User from "../models/user.model.js";
import { configureGooglePassport } from "../../../shared/config/passport.js";

configureGooglePassport({
  UserModel: User,
  serviceRole: "deliveryBoy",
  defaultPort: 8003,
});
