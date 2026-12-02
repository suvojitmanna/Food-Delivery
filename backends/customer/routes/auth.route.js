import * as authController from "../controllers/auth.controller.js";
import { isAuth } from "../middleware/isAuth.js";
import { createAuthRouter } from "../../../shared/routes/auth.route.js";

const authRouter = createAuthRouter({
  authController,
  isAuth,
  defaultClientUrl: "http://localhost:5173",
});

export default authRouter;
