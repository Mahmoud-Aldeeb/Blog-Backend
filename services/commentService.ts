import * as notificationService from "./notificationService";
import * as notificationRepository from "../repositories/notificationRepository";
import * as notificationEmailService from "./notificationEmailService";
import * as postRepository from "../repositories/postRepository";
import { ApiError } from "../domain/errors";
import type { AuthenticatedUser } from "../domain/dto";
import * as commentRepository from "../repositories/commentRepository";
import * as userRepository from "../repositories/userRepository";
import { validate } from "../validation/validate";
import { createCommentSchema, updateCommentSchema } from "../validation/schemas";

/** @name in the text, resolved against real usernames, each person once. */
const mentionedUsernames = (text: string): string[] => {
  const found = text.match(/@([A-Za-z0-9_.-]{2,30})/g) ?? [];
  return [...new Set(found.map((token) => token.slice(1).toLowerCase()))];
};

const notifyMentions = async (
  actorId: string,
  comment: { _id: unknown; postId: unknown; text: string },
  alreadyTold: string[]
) => {
  const names = mentionedUsernames(comment.text);
  if (!names.length) return;
  const people = await userRepository.findByUsernames(names);
  for (const person of people) {
    // notify() drops the author's own name; someone already told about this
    // comment (the post's writer, or the person answered) is not told twice.
    if (alreadyTold.includes(String(person._id))) continue;
    await notificationService.notify(person._id, actorId, "mention", {
      post: comment.postId as never,
      comment: comment._id as never,
    });
  }
};

type CreateCommentInput = {
  postId: string;
  text: string;
  parentId?: string | null;
};

export const createComment = async (user: AuthenticatedUser, body: unknown) => {
  const input = validate<CreateCommentInput>(createCommentSchema.validate(body), "text");

  const profile = await userRepository.findById(user._id);
  if (!profile) throw ApiError.notFound("User not found");

  // A reply must answer a comment on the same post. Replies stay one level
  // deep: answering a reply attaches to that reply's top-level comment.
  let parentId = null;
  let replyToUsername: string | undefined;
  let repliedToUser: import("mongoose").Types.ObjectId | null = null;
  if (input.parentId) {
    const parent = await commentRepository.findById(input.parentId);
    if (!parent) throw ApiError.notFound("Comment to reply to not found");
    if (parent.postId.toString() !== input.postId) {
      throw ApiError.badRequest("That comment belongs to a different post");
    }
    parentId = parent.parentId || parent._id;
    replyToUsername = parent.username;
    repliedToUser = parent.user;
  }

  const created = await commentRepository.create({
    postId: input.postId as unknown as import("mongoose").Types.ObjectId,
    text: input.text,
    user: user._id as unknown as import("mongoose").Types.ObjectId,
    username: profile.username,
    profilePhoto: profile.profilePhoto?.url as unknown as string,
    parentId,
    replyToUsername,
  });

  // A reply tells the person it answers; a top-level comment tells the author.
  if (repliedToUser) {
    await notificationService.notify(repliedToUser, user._id, "reply", {
      post: input.postId,
      comment: created._id,
    });
    await notifyMentions(user._id, created, [repliedToUser.toString()]);
    const post = await postRepository.findByIdLean(input.postId);
    void notificationEmailService.sendCommentEmail({
      kind: "reply",
      recipientId: repliedToUser.toString(),
      actorId: user._id,
      actor: profile.username,
      postId: input.postId,
      postTitle: post?.title ?? "your post",
      commentText: created.text,
    });
  } else {
    const post = await postRepository.findByIdLean(input.postId);
    if (post) {
      await notificationService.notify(post.user, user._id, "comment", {
        post: post._id,
        comment: created._id,
      });
      await notifyMentions(user._id, created, [post.user.toString()]);
      void notificationEmailService.sendCommentEmail({
        kind: "comment",
        recipientId: post.user.toString(),
        actorId: user._id,
        actor: profile.username,
        postId: input.postId,
        postTitle: post.title,
        commentText: created.text,
      });
    }
  }
  return created;
};

export const listAllComments = () => commentRepository.findAllWithAuthor();

export const deleteComment = async (user: AuthenticatedUser, id: string) => {
  const comment = await commentRepository.findById(id);
  if (!comment) throw ApiError.notFound("Comment not found");
  if (!(user.isAdmin || user._id === comment.user.toString())) {
    throw ApiError.unauthorized("Unauthorized");
  }

  const replyIds = await commentRepository.findReplyIds(id);
  await commentRepository.deleteById(id);
  // Replies go with the comment they answer, and so do their notifications.
  await commentRepository.deleteRepliesOf(id);
  await notificationRepository.deleteByComments([id, ...replyIds]);
  return { message: "Comment deleted successfully", postId: comment._id };
};

export const updateComment = async (user: AuthenticatedUser, id: string, body: unknown) => {
  const input = validate<{ text: string }>(updateCommentSchema.validate(body), "text");

  const comment = await commentRepository.findById(id);
  if (!comment) throw ApiError.notFound("Comment not found");
  if (user._id !== comment.user.toString()) {
    throw ApiError.unauthorized("access denied, you are not allowed");
  }

  return commentRepository.updateText(id, input.text);
};

export const toggleLike = async (userId: string, commentId: string) => {
  const comment = await commentRepository.findById(commentId);
  if (!comment) throw ApiError.notFound("Comment not found");

  const alreadyLiked = comment.likes.some((id) => id.toString() === userId);
  const updated = alreadyLiked
    ? await commentRepository.pullLike(commentId, userId)
    : await commentRepository.pushLike(commentId, userId);
  const refs = { post: comment.postId, comment: comment._id };
  if (alreadyLiked) await notificationService.retract(comment.user, userId, "like_comment", refs);
  else await notificationService.notify(comment.user, userId, "like_comment", refs);
  return updated;
};

export const listLikers = async (commentId: string, page: number) => {
  const comment = await commentRepository.findLikedBy(commentId);
  if (!comment) throw ApiError.notFound("Comment not found");

  const ids = comment.likes ?? [];
  const people = await userRepository.findPeopleByIds(
    ids,
    (page - 1) * userRepository.PEOPLE_PER_PAGE,
    userRepository.PEOPLE_PER_PAGE
  );
  return { total: ids.length, page, people };
};
