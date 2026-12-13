import express from "express";
import {
  demoLogin,
  googleAuth,
  logOut,
  login,
  register,
} from "../controllers/auth.controller.js";

const authRouter = express.Router();

authRouter.post("/google", googleAuth);
authRouter.post("/register", register);
authRouter.post("/login", login);
authRouter.post("/demo", demoLogin);
authRouter.get("/logout", logOut);

export default authRouter;
