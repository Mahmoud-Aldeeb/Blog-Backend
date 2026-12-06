import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";
import Joi from "joi";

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

// validate Create Category
function validationCreateCategory(obj: unknown) {
  const schema = Joi.object({
    title: Joi.string().required().label("Title"),
  });
  return schema.validate(obj);
}

export { Category, validationCreateCategory };
