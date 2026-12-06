import express from "express";

const router = express.Router();
import { createPostCtrl, getAllPostsCtrl, getSinglePostCtrl, getPostCountCtrl, deletePostCtrl, updatePostCtrl, updatePostImageCtrl, toggleLikeCtrl, getPostLikersCtrl, getFollowingFeedCtrl } from "../controllers/postsController";
import { verifyToken } from "../middlewares/verifyToken";
import { photoUpload, handleUploadErrors } from "../middlewares/photoUpload";
import validateObjectId from "../middlewares/validateObjectId";

// /api/posts
router
  .route("/")
  .post(
    verifyToken,
    photoUpload.single("image"),
    handleUploadErrors,
    createPostCtrl,
  )
  .get(getAllPostsCtrl);

router.route("/count").get(getPostCountCtrl);

// /api/posts/following
router.route("/following").get(verifyToken, getFollowingFeedCtrl);

// /api/posts/:id
router
  .route("/:id")
  .get(validateObjectId, getSinglePostCtrl)
  .delete(validateObjectId, verifyToken, deletePostCtrl)
  .put(validateObjectId, verifyToken, updatePostCtrl);

// /api/posts/upload-image/:id
router
  .route("/upload-image/:id")
  .put(
    validateObjectId,
    verifyToken,
    photoUpload.single("image"),
    updatePostImageCtrl,
  );

// /api/posts/:id/likes
router.route("/:id/likes").get(validateObjectId, getPostLikersCtrl);

// /api/posts/like/:id
router.route("/like/:id").put(validateObjectId, verifyToken, toggleLikeCtrl);

export default router;
