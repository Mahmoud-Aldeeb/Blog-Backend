import type { Request, Response } from "express";
import asyncHandler from "../utils/asyncHandler";
import { param } from "../utils/params";
import * as passwordService from "../services/passwordService";

/** POST /api/password/reset-password-link — public */
export const sendResetPasswordLinkCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await passwordService.sendResetLink(req.body));
});

/** GET /api/password/reset-password/:userId/:token — public */
export const getResetPasswordLinkCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await passwordService.checkResetLink(param(req, "userId"), param(req, "token")));
});

/** POST /api/password/reset-password/:userId/:token — public */
export const resetPasswordCtrl = asyncHandler(async (req: Request, res: Response) => {
  res
    .status(200)
    .json(await passwordService.resetPassword(param(req, "userId"), param(req, "token"), req.body));
});
