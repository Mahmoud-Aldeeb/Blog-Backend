import mongoose, { Schema, type Model, type Types } from "mongoose";

/** A post someone kept to read again. One row per reader and post. */
export interface BookmarkDoc {
  user: Types.ObjectId;
  post: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const BookmarkSchema = new Schema<BookmarkDoc>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    post: { type: Schema.Types.ObjectId, ref: "Post", required: true },
  },
  { timestamps: true }
);

// Saving twice is the same as saving once, and the list is newest first.
BookmarkSchema.index({ user: 1, post: 1 }, { unique: true });
BookmarkSchema.index({ user: 1, createdAt: -1 });

const Bookmark: Model<BookmarkDoc> = mongoose.model("Bookmark", BookmarkSchema);

export { Bookmark };
