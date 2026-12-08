import type { Request, Response } from "express";
import asyncHandler from "../utils/asyncHandler";
import { param, query } from "../utils/params";
import * as newsletterService from "../services/newsletterService";
import * as newsletterSendService from "../services/newsletterSendService";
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

/**
 * GET /api/newsletter/unsubscribe/:token — public, from the email.
 * A read only: it says whether the link is good and changes nothing, so mail
 * scanners and link previews are harmless.
 */
export const unsubscribeStatusCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await newsletterService.unsubscribeStatus(param(req, "token")));
});

/** POST /api/newsletter/unsubscribe/:token — public, the confirm button */
export const unsubscribeCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await newsletterService.unsubscribe(param(req, "token")));
});

/** POST /api/newsletter/send/:postId — admin, queues a post for the list */
export const queueSendCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(202).json(await newsletterSendService.queuePost(param(req, "postId")));
});

/** POST /api/newsletter/send/:sendId/batch — admin, sends the next few */
export const runBatchCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await newsletterSendService.runBatch(param(req, "sendId")));
});

/**
 * GET /api/newsletter/cron/batch — the scheduled job. Drains the whole queue,
 * batch after batch, so one run is enough however often the schedule fires.
 */
export const cronBatchCtrl = asyncHandler(async (_req: Request, res: Response) => {
  res.status(200).json(await newsletterSendService.drainQueue());
});

/** GET /api/newsletter/sends — admin, what went out */
export const listSendsCtrl = asyncHandler(async (_req: Request, res: Response) => {
  res.status(200).json({ sends: await newsletterSendService.listSends() });
});

/** PATCH /api/newsletter/subscribers/:id — admin */
export const setSubscriberStatusCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await newsletterService.setSubscriberStatus(param(req, "id"), req.body?.status));
});

/** DELETE /api/newsletter/subscribers/:id — admin */
export const removeSubscriberCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await newsletterService.removeSubscriber(param(req, "id")));
});

/** GET /api/newsletter/subscribers?page=1 — admin */
export const listSubscribersCtrl = asyncHandler(async (req: Request, res: Response) => {
  const { page } = parsePage(query(req, "page"), PER_PAGE);
  res.status(200).json(await newsletterService.list(page));
});
