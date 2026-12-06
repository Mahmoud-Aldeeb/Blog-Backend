const router = require("express").Router();
import { registerUserCtrl, loginUserCtrl, verifyUserAccountCtrl } from "../controllers/authController";
import { googleAuthCtrl } from "../controllers/googleAuthController";

router.post("/register", registerUserCtrl);

router.post("/login", loginUserCtrl);
router.post("/google", googleAuthCtrl);

router.get("/:userId/verify/:token", verifyUserAccountCtrl);

export default router;
