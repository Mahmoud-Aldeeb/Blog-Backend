import { Router } from "express";
import {
  confirmCtrl,
  listSubscribersCtrl,
  subscribeCtrl,
  unsubscribeCtrl,
  queueSendCtrl,
  runBatchCtrl,
  listSendsCtrl,
  cronBatchCtrl,
  removeSubscriberCtrl,
  setSubscriberStatusCtrl,
} from "../controllers/newsletterController";
import validateObjectId from "../middlewares/validateObjectId";
import { subscribeLimiter } from "../config/rateLimiters";
import cronAuth from "../middlewares/cronAuth";
import { verifyTokenAndAdmin } from "../middlewares/verifyToken";

const router = Router();

// /api/newsletter/subscribe
router.route("/subscribe").post(subscribeLimiter, subscribeCtrl);

// /api/newsletter/confirm/:token
router.route("/confirm/:token").get(confirmCtrl);

// /api/newsletter/unsubscribe/:token
router.route("/unsubscribe/:token").get(unsubscribeCtrl);

// /api/newsletter/send/:postId and /api/newsletter/send/:sendId/batch
router.route("/send/:postId").post(verifyTokenAndAdmin, queueSendCtrl);
router.route("/send/:sendId/batch").post(verifyTokenAndAdmin, runBatchCtrl);

// /api/newsletter/cron/batch — called by the scheduler with the cron secret
router.route("/cron/batch").get(cronAuth, cronBatchCtrl);

// /api/newsletter/sends
router.route("/sends").get(verifyTokenAndAdmin, listSendsCtrl);

// /api/newsletter/subscribers
router.route("/subscribers").get(verifyTokenAndAdmin, listSubscribersCtrl);
router
  .route("/subscribers/:id")
  .delete(validateObjectId, verifyTokenAndAdmin, removeSubscriberCtrl)
  .patch(validateObjectId, verifyTokenAndAdmin, setSubscriberStatusCtrl);

export default router;
