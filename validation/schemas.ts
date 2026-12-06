import Joi from "joi";
import passwordComplexity from "joi-password-complexity";

/**
 * Every request body schema in one place. They used to live beside the models,
 * which mixed storage with the shape of incoming requests.
 */
const id = Joi.string().hex().length(24);

export const registerUserSchema = Joi.object({
  username: Joi.string().trim().min(2).max(100).required(),
  email: Joi.string().trim().min(5).max(100).required().email(),
  password: passwordComplexity().required(),
});

export const loginUserSchema = Joi.object({
  email: Joi.string().trim().min(5).max(100).required().email(),
  password: Joi.string().min(8).required(),
});

export const updateUserSchema = Joi.object({
  username: Joi.string().trim().min(2).max(100).required(),
  password: passwordComplexity(),
  bio: Joi.string(),
});

export const emailSchema = Joi.object({
  email: Joi.string().trim().min(5).max(100).required().email(),
});

export const newPasswordSchema = Joi.object({
  password: passwordComplexity().required(),
});

export const createPostSchema = Joi.object({
  title: Joi.string().trim().min(2).max(100).required(),
  description: Joi.string().trim().min(10).required(),
  category: Joi.string().required(),
  excerpt: Joi.string().trim().max(240).allow(""),
});

export const updatePostSchema = Joi.object({
  title: Joi.string().trim().min(2).max(100),
  description: Joi.string().trim().min(10),
  category: Joi.string(),
  excerpt: Joi.string().trim().max(240).allow(""),
});

export const createCommentSchema = Joi.object({
  postId: Joi.string().required(),
  text: Joi.string().required(),
  parentId: id.allow(null, ""),
});

export const updateCommentSchema = Joi.object({
  text: Joi.string().required(),
});

export const createCategorySchema = Joi.object({
  title: Joi.string().required().label("Title"),
});
