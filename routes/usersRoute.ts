import { Router } from "express";
import {
  getAllUsersProfileCtrl,
  getUsersProfileCtrl,
  updateUsersProfileCtrl,
  getUsersCountCtrl,
  profilePhotoUploadCtrl,
  deleteUserProfileCtrl,
  getUsersCountCtrlAll,
  followUserCtrl,
  unfollowUserCtrl,
  followStateCtrl,
  getFollowersCtrl,
  getFollowingCtrl,
  searchUsernamesCtrl,
} from "../controllers/usersController";
import {
  verifyTokenAndAdmin,
  verifyTokenAndOnlyUser,
  verifyToken,
  verifyTokenAndAuthorization,
} from "../middlewares/verifyToken";
import validateObjectId from "../middlewares/validateObjectId";
import { photoUpload, handleUploadErrors } from "../middlewares/photoUpload";

const router = Router();

// /api/users/search — usernames for @mentions
router.route("/search").get(searchUsernamesCtrl);

// /api/users/profile
router.route("/profile").get(verifyTokenAndAdmin, getAllUsersProfileCtrl);

// /api/users/profile/:id
router
  .route("/profile/:id")
  .get(validateObjectId, getUsersProfileCtrl)
  .put(validateObjectId, verifyTokenAndOnlyUser, updateUsersProfileCtrl)
  .delete(validateObjectId, verifyTokenAndAuthorization, deleteUserProfileCtrl);

// /api/users/profile/profile-photo-upload
router
  .route("/profile/profile-photo-upload")
  .post(verifyToken, photoUpload.single("image"), handleUploadErrors, profilePhotoUploadCtrl);

// /api/users/profile/:id/followers and /following
router.route("/profile/:id/followers").get(validateObjectId, getFollowersCtrl);
router.route("/profile/:id/following").get(validateObjectId, getFollowingCtrl);

// /api/users/follow/:id
router
  .route("/follow/:id")
  .get(validateObjectId, verifyToken, followStateCtrl)
  .post(validateObjectId, verifyToken, followUserCtrl)
  .delete(validateObjectId, verifyToken, unfollowUserCtrl);

// /api/users/count
router.route("/count").get(verifyTokenAndAdmin, getUsersCountCtrl);
router.route("/countAll").get(getUsersCountCtrlAll);

export default router;
