import { errorMessage } from "../domain/errors";
import { frontendUrl } from "../config/env";
import * as userRepository from "../repositories/userRepository";
import sendEmail from "../utils/sendEmail";
import { buildEmailUnsubscribeLink, commentNotificationEmail } from "../utils/emails";
import { randomToken } from "../utils/randomToken";

interface CommentEmail {
  kind: "comment" | "reply";
  recipientId: string;
  actorId: string;
  actor: string;
  postId: string;
  postTitle: string;
  commentText: string;
}

/**
 * Comment mail is a side effect of commenting: it never fails the comment, and
 * it respects the reader's switch. Only a comment on your post and a reply to
 * your comment send anything.
 */
export const sendCommentEmail = async (input: CommentEmail): Promise<void> => {
  try {
    // Nobody is mailed about their own comment, even in their own thread.
    if (input.recipientId === input.actorId) return;
    const reader = await userRepository.findById(input.recipientId);
    if (!reader || !reader.email || reader.notificationEmails === false) return;

    let token = reader.emailUnsubToken;
    if (!token) {
      token = randomToken();
      await userRepository.updateById(String(reader._id), { $set: { emailUnsubToken: token } });
    }

    const { subject, html } = commentNotificationEmail({
      kind: input.kind,
      actor: input.actor,
      postTitle: input.postTitle,
      commentText:
        input.commentText.length > 400 ? `${input.commentText.slice(0, 400)}...` : input.commentText,
      postLink: `${frontendUrl()}/posts/details/${input.postId}`,
      unsubscribeLink: buildEmailUnsubscribeLink(token),
    });
    await sendEmail(reader.email, subject, html);
  } catch (error) {
    console.error("Comment email skipped:", errorMessage(error));
  }
};

/**
 * Which link this is, without changing anything. A mail scanner or a link
 * preview opens the link the moment the email arrives, so a bare GET has to
 * stay a read.
 */
export const unsubscribeStatus = async (token: string) => {
  const reader = await userRepository.findByEmailUnsubToken(token);
  if (!reader) return { status: "unknown" as const };
  return { status: "confirm" as const };
};

/** The confirm button: these emails stop, the app notifications stay. */
export const unsubscribeEmails = async (token: string) => {
  const reader = await userRepository.findByEmailUnsubToken(token);
  if (!reader) return { status: "unknown" as const };
  await userRepository.updateById(String(reader._id), { $set: { notificationEmails: false } });
  return { status: "off" as const };
};
