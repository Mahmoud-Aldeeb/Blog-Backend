import type { Request, Response } from "express";
import asyncHandler from "../utils/asyncHandler";
import { param, query } from "../utils/params";
import * as commentService from "../services/commentService";
import { parsePage } from "../domain/dto";
import { PEOPLE_PER_PAGE } from "../repositories/userRepository";

/** POST /api/comments — private */
export const createCommentCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(201).json(await commentService.createComment(req.user, req.body));
});

/** GET /api/comments — admin */
export const getAllCommentsCtrl = asyncHandler(async (_req: Request, res: Response) => {
  res.status(200).json(await commentService.listAllComments());
});

/** DELETE /api/comments/:id — owner or admin */
export const deleteCommentsCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await commentService.deleteComment(req.user, param(req, "id")));
});

/** PUT /api/comments/:id — owner */
export const updateCommentCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await commentService.updateComment(req.user, param(req, "id"), req.body));
});

/** PUT /api/comments/like/:id — private */
export const toggleLikeCommentCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await commentService.toggleLike(req.user._id, param(req, "id")));
});

/** GET /api/comments/:id/likes — public */
export const getCommentLikersCtrl = asyncHandler(async (req: Request, res: Response) => {
  const { page } = parsePage(query(req, "page"), PEOPLE_PER_PAGE);
  res.status(200).json(await commentService.listLikers(param(req, "id"), page));
});
