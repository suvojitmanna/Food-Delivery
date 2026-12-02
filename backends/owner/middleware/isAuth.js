import User from "../models/user.model.js";
import { createIsAuth } from "../../../shared/middleware/isAuth.js";

export const isAuth = createIsAuth({
  UserModel: User,
  cookieName: "owner_token",
  allowedRole: "owner",
  portalLabel: "Owner",
});
