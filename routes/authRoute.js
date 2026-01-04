const router = require("express").Router();
const {
  registerUserCtrl,
  loginUserCtrl,
  verifyUserAccountCtrl,
} = require("../controllers/authController");
const { googleAuthCtrl } = require("../controllers/googleAuthController");

router.post("/register", registerUserCtrl);

router.post("/login", loginUserCtrl);
router.post("/google", googleAuthCtrl);

router.get("/:userId/verify/:token", verifyUserAccountCtrl);

module.exports = router;
