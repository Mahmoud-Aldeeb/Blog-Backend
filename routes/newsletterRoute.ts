import { Router } from "express";
import {
  confirmCtrl,
  listSubscribersCtrl,
  subscribeCtrl,
  unsubscribeCtrl,
} from "../controllers/newsletterController";
import { subscribeLimiter } from "../config/rateLimiters";
import { verifyTokenAndAdmin } from "../middlewares/verifyToken";

const router = Router();

// /api/newsletter/subscribe
router.route("/subscribe").post(subscribeLimiter, subscribeCtrl);

// /api/newsletter/confirm/:token
router.route("/confirm/:token").get(confirmCtrl);

// /api/newsletter/unsubscribe/:token
router.route("/unsubscribe/:token").get(unsubscribeCtrl);

// /api/newsletter/subscribers
router.route("/subscribers").get(verifyTokenAndAdmin, listSubscribersCtrl);

export default router;
