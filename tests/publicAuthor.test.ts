import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import {
  PUBLIC_AUTHOR_FIELDS,
  PUBLIC_AUTHOR_SELECT,
  publicAuthor,
  withPublicAuthor,
} from "../domain/publicUser";
import { publicProfile } from "../services/userService";

/** A user document as the database holds it, private fields included. */
const storedUser = {
  _id: "6b14a5091c960e46ec665a9a",
  username: "Hana Youssef",
  email: "mahmoudalden125+hana.youssef@gmail.com",
  emailUnsubToken: "6f3603b70fef909764e116f9bee91461a2cf0ba94f440719356af8c8b38ed0ce",
  password: "$2b$10$hashedpassword",
  notificationEmails: true,
  googleId: "109876543210987654321",
  googleEmail: "hana@gmail.com",
  isAdmin: false,
  isAccountVerified: true,
  authMethod: "local",
  bio: "Junior developer writing about learning in public.",
  profilePhoto: { url: "https://example.com/hana.jpg", publicId: null },
  following: [],
};

const privateValues = [storedUser.email, storedUser.emailUnsubToken, storedUser.password];
const privateFields = ["email", "emailUnsubToken", "password", "googleId", "googleEmail"];

/** Fails when a response body carries an author's email, token or hash. */
const assertNoPrivateAuthorData = (payload: unknown) => {
  const json = JSON.stringify(payload);
  for (const value of privateValues) {
    assert.ok(!json.includes(value), `response leaked the value ${value}`);
  }
  for (const field of privateFields) {
    assert.ok(!json.includes(`"${field}"`), `response carried the field ${field}`);
  }
};

test("the public author allowlist holds no private field", () => {
  assert.deepEqual([...PUBLIC_AUTHOR_FIELDS], ["_id", "username", "profilePhoto", "bio"]);
  assert.equal(PUBLIC_AUTHOR_SELECT, "_id username profilePhoto bio");
});

test("publicAuthor keeps the name and the photo and drops the rest", () => {
  assert.deepEqual(publicAuthor(storedUser), {
    _id: storedUser._id,
    username: storedUser.username,
    profilePhoto: storedUser.profilePhoto,
    bio: storedUser.bio,
  });
});

test("the feed keeps the author name and photo and drops the email and token", () => {
  const feed = [withPublicAuthor({ _id: "p1", title: "Learning in public", user: storedUser })];
  assert.equal(feed[0].user?.username, storedUser.username);
  assert.deepEqual(feed[0].user?.profilePhoto, storedUser.profilePhoto);
  assertNoPrivateAuthorData(feed);
});

test("a single post drops them too, comments included", () => {
  const post = {
    _id: "p1",
    title: "Learning in public",
    user: storedUser,
    comments: [{ _id: "c1", text: "Nice one", user: { ...storedUser, username: "Mariam Fathy" } }],
  };
  const single = {
    ...post,
    user: publicAuthor(post.user),
    comments: post.comments.map((comment) => withPublicAuthor(comment)),
  };
  assert.equal(single.comments[0].user?.username, "Mariam Fathy");
  assertNoPrivateAuthorData(single);
});

test("a public profile carries the counts and no email or token", () => {
  const profile = publicProfile(
    storedUser as unknown as Record<string, unknown>,
    [{ _id: "p1", commentCount: 2 }],
    1
  );
  assert.equal(profile.username, storedUser.username);
  assert.equal(profile.repliesReceived, 2);
  assert.equal(profile.followersCount, 1);
  assertNoPrivateAuthorData(profile);
});

test("no query populates an author with the bare -password exclusion", () => {
  const directory = join(__dirname, "..", "repositories");
  for (const file of readdirSync(directory)) {
    const source = readFileSync(join(directory, file), "utf8");
    assert.ok(!/populate\([^)]*"-password"/.test(source), `${file} populates with "-password"`);
  }
});
