import type { Types } from "mongoose";
import { Bookmark, type BookmarkDoc } from "../models/Bookmark";
import { PUBLIC_AUTHOR_SELECT } from "../domain/publicUser";

export const findOne = (user: string, post: string) => Bookmark.findOne({ user, post });

export const create = (user: string, post: string) => Bookmark.create({ user, post });

export const remove = (user: string, post: string) => Bookmark.deleteOne({ user, post });

export const countForPost = (post: string) => Bookmark.countDocuments({ post });

export const idsForUser = async (user: string): Promise<string[]> =>
  (await Bookmark.find({ user }).select("post").lean()).map((row) => String(row.post));

export type BookmarkRow = BookmarkDoc & {
  _id: Types.ObjectId;
  post: { _id: Types.ObjectId; [key: string]: unknown } | null;
};

export const findPage = (user: string, skip: number, limit: number): Promise<BookmarkRow[]> =>
  Bookmark.find({ user })
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .populate({ path: "post", populate: { path: "user", select: PUBLIC_AUTHOR_SELECT } })
    .lean<BookmarkRow[]>();

export const countForUser = (user: string) => Bookmark.countDocuments({ user });

export const deleteByPost = (post: Types.ObjectId) => Bookmark.deleteMany({ post });

export const deleteByUser = (user: Types.ObjectId) => Bookmark.deleteMany({ user });
