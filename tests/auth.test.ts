import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import bcrypt from "bcryptjs";
import { signAuthToken } from "../utils/tokens";
import * as userRepository from "../repositories/userRepository";
import * as tokenRepository from "../repositories/verificationTokenRepository";
import * as sendEmailModule from "../utils/sendEmail";
import { objectId, stub } from "./helpers/stubs";
import { call, startTestServer, type TestServer } from "./helpers/testApp";

/** The sign-in and sign-up rules: who gets in, and what they get back. */
const userId = objectId("d4");
const address = "reader@example.com";

const password = "Correct1!aa";
let passwordHash = "";

const storedUser = (overrides: Record<string, unknown> = {}) => ({
  _id: userId,
  username: "Hana Youssef",
  email: address,
  password: passwordHash,
  isAdmin: false,
  isAccountVerified: true,
  profilePhoto: { url: "https://example.com/hana.jpg", publicId: null },
  authMethod: "local",
  generateAuthToken: () => signAuthToken({ _id: userId, isAdmin: false, authMethod: "local" }),
  ...overrides,
});

let server: TestServer;
before(async () => {
  passwordHash = await bcrypt.hash(password, 4);
  server = await startTestServer();
});
after(async () => {
  await server.close();
});

test("signing in with an address nobody uses is refused", async () => {
  stub(userRepository, "findByEmail", async () => null);
  const result = await call(server.baseUrl, "/api/auth/login", {
    method: "POST",
    body: { email: address, password },
  });
  assert.equal(result.status, 400);
  assert.equal(result.body.message, "User already exists, invalid email or password");
});

test("signing in with the wrong password is refused", async () => {
  stub(userRepository, "findByEmail", async () => storedUser());
  const result = await call(server.baseUrl, "/api/auth/login", {
    method: "POST",
    body: { email: address, password: "Wrong1!aaa" },
  });
  assert.equal(result.status, 400);
  assert.equal(result.body.message, "Invalid email or password");
});

test("signing in before the address is verified sends the link again and refuses", async () => {
  const sent: { to: string; subject: string; html: string }[] = [];
  stub(userRepository, "findByEmail", async () => storedUser({ isAccountVerified: false }));
  stub(tokenRepository, "findByUser", async () => null);
  stub(tokenRepository, "create", async () => ({ token: "verify-token" }));
  stub(sendEmailModule, "default", async (to: string, subject: string, html: string) => {
    sent.push({ to, subject, html });
  });

  const result = await call(server.baseUrl, "/api/auth/login", {
    method: "POST",
    body: { email: address, password },
  });
  assert.equal(result.status, 400);
  assert.equal(result.body.message, "We sent to you an email, please verify your email address");
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, address);
  assert.match(sent[0].html, new RegExp(`/users/${userId}/verify/verify-token`));
});

test("signing in answers a token and never the password hash", async () => {
  stub(userRepository, "findByEmail", async () => storedUser());
  const result = await call(server.baseUrl, "/api/auth/login", {
    method: "POST",
    body: { email: address, password },
  });
  assert.equal(result.status, 200);
  assert.equal(result.body.username, "Hana Youssef");
  assert.equal(result.body.password, undefined);
  assert.ok(!JSON.stringify(result.body).includes(passwordHash));
  assert.equal(typeof result.body.token, "string");

  const claims = signAuthToken({ _id: userId, isAdmin: false, authMethod: "local" });
  assert.equal(typeof claims, "string");
});

test("registering an address that already has an account is refused", async () => {
  stub(userRepository, "findByEmail", async () => storedUser());
  const result = await call(server.baseUrl, "/api/auth/register", {
    method: "POST",
    body: { username: "Hana Youssef", email: address, password },
  });
  assert.equal(result.status, 400);
  assert.equal(result.body.message, "User already exists");
});

test("registering stores a hash, sends the verification link and answers 201", async () => {
  const created: Record<string, unknown>[] = [];
  const sent: { to: string; html: string }[] = [];

  stub(userRepository, "findByEmail", async () => null);
  stub(userRepository, "create", async (data: Record<string, unknown>) => {
    created.push(data);
    return { _id: userId, ...data };
  });
  stub(tokenRepository, "create", async () => ({ token: "fresh-token" }));
  stub(sendEmailModule, "default", async (to: string, _subject: string, html: string) => {
    sent.push({ to, html });
  });

  const result = await call(server.baseUrl, "/api/auth/register", {
    method: "POST",
    body: { username: "Hana Youssef", email: address, password },
  });

  assert.equal(result.status, 201);
  assert.equal(result.body.message, "We sent to you an email, please verify your email address");
  assert.equal(created.length, 1);
  assert.notEqual(created[0].password, password);
  assert.ok(await bcrypt.compare(password, String(created[0].password)));
  assert.equal(sent.length, 1);
  assert.match(sent[0].html, /verify\/fresh-token/);
});

test("a body that does not validate is a plain-text 400", async () => {
  const result = await call(server.baseUrl, "/api/auth/login", {
    method: "POST",
    body: { email: "not-an-address" },
  });
  assert.equal(result.status, 400);
  assert.equal(typeof result.body, "string");
  assert.match(result.contentType, /text\/html/);
});

test("registering with a password that is too simple is refused", async () => {
  const result = await call(server.baseUrl, "/api/auth/register", {
    method: "POST",
    body: { username: "Hana", email: "hana@example.com", password: "short" },
  });
  assert.equal(result.status, 400);
  assert.match(String(result.body), /password/i);
});
