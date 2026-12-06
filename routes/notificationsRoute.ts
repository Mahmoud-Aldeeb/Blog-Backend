import { Router } from "express";
import {
  listNotificationsCtrl,
  markAllReadCtrl,
  markReadCtrl,
  unreadCountCtrl,
  emailUnsubscribeCtrl,
} from "../controllers/notificationsController";
import validateObjectId from "../middlewares/validateObjectId";
import { verifyToken } from "../middlewares/verifyToken";

const router = Router();

// /api/notifications
router.route("/").get(verifyToken, listNotificationsCtrl);

// /api/notifications/email-unsubscribe/:token
router.route("/email-unsubscribe/:token").get(emailUnsubscribeCtrl);

// /api/notifications/unread-count
router.route("/unread-count").get(verifyToken, unreadCountCtrl);

// /api/notifications/read-all
router.route("/read-all").put(verifyToken, markAllReadCtrl);

// /api/notifications/:id/read
router.route("/:id/read").put(validateObjectId, verifyToken, markReadCtrl);

export default router;
