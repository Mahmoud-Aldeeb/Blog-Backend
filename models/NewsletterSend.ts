import mongoose, { Schema, type Model, type Types } from "mongoose";

export const SEND_STATUSES = ["queued", "sending", "sent", "failed"] as const;
export type SendStatus = (typeof SEND_STATUSES)[number];

export const DELIVERY_STATUSES = ["pending", "sent", "failed"] as const;
export type DeliveryStatus = (typeof DELIVERY_STATUSES)[number];

/** One post going out to the list. */
export interface NewsletterSendDoc {
  post: Types.ObjectId;
  subject: string;
  status: SendStatus;
  total: number;
  sent: number;
  failed: number;
  startedAt?: Date | null;
  finishedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const NewsletterSendSchema = new Schema<NewsletterSendDoc>(
  {
    post: { type: Schema.Types.ObjectId, ref: "Post", required: true },
    subject: { type: String, required: true },
    status: { type: String, enum: SEND_STATUSES, default: "queued" },
    total: { type: Number, default: 0 },
    sent: { type: Number, default: 0 },
    failed: { type: Number, default: 0 },
    startedAt: { type: Date, default: null },
    finishedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

NewsletterSendSchema.index({ createdAt: -1 });

export const NewsletterSend: Model<NewsletterSendDoc> = mongoose.model(
  "NewsletterSend",
  NewsletterSendSchema
);

/** One address within one send, so a batch knows exactly what is left. */
export interface NewsletterDeliveryDoc {
  send: Types.ObjectId;
  email: string;
  unsubscribeToken: string;
  status: DeliveryStatus;
  error?: string | null;
  sentAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const NewsletterDeliverySchema = new Schema<NewsletterDeliveryDoc>(
  {
    send: { type: Schema.Types.ObjectId, ref: "NewsletterSend", required: true },
    email: { type: String, required: true },
    unsubscribeToken: { type: String, required: true },
    status: { type: String, enum: DELIVERY_STATUSES, default: "pending" },
    error: { type: String, default: null },
    sentAt: { type: Date, default: null },
  },
  { timestamps: true }
);

NewsletterDeliverySchema.index({ send: 1, status: 1 });
NewsletterDeliverySchema.index({ send: 1, email: 1 }, { unique: true });

export const NewsletterDelivery: Model<NewsletterDeliveryDoc> = mongoose.model(
  "NewsletterDelivery",
  NewsletterDeliverySchema
);
