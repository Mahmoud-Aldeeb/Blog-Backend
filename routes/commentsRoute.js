const {
  createCommentCtrl,
  getAllCommentsCtrl,
  deleteCommentsCtrl,
  updateCommentCtrl,
  toggleLikeCommentCtrl,
  getCommentLikersCtrl,
} = require("../controllers/commentsController");
const validateObjectId = require("../middlewares/validateObjectId");
const {
  verifyToken,
  verifyTokenAndAdmin,
} = require("../middlewares/verifyToken");

const router = require("express").Router();

// /api/comments
router
  .route("/")
  .post(verifyToken, createCommentCtrl)
  .get(verifyTokenAndAdmin, getAllCommentsCtrl);

// /api/comments/:id
router
  .route("/:id")
  .delete(validateObjectId, verifyToken, deleteCommentsCtrl)
  .put(validateObjectId, verifyToken, updateCommentCtrl);

// /api/comments/:id/likes
router.route("/:id/likes").get(validateObjectId, getCommentLikersCtrl);

// /api/comments/like/:id
router
  .route("/like/:id")
  .put(validateObjectId, verifyToken, toggleLikeCommentCtrl);

module.exports = router;
