import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const CategorySchema = new Schema(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

export type CategoryDoc = InferSchemaType<typeof CategorySchema>;

const Category: Model<CategoryDoc> = mongoose.model("Category", CategorySchema);

export { Category };
