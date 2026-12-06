import type { Types } from "mongoose";
import {
  NewsletterDelivery,
  NewsletterSend,
  type NewsletterDeliveryDoc,
  type NewsletterSendDoc,
} from "../models/NewsletterSend";

export type SendRow = NewsletterSendDoc & { _id: Types.ObjectId };
export type DeliveryRow = NewsletterDeliveryDoc & { _id: Types.ObjectId };

export const createSend = (data: Partial<NewsletterSendDoc>) => NewsletterSend.create(data);

export const findSend = (id: string) => NewsletterSend.findById(id);

export const findSends = (limit: number): Promise<SendRow[]> =>
  NewsletterSend.find()
    .sort({ createdAt: -1 })
    .limit(limit)
    .populate("post", "title")
    .lean<SendRow[]>();

/** Sends that are queued or half done, oldest first, for the scheduled job. */
export const findOpen = (limit: number): Promise<SendRow[]> =>
  NewsletterSend.find({ status: { $in: ["queued", "sending"] } })
    .sort({ createdAt: 1 })
    .limit(limit)
    .lean<SendRow[]>();

export const updateSend = (id: string, update: Partial<NewsletterSendDoc>) =>
  NewsletterSend.findByIdAndUpdate(id, { $set: update }, { new: true });

export const createDeliveries = (rows: Partial<NewsletterDeliveryDoc>[]) =>
  rows.length ? NewsletterDelivery.insertMany(rows, { ordered: false }) : Promise.resolve([]);

export const pendingDeliveries = (sendId: string, limit: number): Promise<DeliveryRow[]> =>
  NewsletterDelivery.find({ send: sendId, status: "pending" }).limit(limit).lean<DeliveryRow[]>();

export const countPending = (sendId: string) =>
  NewsletterDelivery.countDocuments({ send: sendId, status: "pending" });

export const markDelivered = (id: string) =>
  NewsletterDelivery.updateOne(
    { _id: id },
    { $set: { status: "sent", sentAt: new Date(), error: null } }
  );

export const markDeliveryFailed = (id: string, error: string) =>
  NewsletterDelivery.updateOne({ _id: id }, { $set: { status: "failed", error } });

export const countDelivered = (sendId: string) =>
  NewsletterDelivery.countDocuments({ send: sendId, status: "sent" });

export const countFailed = (sendId: string) =>
  NewsletterDelivery.countDocuments({ send: sendId, status: "failed" });
