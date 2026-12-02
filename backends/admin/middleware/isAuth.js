import User from "../models/user.model.js";
import { createIsAuth } from "../../../shared/middleware/isAuth.js";

export const isAuth = createIsAuth({
  UserModel: User,
  cookieName: "admin_token",
  allowedRole: "admin",
  portalLabel: "Admin",
});
