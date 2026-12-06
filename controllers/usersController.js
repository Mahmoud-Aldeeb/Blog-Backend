const asyncHandler = require("express-async-handler");
const { User, validationUpdateUser } = require("../models/User");
const bcrypt = require("bcryptjs");
const path = require("path");
const fs = require("fs");
const {
  cloudinaryUploadImage,
  cloudinaryRemoveImage,
} = require("../utils/cloudinary");
const { Post } = require("../models/Post");
const { Comment } = require("../models/Comment");
const { cloudinaryRemoveMultipleImage } = require("../utils/cloudinary");
const {
  processImage,
  cleanupTempFiles,
} = require("../middlewares/imageProcessor");

/**---------------------------------------------------
 * @desc Get All Users Profile
 * @router /api/users/profile
 * @method GET
 * @access private (only admin)
  -----------------------------------------------------*/

module.exports.getAllUsersProfileCtrl = asyncHandler(async (req, res) => {
  const users = await User.find().select("-password");

  // User.posts is not kept in sync when posts are written, so count the posts
  // themselves. The admin table shows this number next to each user.
  const counts = await Post.aggregate([
    { $group: { _id: "$user", count: { $sum: 1 } } },
  ]);
  const countByUser = new Map(
    counts.map((row) => [String(row._id), row.count])
  );

  const payload = users.map((user) => {
    const plain = user.toObject();
    plain.postsCount = countByUser.get(String(user._id)) || 0;
    return plain;
  });

  res.status(200).json(payload);
});

/**---------------------------------------------------
 * @desc Get User Profile
 * @router /api/users/profile/:id
 * @method GET
 * @access public
  -----------------------------------------------------*/

module.exports.getUsersProfileCtrl = asyncHandler(async (req, res) => {
  const users = await User.findById(req.params.id)
    .select("-password")
    .populate("posts");
  if (!users) return res.status(404).json({ message: "User not found" });

  // Replies on this writer's posts: the profile cards show a reply count per
  // post and the stats row shows the total, so count them here.
  const postIds = (users.posts || []).map((post) => post._id);
  const counts = postIds.length
    ? await Comment.aggregate([
        { $match: { postId: { $in: postIds } } },
        { $group: { _id: "$postId", count: { $sum: 1 } } },
      ])
    : [];
  const countByPost = new Map(
    counts.map((row) => [String(row._id), row.count])
  );

  const payload = users.toObject();
  payload.posts = (users.posts || []).map((post) => {
    const plain = post.toObject();
    plain.commentCount = countByPost.get(String(post._id)) || 0;
    return plain;
  });
  payload.repliesReceived = payload.posts.reduce(
    (total, post) => total + post.commentCount,
    0
  );

  // Counts only. The full follow list is served by the followers and
  // following endpoints, not inside every profile payload.
  payload.followersCount = await User.countDocuments({ following: users._id });
  payload.followingCount = (users.following || []).length;
  delete payload.following;

  res.status(200).json(payload);
});

/**---------------------------------------------------
 * @desc Update User Profile
 * @router /api/users/profile/:id
 * @method PUT
 * @access private (only user himself)
  -----------------------------------------------------*/

module.exports.updateUsersProfileCtrl = asyncHandler(async (req, res) => {
  const { error } = validationUpdateUser(req.body);
  if (error) return res.status(400).send(error.details[0].message);

  if (req.body.password) {
    const salt = await bcrypt.genSalt(10);
    req.body.password = await bcrypt.hash(req.body.password, salt);
  }
  const updateUser = await User.findByIdAndUpdate(
    req.params.id,
    {
      $set: {
        username: req.body.username,
        password: req.body.password,
        bio: req.body.bio,
      },
    },
    { new: true }
  )
    .select("-password")
    .populate("posts");
  res.status(200).json(updateUser);
});

/**---------------------------------------------------
 * @desc Get Count Users
 * @router /api/users/countAll
 * @method GET
 * @access private (only admin)
  -----------------------------------------------------*/

module.exports.getUsersCountCtrl = asyncHandler(async (req, res) => {
  const users = await User.countDocuments();
  res.status(200).json(users);
});
module.exports.getUsersCountCtrlAll = asyncHandler(async (req, res) => {
  const users = await User.countDocuments();
  res.status(200).json(users);
});

/**---------------------------------------------------
 * @desc Profile Photo Upload
 * @router /api/users/profile/profile-photo-upload
 * @method Post
 * @access private (only logged in user)
  -----------------------------------------------------*/

module.exports.profilePhotoUploadCtrl = asyncHandler(async (req, res) => {
  // 1. Validation
  if (!req.file) {
    return res.status(400).json({ message: "No file uploaded" });
  }

  const uploadedPath = req.file.path;
  let optimizedPath = null;

  try {
    // 2. Shrink the photo before it leaves the server (a phone photo is
    //    several thousand pixels wide; a profile photo needs 800).
    optimizedPath = await processImage(uploadedPath, {
      maxWidth: 800,
      maxHeight: 800,
      quality: 82,
    });

    // 3. Upload to cloudinary
    const result = await cloudinaryUploadImage(optimizedPath);

    // 4. Get the user from DB
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: "User not found" });

    // 5. Delete the old profile photo, but never let a stale publicId stop
    //    the new photo from being saved.
    const oldPublicId = user.profilePhoto && user.profilePhoto.publicId;
    if (oldPublicId) {
      try {
        await cloudinaryRemoveImage(oldPublicId);
      } catch (error) {
        console.error("Could not remove the old profile photo:", error.message);
      }
    }

    // 6. Change the profilePhoto field in the DB
    user.profilePhoto = {
      publicId: result.public_id,
      url: result.secure_url,
    };
    await user.save();

    // 7. Send response to client
    return res.status(200).json({
      message: "Profile photo updated",
      profilePhoto: user.profilePhoto,
    });
  } finally {
    // 8. Remove the temporary files, whatever happened above
    cleanupTempFiles([uploadedPath, optimizedPath]);
  }
});

/**---------------------------------------------------
 * @desc Delete User Profile (Account)
 * @router /api/users/profile/:id
 * @method Delete
 * @access private (only user himself or admin)
  -----------------------------------------------------*/

module.exports.deleteUserProfileCtrl = asyncHandler(async (req, res) => {
  // 1. Get the user from DB
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ message: "User not found" });

  // 2. Get all posts from DB @TODO
  const posts = await Post.find({ user: user._id });

  // 3. Get the public ids from posts @TODO
  const publicIds = posts?.map((post) => post.image.publicId);
  // 4. Delete all posts image from cloudinary that belong to this user @TODO
  if (publicIds?.length > 0) {
    await cloudinaryRemoveMultipleImage(publicIds);
  }

  // 5. Delete the profile picture from cloudinary
  // if (user.profilePhoto.publicId !== null) {
  //   await cloudinaryRemoveImage(user.profilePhoto.publicId);
  // }
  const profilePublicId = user.profilePhoto && user.profilePhoto.publicId;
  if (profilePublicId) {
    try {
      await cloudinaryRemoveImage(profilePublicId);
    } catch (error) {
      console.error("Could not remove the profile photo:", error.message);
    }
  }

  // 6. Delete user posts & comments @TODO
  await Post.deleteMany({ user: user._id });
  await Comment.deleteMany({ user: user._id });

  // 7. Delete the user himself
  await User.findByIdAndDelete(req.params.id);

  // 8. Send a response to the client
  res.status(200).json({ message: "User deleted successfully" });
});


/**---------------------------------------------------
 * @desc Follow a user
 * @router /api/users/follow/:id
 * @method POST
 * @access private (logged in user)
  -----------------------------------------------------*/
module.exports.followUserCtrl = asyncHandler(async (req, res) => {
  const me = String(req.user._id);
  if (me === req.params.id) {
    return res.status(400).json({ message: "You cannot follow yourself" });
  }
  const target = await User.findById(req.params.id).select("_id");
  if (!target) return res.status(404).json({ message: "User not found" });

  await User.updateOne({ _id: me }, { $addToSet: { following: target._id } });
  const followersCount = await User.countDocuments({ following: target._id });
  res.status(200).json({ isFollowing: true, followersCount });
});

/**---------------------------------------------------
 * @desc Unfollow a user
 * @router /api/users/follow/:id
 * @method DELETE
 * @access private (logged in user)
  -----------------------------------------------------*/
module.exports.unfollowUserCtrl = asyncHandler(async (req, res) => {
  const me = String(req.user._id);
  const target = await User.findById(req.params.id).select("_id");
  if (!target) return res.status(404).json({ message: "User not found" });

  await User.updateOne({ _id: me }, { $pull: { following: target._id } });
  const followersCount = await User.countDocuments({ following: target._id });
  res.status(200).json({ isFollowing: false, followersCount });
});

/**---------------------------------------------------
 * @desc Does the logged in user follow this user
 * @router /api/users/follow/:id
 * @method GET
 * @access private (logged in user)
  -----------------------------------------------------*/
module.exports.followStateCtrl = asyncHandler(async (req, res) => {
  const exists = await User.exists({
    _id: req.user._id,
    following: req.params.id,
  });
  res.status(200).json({ isFollowing: !!exists });
});

const PEOPLE_FIELDS = "username profilePhoto bio";
const PEOPLE_PER_PAGE = 30;

/**---------------------------------------------------
 * @desc People who follow this user
 * @router /api/users/profile/:id/followers?page=1
 * @method GET
 * @access public
  -----------------------------------------------------*/
module.exports.getFollowersCtrl = asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const filter = { following: req.params.id };
  const [total, people] = await Promise.all([
    User.countDocuments(filter),
    User.find(filter)
      .select(PEOPLE_FIELDS)
      .sort({ username: 1 })
      .skip((page - 1) * PEOPLE_PER_PAGE)
      .limit(PEOPLE_PER_PAGE)
      .lean(),
  ]);
  res.status(200).json({ total, page, people });
});

/**---------------------------------------------------
 * @desc People this user follows
 * @router /api/users/profile/:id/following?page=1
 * @method GET
 * @access public
  -----------------------------------------------------*/
module.exports.getFollowingCtrl = asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const user = await User.findById(req.params.id).select("following").lean();
  if (!user) return res.status(404).json({ message: "User not found" });
  const ids = user.following || [];
  const people = await User.find({ _id: { $in: ids } })
    .select(PEOPLE_FIELDS)
    .sort({ username: 1 })
    .skip((page - 1) * PEOPLE_PER_PAGE)
    .limit(PEOPLE_PER_PAGE)
    .lean();
  res.status(200).json({ total: ids.length, page, people });
});
