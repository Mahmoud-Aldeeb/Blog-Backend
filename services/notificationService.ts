import { errorMessage } from "../domain/errors";
import * as notificationRepository from "../repositories/notificationRepository";
import type { NotificationKey } from "../repositories/notificationRepository";

type Target = { toString(): string };

const asKey = (
  recipient: Target,
  actor: Target,
  type: NotificationKey["type"],
  refs: { post?: Target | null; comment?: Target | null }
): NotificationKey => ({
  recipient: recipient.toString(),
  actor: actor.toString(),
  type,
  post: refs.post ? refs.post.toString() : null,
  comment: refs.comment ? refs.comment.toString() : null,
});

/**
 * Notifications are a side effect. A failure here is logged and never fails
 * the like, comment or follow that caused it, and nobody is told about their
 * own actions.
 */
const safely = async (work: () => Promise<unknown>) => {
  try {
    await work();
  } catch (error) {
    console.error("Notification skipped:", errorMessage(error));
  }
};

export const notify = (
  recipient: Target,
  actor: Target,
  type: NotificationKey["type"],
  refs: { post?: Target | null; comment?: Target | null } = {}
) => {
  if (recipient.toString() === actor.toString()) return Promise.resolve();
  return safely(() => notificationRepository.upsert(asKey(recipient, actor, type, refs)));
};

/** Taking a like or a follow back also takes its notification back. */
export const retract = (
  recipient: Target,
  actor: Target,
  type: NotificationKey["type"],
  refs: { post?: Target | null; comment?: Target | null } = {}
) => safely(() => notificationRepository.remove(asKey(recipient, actor, type, refs)));

export const list = async (userId: string, page: number) => {
  const [rows, total, unread] = await Promise.all([
    notificationRepository.findPage(userId, page),
    notificationRepository.count(userId),
    notificationRepository.countUnread(userId),
  ]);

  const notifications = rows
    // A post or comment that was deleted leaves nothing to open.
    .filter((row) => row.actor && (row.type === "follow" || (row.post && (row.type === "like_post" || row.comment))))
    .map((row) => ({
      _id: row._id,
      type: row.type,
      read: row.read,
      createdAt: row.createdAt,
      actor: {
        _id: row.actor!._id,
        username: row.actor!.username,
        profilePhoto: row.actor!.profilePhoto,
      },
      postId: row.post ? row.post._id : null,
      postTitle: row.post ? row.post.title : null,
      commentText: row.comment ? row.comment.text : null,
    }));

  return {
    total,
    unread,
    page,
    hasMore: page * notificationRepository.PER_PAGE < total,
    notifications,
  };
};

export const unreadCount = async (userId: string) => ({
  unread: await notificationRepository.countUnread(userId),
});

export const markRead = async (userId: string, id: string) => {
  await notificationRepository.markRead(userId, id);
  return unreadCount(userId);
};

export const markAllRead = async (userId: string) => {
  await notificationRepository.markAllRead(userId);
  return { unread: 0 };
};
