const router = require("express").Router();
import { sendResetPasswordLinkCtrl, getResetPasswordLinkCtrl, resetPasswordCtrl } from "../controllers/passwordController";

// /api/password/reset-password-link
router.post("/reset-password-link", sendResetPasswordLinkCtrl);

// /api/password/reset-password/:userId/:token
router
  .route("/reset-password/:userId/:token")
  .get(getResetPasswordLinkCtrl)
  .post(resetPasswordCtrl);

export default router;
