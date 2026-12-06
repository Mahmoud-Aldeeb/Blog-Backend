import mongoose, { Schema, type Model } from "mongoose";

export const SUBSCRIBER_STATUSES = ["pending", "confirmed", "unsubscribed"] as const;
export type SubscriberStatus = (typeof SUBSCRIBER_STATUSES)[number];

export interface SubscriberDoc {
  email: string;
  status: SubscriberStatus;
  // Single use, and only while the address is waiting to confirm.
  confirmToken?: string | null;
  confirmSentAt?: Date | null;
  // Never changes, so an old email's unsubscribe link keeps working.
  unsubscribeToken: string;
  confirmedAt?: Date | null;
  unsubscribedAt?: Date | null;
  source?: string;
  createdAt: Date;
  updatedAt: Date;
}

const SubscriberSchema = new Schema<SubscriberDoc>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    status: { type: String, enum: SUBSCRIBER_STATUSES, default: "pending" },
    confirmToken: { type: String, default: null },
    confirmSentAt: { type: Date, default: null },
    unsubscribeToken: { type: String, required: true },
    confirmedAt: { type: Date, default: null },
    unsubscribedAt: { type: Date, default: null },
    source: { type: String },
  },
  { timestamps: true }
);

SubscriberSchema.index({ status: 1, createdAt: -1 });
SubscriberSchema.index({ confirmToken: 1 });

const Subscriber: Model<SubscriberDoc> = mongoose.model("Subscriber", SubscriberSchema);

export { Subscriber };
