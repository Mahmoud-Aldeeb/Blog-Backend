const mongoose = require("mongoose");
const Joi = require("joi");

const CommentSchema = new mongoose.Schema(
  {
    postId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Post",
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    text: {
      type: String,
      required: true,
    },
    username: {
      type: String,
      required: true,
    },
    profilePhoto: {
      type: Object,
      required: true,
    },
    // Set on a reply: the top-level comment it hangs under. Replies stay one
    // level deep, so a reply to a reply points at the same top-level comment.
    parentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Comment",
      default: null,
    },
    // Who a reply is addressed to, shown when it answers another reply.
    replyToUsername: {
      type: String,
    },
    likes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
  },
  {
    timestamps: true,
  }
);

const Comment = mongoose.model("Comment", CommentSchema);

// validate Create Comment
function validationCreateComment(obj) {
  const schema = Joi.object({
    postId: Joi.string().required(),
    text: Joi.string().required(),
    parentId: Joi.string().hex().length(24).allow(null, ""),
  });
  return schema.validate(obj);
}

function validationUpdateComment(obj) {
  const schema = Joi.object({
    text: Joi.string().required(),
  });
  return schema.validate(obj);
}

module.exports = {
  Comment,
  validationCreateComment,
  validationUpdateComment,
};
