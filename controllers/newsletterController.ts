import type { Request, Response } from "express";
import asyncHandler from "../utils/asyncHandler";
import { param, query } from "../utils/params";
import * as newsletterService from "../services/newsletterService";
import { parsePage } from "../domain/dto";
import { PER_PAGE } from "../repositories/subscriberRepository";

/** POST /api/newsletter/subscribe — public */
export const subscribeCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(202).json(await newsletterService.subscribe(req.body));
});

/** GET /api/newsletter/confirm/:token — public, from the email */
export const confirmCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await newsletterService.confirm(param(req, "token")));
});

/** GET /api/newsletter/unsubscribe/:token — public, from any email */
export const unsubscribeCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await newsletterService.unsubscribe(param(req, "token")));
});

/** GET /api/newsletter/subscribers?page=1 — admin */
export const listSubscribersCtrl = asyncHandler(async (req: Request, res: Response) => {
  const { page } = parsePage(query(req, "page"), PER_PAGE);
  res.status(200).json(await newsletterService.list(page));
});
