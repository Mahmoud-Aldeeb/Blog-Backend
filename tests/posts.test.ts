import assert from "node:assert/strict";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import * as postService from "../services/postService";
import * as postRepository from "../repositories/postRepository";
import * as commentRepository from "../repositories/commentRepository";
import * as bookmarkRepository from "../repositories/bookmarkRepository";
import * as notificationRepository from "../repositories/notificationRepository";
import * as mediaService from "../services/mediaService";
import type { AuthenticatedUser } from "../domain/dto";
import { assertRejectsWith, objectId, stub } from "./helpers/stubs";
import { call, startTestServer, type TestServer } from "./helpers/testApp";

/** What may be published, and who may change or remove it afterwards. */
const writerId = objectId("e5");
const otherId = objectId("f6");
const postId = objectId("17");

const writer: AuthenticatedUser = { _id: writerId, isAdmin: false, authMethod: "local" };
const other: AuthenticatedUser = { _id: otherId, isAdmin: false, authMethod: "local" };

const body = { title: "Reading the feed", description: "A description long enough to pass.", category: "React" };

let directory: string;
let server: TestServer;

before(async () => {
  directory = mkdtempSync(join(tmpdir(), "blog-posts-"));
  server = await startTestServer();
});

after(async () => {
  await server.close();
  rmSync(directory, { recursive: true, force: true });
});

const tempUpload = (name: string): string => {
  const path = join(directory, name);
  writeFileSync(path, "not really an image");
  return path;
};

test("a post with no image is refused", async () => {
  await assertRejectsWith(() => postService.createPost(writer, body, undefined), {
    status: 400,
    message: "No file uploaded",
  });
});

test("a post whose upload is already gone is refused", async () => {
  const missing = { path: join(directory, "gone.jpg") } as unknown as Express.Multer.File;
  await assertRejectsWith(() => postService.createPost(writer, body, missing), {
    status: 400,
    message: "Uploaded file not found on server",
  });
});

test("a post that does not validate is refused and its upload is cleaned up", async () => {
  const path = tempUpload("bad-body.jpg");
  const upload = { path } as unknown as Express.Multer.File;

  await assertRejectsWith(
    () => postService.createPost(writer, { ...body, title: "x" }, upload),
    { status: 400, message: /title/ }
  );
  assert.equal(existsSync(path), false, "the temporary upload should be removed");
});

test("a valid post stores the image and answers the created post", async () => {
  const path = tempUpload("good.jpg");
  const upload = { path } as unknown as Express.Multer.File;
  const stored: string[] = [];

  stub(mediaService, "storePostCover", async (filePath: string) => {
    stored.push(filePath);
    return { url: "https://res.cloudinary.com/demo/cover.webp", publicId: "cover-1", format: "webp" };
  });
  stub(postRepository, "create", async (data: Record<string, unknown>) => ({
    toObject: () => ({ _id: postId, ...data }),
  }));

  const created = await postService.createPost(writer, body, upload);
  assert.equal(created.title, body.title);
  assert.deepEqual(stored, [path]);
  assert.equal(existsSync(path), false, "the temporary upload should be removed");
});

test("editing someone else's post is refused", async () => {
  stub(postRepository, "findById", async () => ({ _id: postId, user: writerId }));
  await assertRejectsWith(() => postService.updatePost(other, postId, { title: "Mine now" }), {
    status: 401,
    message: "access denied, you are not allowed",
  });
});

test("the writer can edit their own post", async () => {
  stub(postRepository, "findById", async () => ({ _id: postId, user: writerId }));
  stub(postRepository, "updateAndPopulateAuthor", async () => ({ _id: postId, title: "A better title" }));

  const updated = (await postService.updatePost(writer, postId, { title: "A better title" })) as {
    title: string;
  };
  assert.equal(updated.title, "A better title");
});

test("deleting someone else's post is refused", async () => {
  stub(postRepository, "findById", async () => ({ _id: postId, user: writerId }));
  await assertRejectsWith(() => postService.deletePost(other, postId), {
    status: 401,
    message: "Unauthorized",
  });
});

test("deleting a post takes its comments and notifications with it", async () => {
  const removed = { comments: 0, notifications: 0 };
  stub(postRepository, "findById", async () => ({
    _id: postId,
    user: writerId,
    image: { publicId: "cover-1" },
  }));
  stub(postRepository, "deleteById", async () => null);
  stub(commentRepository, "deleteByPost", async () => {
    removed.comments += 1;
  });
  stub(notificationRepository, "deleteByPost", async () => {
    removed.notifications += 1;
  });
  stub(bookmarkRepository, "deleteByPost", async () => undefined);
  stub(mediaService, "discardImage", async () => ({ result: "ok" }));

  const result = await postService.deletePost(writer, postId);
  assert.equal(result.message, "Post deleted successfully");
  assert.deepEqual(removed, { comments: 1, notifications: 1 });
});

test("a reader cannot delete a post through the route", async () => {
  const { signAuthToken } = await import("../utils/tokens");
  const token = signAuthToken({ _id: otherId, isAdmin: false, authMethod: "local" });
  stub(postRepository, "findById", async () => ({ _id: postId, user: writerId }));

  const result = await call(server.baseUrl, `/api/posts/${postId}`, { method: "DELETE", token });
  assert.equal(result.status, 401);
  assert.equal(result.body.message, "Unauthorized");
});
