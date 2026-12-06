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
