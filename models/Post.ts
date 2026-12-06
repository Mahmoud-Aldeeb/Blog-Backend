import mongoose, { Schema, type Model, type Types } from "mongoose";
import Joi from "joi";

export type PostImage = {
  url: string;
  publicId: string | null;
  format?: string;
  /** Set by the API when it rewrites a Cloudinary URL with q_auto and f_auto. */
  optimized_url?: string;
  dimensions?: {
    width?: number;
    height?: number;
  };
};

export interface PostDoc {
  title: string;
  description: string;
  excerpt: string;
  image: PostImage;
  user: Types.ObjectId;
  category: string;
  likes: Types.ObjectId[];
  /** Attached by the posts API, not stored. */
  comments?: unknown[];
  commentCount?: number;
  createdAt: Date;
  updatedAt: Date;
}

const PostSchema = new Schema<PostDoc>(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlenght: 2,
      maxlenght: 100,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlenght: 10,
    },
    excerpt: {
      type: String,
      trim: true,
      maxlength: 240,
      default: "",
    },
    image: {
      type: Object,
      default: {
        url: "",
        publicId: null,
      },
    },
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    category: {
      type: String,
      required: true,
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
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// populate Comment For this Post
PostSchema.virtual("comments", {
  ref: "Comment",
  foreignField: "postId",
  localField: "_id",
});
PostSchema.virtual("commentCount", {
  ref: "Comment",
  localField: "_id",
  foreignField: "postId",
  count: true,
});

// The feed reads newest first and filters by category; without these two the
// list query scans the whole collection once it grows.
PostSchema.index({ createdAt: -1 });
PostSchema.index({ category: 1, createdAt: -1 });

const Post: Model<PostDoc> = mongoose.model("Post", PostSchema);

function validationCreatePost(obj: unknown) {
  const schema = Joi.object({
    title: Joi.string().trim().min(2).max(100).required(),
    description: Joi.string().trim().min(10).required(),
    category: Joi.string().required(),
    excerpt: Joi.string().trim().max(240).allow(""),
  });
  return schema.validate(obj);
}

function validationUpdatePost(obj: unknown) {
  const schema = Joi.object({
    title: Joi.string().trim().min(2).max(100),
    description: Joi.string().trim().min(10),
    category: Joi.string(),
    excerpt: Joi.string().trim().max(240).allow(""),
  });
  return schema.validate(obj);
}

export { Post, validationCreatePost, validationUpdatePost };
