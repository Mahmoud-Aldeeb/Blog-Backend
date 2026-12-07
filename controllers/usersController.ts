import type { Request, Response } from "express";
import asyncHandler from "../utils/asyncHandler";
import { param, query } from "../utils/params";
import * as userService from "../services/userService";
import { parsePage } from "../domain/dto";
import { PEOPLE_PER_PAGE } from "../repositories/userRepository";

/** GET /api/users/profile — admin */
export const getAllUsersProfileCtrl = asyncHandler(async (_req: Request, res: Response) => {
  res.status(200).json(await userService.listProfiles());
});

/** GET /api/users/profile/:id — public */
export const getUsersProfileCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await userService.getProfile(param(req, "id")));
});

/** PUT /api/users/profile/:id — the user himself */
export const updateUsersProfileCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await userService.updateProfile(param(req, "id"), req.body));
});

/** GET /api/users/count and /api/users/countAll */
export const getUsersCountCtrl = asyncHandler(async (_req: Request, res: Response) => {
  res.status(200).json(await userService.countUsers());
});

export const getUsersCountCtrlAll = getUsersCountCtrl;

/** POST /api/users/profile/profile-photo-upload — private */
export const profilePhotoUploadCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await userService.uploadProfilePhoto(req.user, req.file));
});

/** DELETE /api/users/profile/:id — the user himself or an admin */
export const deleteUserProfileCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await userService.deleteAccount(param(req, "id")));
});

/** GET /api/users/search?q= — public, usernames for the @mention list */
export const searchUsernamesCtrl = asyncHandler(async (req: Request, res: Response) => {
  const q = (query(req, "q") ?? "").trim();
  if (q.length < 1) {
    res.status(200).json({ users: [] });
    return;
  }
  res.status(200).json({ users: await userService.searchUsernames(q) });
});

/** POST /api/users/follow/:id — private */
export const followUserCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await userService.follow(req.user._id, param(req, "id")));
});

/** DELETE /api/users/follow/:id — private */
export const unfollowUserCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await userService.unfollow(req.user._id, param(req, "id")));
});

/** GET /api/users/follow/:id — private */
export const followStateCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await userService.followState(req.user._id, param(req, "id")));
});

/** GET /api/users/profile/:id/followers — public */
export const getFollowersCtrl = asyncHandler(async (req: Request, res: Response) => {
  const { page } = parsePage(query(req, "page"), PEOPLE_PER_PAGE);
  res.status(200).json(await userService.listFollowers(param(req, "id"), page));
});

/** GET /api/users/profile/:id/following — public */
export const getFollowingCtrl = asyncHandler(async (req: Request, res: Response) => {
  const { page } = parsePage(query(req, "page"), PEOPLE_PER_PAGE);
  res.status(200).json(await userService.listFollowing(param(req, "id"), page));
});
