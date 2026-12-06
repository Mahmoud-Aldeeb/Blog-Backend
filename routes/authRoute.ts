import { Router } from "express";
import {
  registerUserCtrl,
  loginUserCtrl,
  googleAuthCtrl,
  verifyUserAccountCtrl,
} from "../controllers/authController";

const router = Router();

router.post("/register", registerUserCtrl);
router.post("/login", loginUserCtrl);
router.post("/google", googleAuthCtrl);
router.get("/:userId/verify/:token", verifyUserAccountCtrl);

export default router;
