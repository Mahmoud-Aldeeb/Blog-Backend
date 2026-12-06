import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

// Verification Token Schema
const VerificationTokenSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    token: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

export type VerificationTokenDoc = InferSchemaType<
  typeof VerificationTokenSchema
>;

// Verification Token Model
const VerificationToken: Model<VerificationTokenDoc> = mongoose.model(
  "VerificationToken",
  VerificationTokenSchema
);

export default VerificationToken;
