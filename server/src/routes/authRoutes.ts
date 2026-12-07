import { Router } from "express";
import {
  loginAccount,
  registerUser,
  requestPasswordReset,
  resetPassword,
  verifyEmail,
} from "../controllers/authController";

export function createAuthRouter(): Router {
  const router = Router();

  router.post("/register", registerUser);
  router.get("/verify-email", verifyEmail);
  router.post("/login", loginAccount);
  router.post("/forgot-password", requestPasswordReset);
  router.post("/reset-password", resetPassword);

  return router;
}