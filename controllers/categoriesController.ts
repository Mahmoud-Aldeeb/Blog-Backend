import type { Request, Response } from "express";
import asyncHandler from "../utils/asyncHandler";
import { param } from "../utils/params";
import * as categoryService from "../services/categoryService";

/** POST /api/categories — admin */
export const createCategoryCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(201).json(await categoryService.createCategory(req.user, req.body));
});

/** GET /api/categories — public */
export const getAllCategoryCtrl = asyncHandler(async (_req: Request, res: Response) => {
  res.status(200).json(await categoryService.listCategories());
});

/** GET /api/categories/count — public */
export const getCategoryCountCtrl = asyncHandler(async (_req: Request, res: Response) => {
  res.status(200).json(await categoryService.countCategories());
});

/** DELETE /api/categories/:id — admin */
export const deleteCategoryCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await categoryService.deleteCategory(param(req, "id")));
});
