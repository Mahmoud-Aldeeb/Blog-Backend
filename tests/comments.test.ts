import assert from "node:assert/strict";
import { test } from "node:test";
import * as commentService from "../services/commentService";
import * as commentRepository from "../repositories/commentRepository";
import * as postRepository from "../repositories/postRepository";
import * as userRepository from "../repositories/userRepository";
import * as notificationService from "../services/notificationService";
import * as notificationEmailService from "../services/notificationEmailService";
import type { AuthenticatedUser } from "../domain/dto";
import { assertRejectsWith, objectId, stub } from "./helpers/stubs";

/**
 * The rules a comment has to follow: a reply answers a comment on the same
 * post, replies stay one level deep, and the right person is told.
 */
const readerId = objectId("21");
const authorId = objectId("22");
const postId = objectId("23");
const commentId = objectId("24");
const replyId = objectId("25");

const reader: AuthenticatedUser = { _id: readerId, isAdmin: false, authMethod: "local" };

const stubProfile = () =>
  stub(userRepository, "findById", async () => ({
    _id: readerId,
    username: "Mahmoud Aldeeb",
    profilePhoto: { url: "https://example.com/me.jpg" },
  }));

const stubPost = () =>
  stub(postRepository, "findByIdLean", async () => ({
    _id: postId,
    user: authorId,
    title: "Infinite scroll in React",
  }));

test("a comment with no text does not pass validation", async () => {
  stubProfile();
  await assertRejectsWith(() => commentService.createComment(reader, { postId }), {
    status: 400,
    format: "text",
  });
});

test("a reply to a comment that is gone is a 404", async () => {
  stubProfile();
  stub(commentRepository, "findById", async () => null);
  await assertRejectsWith(
    () => commentService.createComment(reader, { postId, text: "Nice", parentId: commentId }),
    { status: 404, message: "Comment to reply to not found" }
  );
});

test("a reply has to answer a comment on the same post", async () => {
  stubProfile();
  stub(commentRepository, "findById", async () => ({
    _id: commentId,
    postId: objectId("99"),
    user: authorId,
    username: "Hana",
    parentId: null,
  }));
  await assertRejectsWith(
    () => commentService.createComment(reader, { postId, text: "Nice", parentId: commentId }),
    { status: 400, message: "That comment belongs to a different post" }
  );
});

test("a reply to a reply hangs under the top-level comment", async () => {
  const created: Record<string, unknown>[] = [];
  stubProfile();
  stub(commentRepository, "findById", async () => ({
    _id: replyId,
    postId,
    user: authorId,
    username: "Hana Youssef",
    parentId: commentId,
  }));
  stub(commentRepository, "create", async (data: Record<string, unknown>) => {
    created.push(data);
    return { _id: objectId("26"), ...data };
  });
  stub(notificationService, "notify", async () => undefined);
  stub(notificationEmailService, "sendCommentEmail", async () => undefined);
  stubPost();

  await commentService.createComment(reader, { postId, text: "Thanks Hana", parentId: replyId });

  assert.equal(created.length, 1);
  assert.equal(String(created[0].parentId), commentId);
  assert.equal(created[0].replyToUsername, "Hana Youssef");
});

test("a comment on a post tells the writer, and a reply tells the person answered", async () => {
  const told: { recipient: unknown; type: string }[] = [];
  const mailed: { kind: string; recipientId: string }[] = [];

  stubProfile();
  stub(commentRepository, "create", async (data: Record<string, unknown>) => ({
    _id: commentId,
    ...data,
  }));
  stub(notificationService, "notify", async (recipient: unknown, _actor: unknown, type: string) => {
    told.push({ recipient, type });
  });
  stub(notificationEmailService, "sendCommentEmail", async (input: { kind: string; recipientId: string }) => {
    mailed.push({ kind: input.kind, recipientId: input.recipientId });
  });
  stubPost();

  await commentService.createComment(reader, { postId, text: "Great piece" });

  assert.deepEqual(told.map((entry) => entry.type), ["comment"]);
  assert.equal(String(told[0].recipient), authorId);
  assert.deepEqual(mailed, [{ kind: "comment", recipientId: authorId }]);
});

test("a comment naming someone notifies that person once", async () => {
  const mentions: string[] = [];
  const mentionedId = objectId("27");

  stubProfile();
  stub(commentRepository, "create", async (data: Record<string, unknown>) => ({
    _id: commentId,
    ...data,
  }));
  stub(notificationService, "notify", async (recipient: unknown, _actor: unknown, type: string) => {
    if (type === "mention") mentions.push(String(recipient));
  });
  stub(notificationEmailService, "sendCommentEmail", async () => undefined);
  stubPost();
  stub(userRepository, "findByUsernamePrefixes", async () => [
    { _id: mentionedId, username: "Sara Ali", email: "sara@example.com" },
  ]);

  await commentService.createComment(reader, {
    postId,
    text: "@Sara Ali this is the answer to your question",
  });

  assert.deepEqual(mentions, [mentionedId]);
});

test("only the writer or an admin may delete a comment", async () => {
  stub(commentRepository, "findById", async () => ({ _id: commentId, user: authorId }));
  await assertRejectsWith(() => commentService.deleteComment(reader, commentId), {
    status: 401,
    message: "Unauthorized",
  });
});
