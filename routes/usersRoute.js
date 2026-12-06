const router = require("express").Router();
const {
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
} = require("../controllers/usersController");
const {
  verifyTokenAndAdmin,
  verifyTokenAndOnlyUser,
  verifyToken,
  verifyTokenAndAuthorization,
} = require("../middlewares/verifyToken");
const validateObjectId = require("../middlewares/validateObjectId");
const { photoUpload, handleUploadErrors } = require("../middlewares/photoUpload");

// /api/users/profile/
router.route("/profile").get(verifyTokenAndAdmin, getAllUsersProfileCtrl);

// /api/users/profile/:id
router.route("/profile/:id").get(validateObjectId, getUsersProfileCtrl);

// /api/users/profile/:id
router
  .route("/profile/:id")
  .put(validateObjectId, verifyTokenAndOnlyUser, updateUsersProfileCtrl)
  .delete(validateObjectId, verifyTokenAndAuthorization, deleteUserProfileCtrl);

// /api/users/profile/profile-photo-upload

router
  .route("/profile/profile-photo-upload")
  .post(
    verifyToken,
    photoUpload.single("image"),
    handleUploadErrors,
    profilePhotoUploadCtrl,
  );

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

module.exports = router;
