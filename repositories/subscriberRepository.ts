import type { Types } from "mongoose";
import { Subscriber, type SubscriberDoc, type SubscriberStatus } from "../models/Subscriber";

export const PER_PAGE = 50;

export const findByEmail = (email: string) => Subscriber.findOne({ email });

export const findByConfirmToken = (token: string) => Subscriber.findOne({ confirmToken: token });

export const findByUnsubscribeToken = (token: string) => Subscriber.findOne({ unsubscribeToken: token });

export const create = (data: Partial<SubscriberDoc>) => Subscriber.create(data);

export const update = (id: Types.ObjectId | string, update: Partial<SubscriberDoc>) =>
  Subscriber.findByIdAndUpdate(id, { $set: update }, { new: true });

export const countByStatus = async (): Promise<Record<SubscriberStatus, number>> => {
  const rows = await Subscriber.aggregate<{ _id: SubscriberStatus; total: number }>([
    { $group: { _id: "$status", total: { $sum: 1 } } },
  ]);
  const counts: Record<SubscriberStatus, number> = { pending: 0, confirmed: 0, unsubscribed: 0 };
  for (const row of rows) counts[row._id] = row.total;
  return counts;
};

export type SubscriberRow = Pick<
  SubscriberDoc,
  "email" | "status" | "createdAt" | "confirmedAt" | "unsubscribedAt"
> & { _id: Types.ObjectId };

export const findPage = (skip: number, limit: number): Promise<SubscriberRow[]> =>
  Subscriber.find()
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .select("email status createdAt confirmedAt unsubscribedAt")
    .lean<SubscriberRow[]>();

/** Takes one address off the list and hands back the row it removed. */
export const removeById = (id: Types.ObjectId | string): Promise<SubscriberRow | null> =>
  Subscriber.findByIdAndDelete(id)
    .select("email status createdAt confirmedAt unsubscribedAt")
    .lean<SubscriberRow | null>();

/** Confirmed addresses with the token their mail needs. */
export const confirmedRows = async () =>
  await Subscriber.find({ status: "confirmed" })
    .select("email unsubscribeToken")
    .lean<{ email: string; unsubscribeToken: string }[]>();

/** Every address a send should go to. */
export const confirmedEmails = async (): Promise<string[]> =>
  (await Subscriber.find({ status: "confirmed" }).select("email").lean()).map((row) => row.email);
