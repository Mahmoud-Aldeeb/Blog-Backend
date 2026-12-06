import type { Request, Response } from "express";
import asyncHandler from "../utils/asyncHandler";
import { param } from "../utils/params";
import * as authService from "../services/authService";

/** POST /api/auth/register — public */
export const registerUserCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(201).json(await authService.register(req.body));
});

/** POST /api/auth/login — public */
export const loginUserCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await authService.login(req.body));
});

/** POST /api/auth/google — public */
export const googleAuthCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await authService.googleLogin(req.body));
});

/** GET /api/auth/:userId/verify/:token — public */
export const verifyUserAccountCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await authService.verifyAccount(param(req, "userId"), param(req, "token")));
});
