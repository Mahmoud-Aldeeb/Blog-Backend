import { ApiError } from "../domain/errors";
import type { AuthenticatedUser } from "../domain/dto";
import * as categoryRepository from "../repositories/categoryRepository";
import { validate } from "../validation/validate";
import { createCategorySchema } from "../validation/schemas";

export const listCategories = () => categoryRepository.findAll();

export const countCategories = (): Promise<number> => categoryRepository.count();

export const createCategory = async (user: AuthenticatedUser, body: unknown) => {
  const input = validate<{ title: string }>(createCategorySchema.validate(body), "text");
  return categoryRepository.create({
    title: input.title,
    user: user._id as unknown as import("mongoose").Types.ObjectId,
  });
};

export const deleteCategory = async (id: string) => {
  const category = await categoryRepository.findById(id);
  if (!category) throw ApiError.notFound("Category not found");

  await categoryRepository.deleteById(id);
  return { message: "Category deleted successfully", categoryId: category._id };
};
