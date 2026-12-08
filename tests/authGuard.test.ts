import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import jwt from "jsonwebtoken";
import { signAuthToken } from "../utils/tokens";
import * as userRepository from "../repositories/userRepository";
import * as commentRepository from "../repositories/commentRepository";
import { objectId, stub } from "./helpers/stubs";
import { call, startTestServer, type TestServer } from "./helpers/testApp";

/**
 * The guards in front of the routes: what a request with no token, a broken
 * token, a reader's token and an admin's token each get back.
 */
const adminId = objectId("a1");
const readerId = objectId("b2");
const someoneElseId = objectId("c3");

const adminToken = signAuthToken({ _id: adminId, isAdmin: true, authMethod: "local" });
const readerToken = signAuthToken({ _id: readerId, isAdmin: false, authMethod: "local" });

let server: TestServer;
before(async () => {
  server = await startTestServer();
});
after(async () => {
  await server.close();
});

test("an admin-only route refuses a request with no token", async () => {
  const result = await call(server.baseUrl, "/api/users/count");
  assert.equal(result.status, 401);
  assert.equal(result.body.message, "No token provided");
});

test("a bare 'Bearer' header is a 401, not a crash", async () => {
  const result = await call(server.baseUrl, "/api/users/count", { authorization: "Bearer" });
  assert.equal(result.status, 401);
  assert.equal(result.body.message, "No token provided");
});

test("a token that is not ours is refused", async () => {
  const result = await call(server.baseUrl, "/api/users/count", { token: "not-a-jwt" });
  assert.equal(result.status, 401);
  assert.equal(result.body.message, "Invalid or expired token");
});

test("an expired token is refused", async () => {
  const expired = jwt.sign({ _id: adminId, isAdmin: true, authMethod: "local" }, "test-secret", {
    expiresIn: "-1s",
  });
  const result = await call(server.baseUrl, "/api/users/count", { token: expired });
  assert.equal(result.status, 401);
  assert.equal(result.body.message, "Invalid or expired token");
});

test("a signed-in reader is not an admin", async () => {
  const result = await call(server.baseUrl, "/api/users/count", { token: readerToken });
  assert.equal(result.status, 403);
  assert.equal(result.body.message, "Not allowed, only admin");
});

test("an admin reaches the handler behind the guard", async () => {
  stub(userRepository, "count", async () => 7);
  const result = await call(server.baseUrl, "/api/users/count", { token: adminToken });
  assert.equal(result.status, 200);
  assert.equal(result.body, 7);
});

test("the admin comment list is closed to readers and open to admins", async () => {
  const anonymous = await call(server.baseUrl, "/api/comments");
  assert.equal(anonymous.status, 401);

  const reader = await call(server.baseUrl, "/api/comments", { token: readerToken });
  assert.equal(reader.status, 403);

  stub(commentRepository, "findAllWithAuthor", async () => []);
  const admin = await call(server.baseUrl, "/api/comments", { token: adminToken });
  assert.equal(admin.status, 200);
  assert.deepEqual(admin.body, []);
});

test("editing a profile is the account owner's alone", async () => {
  const other = await call(server.baseUrl, `/api/users/profile/${someoneElseId}`, {
    method: "PUT",
    token: readerToken,
    body: { username: "Someone Else" },
  });
  assert.equal(other.status, 403);
  assert.equal(other.body.message, "Not allowed, only user himself");
});

test("the owner's own profile edit reaches the service", async () => {
  const saved: unknown[] = [];
  stub(userRepository, "updateProfileById", async (_id: string, update: unknown) => {
    saved.push(update);
    return { _id: readerId, username: "Mahmoud A" };
  });

  const own = await call(server.baseUrl, `/api/users/profile/${readerId}`, {
    method: "PUT",
    token: readerToken,
    body: { username: "Mahmoud A" },
  });
  assert.equal(own.status, 200);
  assert.equal(own.body.username, "Mahmoud A");
  assert.equal(saved.length, 1);
});

test("deleting an account is the owner's or an admin's, and nobody else's", async () => {
  const other = await call(server.baseUrl, `/api/users/profile/${someoneElseId}`, {
    method: "DELETE",
    token: readerToken,
  });
  assert.equal(other.status, 403);
  assert.equal(other.body.message, "Not allowed, only user himself or Admin");

  // An admin gets past the guard and the service answers that the account is gone.
  stub(userRepository, "findById", async () => null);
  const admin = await call(server.baseUrl, `/api/users/profile/${someoneElseId}`, {
    method: "DELETE",
    token: adminToken,
  });
  assert.equal(admin.status, 404);
  assert.equal(admin.body.message, "User not found");
});

test("a route that needs a signed-in reader answers 401 without one", async () => {
  const noToken = await call(server.baseUrl, "/api/posts", { method: "POST" });
  assert.equal(noToken.status, 401);

  const comment = await call(server.baseUrl, "/api/comments", { method: "POST", body: { text: "hi" } });
  assert.equal(comment.status, 401);
});
