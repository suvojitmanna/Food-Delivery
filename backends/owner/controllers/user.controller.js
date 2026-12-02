import { createUserController } from "../../../shared/controllers/user.controller.js";

export const { getCurrentUser, updateRole, updateUserLocation } =
  createUserController({ serviceRole: "owner" });
