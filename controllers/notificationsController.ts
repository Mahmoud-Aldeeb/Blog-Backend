import type { Request, Response } from "express";
import asyncHandler from "../utils/asyncHandler";
import { param, query } from "../utils/params";
import * as notificationService from "../services/notificationService";
import * as notificationEmailService from "../services/notificationEmailService";
import { parsePage } from "../domain/dto";
import { PER_PAGE } from "../repositories/notificationRepository";

/** GET /api/notifications?page=1 — private, the signed-in user's own */
export const listNotificationsCtrl = asyncHandler(async (req: Request, res: Response) => {
  const { page } = parsePage(query(req, "page"), PER_PAGE);
  res.status(200).json(await notificationService.list(req.user._id, page));
});

/**
 * GET /api/notifications/email-unsubscribe/:token — public, from the email.
 * A read only: it says whether the link is good, never who it belongs to, and
 * changes nothing, so scanners and link previews are harmless.
 */
export const emailUnsubscribeStatusCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await notificationEmailService.unsubscribeStatus(param(req, "token")));
});

/** POST /api/notifications/email-unsubscribe/:token — public, the confirm button */
export const emailUnsubscribeCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await notificationEmailService.unsubscribeEmails(param(req, "token")));
});

/** GET /api/notifications/unread-count — private */
export const unreadCountCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await notificationService.unreadCount(req.user._id));
});

/** PUT /api/notifications/read-all — private */
export const markAllReadCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await notificationService.markAllRead(req.user._id));
});

/** PUT /api/notifications/:id/read — private */
export const markReadCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await notificationService.markRead(req.user._id, param(req, "id")));
});
