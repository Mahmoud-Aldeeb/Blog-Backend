import type { Types } from "mongoose";
import { Comment, type CommentDoc } from "../models/Comment";
import { PUBLIC_AUTHOR_SELECT } from "../domain/publicUser";

export type LeanComment = CommentDoc & { _id: Types.ObjectId };

export const create = (data: Partial<CommentDoc>) => Comment.create(data);

export const findById = (id: string) => Comment.findById(id);

export const findByIdLean = (id: string): Promise<LeanComment | null> =>
  Comment.findById(id).lean<LeanComment | null>();

export const findLikedBy = (id: string) =>
  Comment.findById(id).select("likes").lean<{ likes?: Types.ObjectId[] } | null>();

export const findAllWithAuthor = () => Comment.find().populate("user", PUBLIC_AUTHOR_SELECT);

export const updateText = (id: string, text: string) =>
  Comment.findByIdAndUpdate(id, { $set: { text } }, { new: true });

export const deleteById = (id: string) => Comment.findByIdAndDelete(id);

export const findReplyIds = async (parentId: string): Promise<string[]> =>
  (await Comment.find({ parentId }).select("_id").lean()).map((c) => String(c._id));

/** Replies go with the comment they answer. */
export const deleteRepliesOf = (parentId: string) => Comment.deleteMany({ parentId });

export const deleteByPost = (postId: Types.ObjectId) => Comment.deleteMany({ postId });

export const deleteByAuthor = (userId: Types.ObjectId) => Comment.deleteMany({ user: userId });

export const pushLike = (id: string, userId: string) =>
  Comment.findByIdAndUpdate(id, { $push: { likes: userId } }, { new: true });

export const pullLike = (id: string, userId: string) =>
  Comment.findByIdAndUpdate(id, { $pull: { likes: userId } }, { new: true });

/**
 * Comment counts for a page of posts, in one query. Counting per post cost one
 * round trip per card on every feed request.
 */
export const countByPostIds = async (postIds: Types.ObjectId[]): Promise<Map<string, number>> => {
  if (!postIds.length) return new Map();
  const rows = await Comment.aggregate<{ _id: Types.ObjectId; count: number }>([
    { $match: { postId: { $in: postIds } } },
    { $group: { _id: "$postId", count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((row) => [String(row._id), row.count]));
};
