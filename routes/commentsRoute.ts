import { Router } from "express";
import {
  createCommentCtrl,
  getAllCommentsCtrl,
  deleteCommentsCtrl,
  updateCommentCtrl,
  toggleLikeCommentCtrl,
  getCommentLikersCtrl,
} from "../controllers/commentsController";
import validateObjectId from "../middlewares/validateObjectId";
import { verifyToken, verifyTokenAndAdmin } from "../middlewares/verifyToken";

const router = Router();

// /api/comments
router.route("/").post(verifyToken, createCommentCtrl).get(verifyTokenAndAdmin, getAllCommentsCtrl);

// /api/comments/:id
router
  .route("/:id")
  .delete(validateObjectId, verifyToken, deleteCommentsCtrl)
  .put(validateObjectId, verifyToken, updateCommentCtrl);

// /api/comments/:id/likes
router.route("/:id/likes").get(validateObjectId, getCommentLikersCtrl);

// /api/comments/like/:id
router.route("/like/:id").put(validateObjectId, verifyToken, toggleLikeCommentCtrl);

export default router;
