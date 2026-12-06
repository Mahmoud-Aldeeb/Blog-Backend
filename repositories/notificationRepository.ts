import type { Types } from "mongoose";
import { Notification, type NotificationDoc, type NotificationType } from "../models/Notification";

export const PER_PAGE = 20;

export type NotificationKey = {
  recipient: string;
  actor: string;
  type: NotificationType;
  post?: string | null;
  comment?: string | null;
};

const keyFilter = (key: NotificationKey) => ({
  recipient: key.recipient,
  actor: key.actor,
  type: key.type,
  post: key.post ?? null,
  comment: key.comment ?? null,
});

/** One notification per actor and target: liking again does not add another. */
export const upsert = (key: NotificationKey) =>
  Notification.updateOne(keyFilter(key), { $setOnInsert: { read: false } }, { upsert: true });

export const remove = (key: NotificationKey) => Notification.deleteOne(keyFilter(key));

export const deleteByPost = (postId: Types.ObjectId) => Notification.deleteMany({ post: postId });

export const deleteByComments = (commentIds: string[]) => Notification.deleteMany({ comment: { $in: commentIds } });

export const deleteInvolvingUser = (userId: Types.ObjectId) =>
  Notification.deleteMany({ $or: [{ recipient: userId }, { actor: userId }] });

export type NotificationRow = NotificationDoc & {
  _id: Types.ObjectId;
  actor: { _id: Types.ObjectId; username: string; profilePhoto?: { url?: string } } | null;
  post: { _id: Types.ObjectId; title: string } | null;
  comment: { _id: Types.ObjectId; text: string } | null;
};

export const findPage = (recipient: string, page: number): Promise<NotificationRow[]> =>
  Notification.find({ recipient })
    .sort({ createdAt: -1 })
    .skip((page - 1) * PER_PAGE)
    .limit(PER_PAGE)
    .populate("actor", "username profilePhoto")
    .populate("post", "title")
    .populate("comment", "text")
    .lean<NotificationRow[]>();

export const count = (recipient: string) => Notification.countDocuments({ recipient });

export const countUnread = (recipient: string) => Notification.countDocuments({ recipient, read: false });

export const markRead = (recipient: string, id: string) =>
  Notification.updateOne({ _id: id, recipient }, { $set: { read: true } });

export const markAllRead = (recipient: string) =>
  Notification.updateMany({ recipient, read: false }, { $set: { read: true } });
