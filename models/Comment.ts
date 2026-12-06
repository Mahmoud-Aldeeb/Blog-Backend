import mongoose, { Schema, type Model, type Types } from "mongoose";

export interface CommentDoc {
  postId: Types.ObjectId;
  user: Types.ObjectId;
  text: string;
  username: string;
  profilePhoto?: string;
  // Set on a reply: the top-level comment it hangs under. Replies stay one
  // level deep, so a reply to a reply points at the same top-level comment.
  parentId?: Types.ObjectId | null;
  // Who a reply is addressed to, shown when it answers another reply.
  replyToUsername?: string;
  likes: Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

const CommentSchema = new Schema<CommentDoc>(
  {
    postId: {
      type: Schema.Types.ObjectId,
      ref: "Post",
      required: true,
    },
    user: {
      type: Schema.Types.ObjectId,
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
      type: Schema.Types.ObjectId,
      ref: "Comment",
      default: null,
    },
    // Who a reply is addressed to, shown when it answers another reply.
    replyToUsername: {
      type: String,
    },
    likes: [
      {
        type: Schema.Types.ObjectId,
        ref: "User",
      },
    ],
  },
  {
    timestamps: true,
  }
);

// Every post page counts its comments and every comment list filters by post.
CommentSchema.index({ postId: 1, createdAt: -1 });

const Comment: Model<CommentDoc> = mongoose.model("Comment", CommentSchema);

export { Comment };
