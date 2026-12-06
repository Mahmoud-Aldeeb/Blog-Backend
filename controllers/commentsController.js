const asyncHandler = require("express-async-handler");
const {
  Comment,
  validationCreateComment,
  validationUpdateComment,
} = require("../models/Comment");
const { User } = require("../models/User");
const { Post } = require("../models/Post");

/**---------------------------------------------------
 * @desc Create New Comment
 * @router /api/comments
 * @method POST
 * @access private (only logged in user)
  -----------------------------------------------------*/

module.exports.createCommentCtrl = asyncHandler(async (req, res) => {
  const { error } = validationCreateComment(req.body);
  if (error) return res.status(400).send(error.details[0].message);

  const profile = await User.findById(req.user._id);

  // A reply must answer a comment on the same post. Replies stay one level
  // deep: answering a reply attaches to that reply's top-level comment.
  let parentId = null;
  let replyToUsername;
  if (req.body.parentId) {
    const parent = await Comment.findById(req.body.parentId);
    if (!parent) {
      return res.status(404).json({ message: "Comment to reply to not found" });
    }
    if (parent.postId.toString() !== req.body.postId) {
      return res
        .status(400)
        .json({ message: "That comment belongs to a different post" });
    }
    parentId = parent.parentId || parent._id;
    replyToUsername = parent.username;
  }

  const comment = await Comment.create({
    postId: req.body.postId,
    text: req.body.text,
    user: req.user._id,
    username: profile.username,
    profilePhoto: profile?.profilePhoto?.url,
    parentId,
    replyToUsername,
  });
  res.status(201).json(comment);
  console.log(comment);
});

/**---------------------------------------------------
 * @desc Get All Comments
 * @router /api/comments
 * @method GET
 * @access private (only admin)
  -----------------------------------------------------*/

module.exports.getAllCommentsCtrl = asyncHandler(async (req, res) => {
  const comments = await Comment.find().populate("user", "-password");
  res.status(200).json(comments);
});

/**---------------------------------------------------
 * @desc Delete Comments
 * @router /api/comments/:id
 * @method DELETE
 * @access private (only admin or owner of the comment)
  -----------------------------------------------------*/

module.exports.deleteCommentsCtrl = asyncHandler(async (req, res) => {
  const comments = await Comment.findById(req.params.id);
  if (!comments) return res.status(404).json({ message: "Comment not found" });

  if (req.user.isAdmin || req.user._id == comments.user.toString()) {
    await Comment.findByIdAndDelete(req.params.id);
    // Replies go with the comment they answer.
    await Comment.deleteMany({ parentId: req.params.id });
    res
      .status(200)
      .json({ message: "Comment deleted successfully", postId: comments._id });
  } else {
    res.status(401).json({ message: "Unauthorized" });
  }
});

/**---------------------------------------------------
 * @desc Update Comment
 * @router /api/comments/:id
 * @method PUT
 * @access private (only owner of the comment)
  -----------------------------------------------------*/

module.exports.updateCommentCtrl = asyncHandler(async (req, res) => {
  const { error } = validationUpdateComment(req.body);
  if (error) return res.status(400).send(error.details[0].message);

  const comment = await Comment.findById(req.params.id);
  if (!comment) {
    return res.status(404).json({ message: "Comment not found" });
  }

  if (req.user._id !== comment.user.toString()) {
    return res
      .status(401)
      .json({ message: "access denied, you are not allowed" });
  }
  const updatedComment = await Comment.findByIdAndUpdate(
    req.params.id,
    {
      $set: {
        text: req.body.text,
      },
    },
    { new: true }
  );

  res.status(200).json(updatedComment);
});

/**---------------------------------------------------
 * @desc Toggle Like  
 * @router /api/comments/like/:id
 * @method PUT
 * @access private (only owner of the post)
  -----------------------------------------------------*/

module.exports.toggleLikeCommentCtrl = asyncHandler(async (req, res) => {
  const loggedInUser = req.user._id;
  const { id: commentId } = req.params;
  let comment = await Comment.findById(commentId);
  if (!comment) return res.status(404).json({ message: "Comment not found" });

  const isCommentAlreadyLiked = comment.likes.find(
    (user) => user.toString() === loggedInUser.toString()
  );

  if (isCommentAlreadyLiked) {
    comment = await Comment.findByIdAndUpdate(
      commentId,
      {
        $pull: { likes: loggedInUser },
      },
      { new: true }
    );
  } else {
    comment = await Comment.findByIdAndUpdate(
      commentId,
      {
        $push: { likes: loggedInUser },
      },
      { new: true }
    );
  }

  res.status(200).json(comment);
});

const LIKERS_PER_PAGE = 30;

/**---------------------------------------------------
 * @desc People who liked this comment
 * @router /api/comments/:id/likes?page=1
 * @method GET
 * @access public
  -----------------------------------------------------*/
module.exports.getCommentLikersCtrl = asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const item = await Comment.findById(req.params.id).select("likes").lean();
  if (!item) return res.status(404).json({ message: "Comment not found" });
  const ids = item.likes || [];
  const people = await User.find({ _id: { $in: ids } })
    .select("username profilePhoto bio")
    .sort({ username: 1 })
    .skip((page - 1) * LIKERS_PER_PAGE)
    .limit(LIKERS_PER_PAGE)
    .lean();
  res.status(200).json({ total: ids.length, page, people });
});
