import type { QueryFilter, Types, UpdateQuery } from "mongoose";
import { Post, type PostDoc } from "../models/Post";
import { PUBLIC_AUTHOR_SELECT } from "../domain/publicUser";

/** Posts per feed page. The frontend pages the feed by this number. */
export const FEED_PAGE_SIZE = 6;

export type LeanPost = PostDoc & { _id: Types.ObjectId };

/** Newest first, with the author attached. */
export const findFeed = (filter: QueryFilter<PostDoc>): Promise<LeanPost[]> =>
  Post.find(filter).sort({ createdAt: -1 }).populate("user", PUBLIC_AUTHOR_SELECT).lean<LeanPost[]>();

export const findFeedPage = (
  filter: QueryFilter<PostDoc>,
  skip: number,
  limit: number
): Promise<LeanPost[]> =>
  Post.find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .populate("user", PUBLIC_AUTHOR_SELECT)
    .lean<LeanPost[]>();

export const findById = (id: string) => Post.findById(id);

export const findByIdLean = (id: string): Promise<LeanPost | null> =>
  Post.findById(id).lean<LeanPost | null>();

export const findDetailedById = (id: string) =>
  Post.findById(id)
    .populate("user", PUBLIC_AUTHOR_SELECT)
    // populate each comment's author so the comment shows the author's current
    // profile photo instead of the URL copied when the comment was written
    .populate({
      path: "comments",
      populate: { path: "user", select: "username profilePhoto" },
    })
    .populate("commentCount");

export const findLikedBy = (id: string) =>
  Post.findById(id).select("likes").lean<{ likes?: Types.ObjectId[] } | null>();

export const count = (): Promise<number> => Post.countDocuments();

export const countByFilter = (filter: QueryFilter<PostDoc>): Promise<number> =>
  Post.countDocuments(filter);

export const create = (data: Partial<PostDoc>) => Post.create(data);

export const updateById = (id: string, update: UpdateQuery<PostDoc>) =>
  Post.findByIdAndUpdate(id, update, { new: true });

export const updateAndPopulateAuthor = (id: string, update: UpdateQuery<PostDoc>) =>
  Post.findByIdAndUpdate(id, update, { new: true }).populate("user", PUBLIC_AUTHOR_SELECT);

export const deleteById = (id: string) => Post.findByIdAndDelete(id);

export const deleteByAuthor = (userId: Types.ObjectId) => Post.deleteMany({ user: userId });

export const findImagesByAuthor = (userId: Types.ObjectId) =>
  Post.find({ user: userId }).select("image").lean<{ image?: { publicId?: string | null } }[]>();

/** How many posts each author has written, keyed by author id. */
export const countPerAuthor = async (): Promise<Map<string, number>> => {
  const rows = await Post.aggregate<{ _id: Types.ObjectId; count: number }>([
    { $group: { _id: "$user", count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((row) => [String(row._id), row.count]));
};
