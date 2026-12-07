import { ApiError, errorMessage } from "../domain/errors";
import { frontendUrl } from "../config/env";
import * as postRepository from "../repositories/postRepository";
import * as subscriberRepository from "../repositories/subscriberRepository";
import * as sendRepository from "../repositories/newsletterSendRepository";
import sendEmail from "../utils/sendEmail";
import { buildUnsubscribeLink, postNewsletterEmail } from "../utils/emails";

/**
 * How many addresses one batch sends to. Well under the SMTP limit of 100
 * recipients per message, and small enough that a batch finishes quickly.
 */
export const BATCH_SIZE = 20;

/** Queues a post for the list. Nothing is sent until a batch runs. */
export const queuePost = async (postId: string) => {
  const post = await postRepository.findByIdLean(postId);
  if (!post) throw ApiError.notFound("Post not found");

  const subscribers = await subscriberRepository.confirmedRows();
  if (!subscribers.length) throw ApiError.badRequest("Nobody has confirmed a subscription yet");

  const send = await sendRepository.createSend({
    post: post._id,
    subject: post.title,
    status: "queued",
    total: subscribers.length,
  });

  await sendRepository.createDeliveries(
    subscribers.map((row) => ({
      send: send._id,
      email: row.email,
      unsubscribeToken: row.unsubscribeToken,
    }))
  );

  return { sendId: String(send._id), total: subscribers.length };
};

/**
 * Sends the next few addresses. Safe to call again and again: each delivery is
 * marked before the next batch sees it, so nothing is sent twice.
 */
export const runBatch = async (sendId: string) => {
  const send = await sendRepository.findSend(sendId);
  if (!send) throw ApiError.notFound("Send not found");
  if (send.status === "sent") return { done: true, remaining: 0, sent: send.sent, failed: send.failed };

  const post = await postRepository.findByIdLean(String(send.post));
  if (!post) throw ApiError.notFound("The post is gone");

  await sendRepository.updateSend(sendId, {
    status: "sending",
    startedAt: send.startedAt ?? new Date(),
  });

  const batch = await sendRepository.pendingDeliveries(sendId, BATCH_SIZE);
  for (const row of batch) {
    try {
      const { subject, html } = postNewsletterEmail({
        title: post.title,
        description: post.description,
        imageUrl: post.image?.url,
        postLink: `${frontendUrl()}/posts/details/${String(post._id)}`,
        unsubscribeLink: buildUnsubscribeLink(row.unsubscribeToken),
      });
      await sendEmail(row.email, subject, html);
      await sendRepository.markDelivered(String(row._id));
    } catch (error) {
      await sendRepository.markDeliveryFailed(String(row._id), errorMessage(error));
    }
  }

  const [pending, sent, failed] = await Promise.all([
    sendRepository.countPending(sendId),
    sendRepository.countDelivered(sendId),
    sendRepository.countFailed(sendId),
  ]);
  const done = pending === 0;
  await sendRepository.updateSend(sendId, {
    sent,
    failed,
    status: done ? (sent === 0 ? "failed" : "sent") : "sending",
    finishedAt: done ? new Date() : null,
  });

  return { done, remaining: pending, sent, failed };
};

export const listSends = (limit = 20) => sendRepository.findSends(limit);

/** Sends that still have addresses waiting, oldest first. */
export const openSends = (limit = 5) => sendRepository.findOpen(limit);

/** How many unfinished sends one run picks up at a time. */
const MAX_OPEN_SENDS = 10;

/**
 * How long one scheduled run keeps sending before it hands what is left to the
 * next one. The function limit is five minutes, so this stops a minute early
 * and leaves room to answer the request.
 */
export const DRAIN_BUDGET_MS = 240_000;

type DrainResult = {
  sendId: string;
  done?: boolean;
  remaining?: number;
  sent?: number;
  failed?: number;
  error?: string;
};

/**
 * Drains the queue: every unfinished send, batch after batch, until nothing is
 * pending or the time budget runs out. A run that stops early leaves the rest
 * pending, so the next run carries on from there. One send that throws does not
 * stop the others.
 */
export const drainQueue = async (budgetMs = DRAIN_BUDGET_MS) => {
  const deadline = Date.now() + budgetMs;
  const results: DrainResult[] = [];

  while (Date.now() < deadline) {
    const open = await openSends(MAX_OPEN_SENDS);
    if (!open.length) break;

    let progressed = false;
    for (const send of open) {
      if (Date.now() >= deadline) break;
      const sendId = String(send._id);
      try {
        const result = await runBatch(sendId);
        results.push({ sendId, ...result });
        if (!result.done) progressed = true;
      } catch (error) {
        results.push({ sendId, error: errorMessage(error) });
      }
    }
    if (!progressed) break;
  }

  const left = await openSends(MAX_OPEN_SENDS);
  return { runs: results.length, complete: left.length === 0, results };
};
