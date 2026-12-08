import type Joi from "joi";
import {
  createCategorySchema,
  createCommentSchema,
  createPostSchema,
  emailSchema,
  loginUserSchema,
  newPasswordSchema,
  registerUserSchema,
  updateCommentSchema,
  updatePostSchema,
  updateUserSchema,
} from "../validation/schemas";

/**
 * The prose side of the API docs: a one-line summary per endpoint, and the
 * request body where there is one. Everything structural (the paths, the
 * methods, the guards in front of each route, the path parameters) is read
 * from the routers themselves in `openapi.ts`, and every payload here points
 * at the same Joi schema the route validates with, so a rule is written once.
 *
 * Keys are "METHOD /api/path", with the path in its route form (`:id`).
 * A route with no entry here still appears in the docs, summarised from its
 * method and path, so a new endpoint is never missing from the page.
 */
export type EndpointDoc = {
  summary: string;
  /** The Joi schema the handler validates the body with. */
  body?: Joi.Schema;
  /** multipart/form-data with an `image` part. */
  upload?: boolean;
  /** Success status the controller answers with. Defaults to 200. */
  status?: number;
};

export const ENDPOINT_DOCS: Record<string, EndpointDoc> = {
  "POST /api/auth/register": {
    summary: "Create an account and send the verification email.",
    body: registerUserSchema,
    status: 201,
  },
  "POST /api/auth/login": {
    summary: "Sign in with an email and password; answers a bearer token.",
    body: loginUserSchema,
  },
  "POST /api/auth/google": {
    summary: "Sign in with a Google id token.",
    body: undefined,
  },
  "GET /api/auth/:userId/verify/:token": {
    summary: "The link in the verification email: marks the account verified.",
  },

  "GET /api/users/profile": { summary: "Every account with its post count, for the admin table." },
  "GET /api/users/profile/:id": { summary: "One public profile with its posts and counts." },
  "PUT /api/users/profile/:id": {
    summary: "Update the account's own name, bio or password.",
    body: updateUserSchema,
  },
  "DELETE /api/users/profile/:id": { summary: "Delete an account and everything it wrote." },
  "POST /api/users/profile/profile-photo-upload": {
    summary: "Replace the account's profile photo.",
    upload: true,
    status: 200,
  },
  "GET /api/users/profile/:id/followers": { summary: "Who follows this account, 30 per page." },
  "GET /api/users/profile/:id/following": { summary: "Who this account follows, 30 per page." },
  "GET /api/users/follow/:id": { summary: "Whether the signed-in reader follows this account." },
  "POST /api/users/follow/:id": { summary: "Follow an account." },
  "DELETE /api/users/follow/:id": { summary: "Unfollow an account." },
  "GET /api/users/count": { summary: "How many accounts exist." },
  "GET /api/users/countAll": { summary: "Account, post and comment totals for the site." },
  "GET /api/users/search": { summary: "Usernames starting with what was typed, for @mentions." },

  "GET /api/posts": { summary: "The feed, newest first, 6 per page, optional category filter." },
  "POST /api/posts": {
    summary: "Publish a post with its cover image.",
    body: createPostSchema,
    upload: true,
    status: 201,
  },
  "GET /api/posts/count": { summary: "How many posts exist." },
  "GET /api/posts/search": { summary: "Search titles, bodies and writer names." },
  "GET /api/posts/following": { summary: "Posts by the accounts the reader follows." },
  "GET /api/posts/bookmarks": { summary: "The reader's saved posts, newest save first." },
  "GET /api/posts/bookmarks/ids": { summary: "The ids of the posts the reader saved." },
  "PUT /api/posts/:id/bookmark": { summary: "Save a post, or let it go." },
  "GET /api/posts/:id": { summary: "One post with its comments." },
  "PUT /api/posts/:id": { summary: "Edit a post's text.", body: updatePostSchema },
  "DELETE /api/posts/:id": { summary: "Delete a post, its comments and its notifications." },
  "PUT /api/posts/upload-image/:id": { summary: "Replace a post's cover image.", upload: true },
  "GET /api/posts/:id/likes": { summary: "Who liked this post, 30 per page." },
  "PUT /api/posts/like/:id": { summary: "Like a post, or take the like back." },

  "POST /api/comments": {
    summary: "Write a comment, or answer one with `parentId`.",
    body: createCommentSchema,
    status: 201,
  },
  "GET /api/comments": { summary: "Every comment on the site, for the admin table." },
  "PUT /api/comments/:id": { summary: "Edit your own comment.", body: updateCommentSchema },
  "DELETE /api/comments/:id": { summary: "Delete a comment and the replies to it." },
  "GET /api/comments/:id/likes": { summary: "Who liked this comment, 30 per page." },
  "PUT /api/comments/like/:id": { summary: "Like a comment, or take the like back." },

  "GET /api/categories": { summary: "Every category." },
  "POST /api/categories": { summary: "Create a category.", body: createCategorySchema, status: 201 },
  "DELETE /api/categories/:id": { summary: "Delete a category." },
  "GET /api/categories/count": { summary: "How many categories exist." },

  "POST /api/password/reset-password-link": {
    summary: "Email a password reset link.",
    body: emailSchema,
  },
  "GET /api/password/reset-password/:userId/:token": {
    summary: "Check that a reset link is still good.",
  },
  "POST /api/password/reset-password/:userId/:token": {
    summary: "Set a new password from the reset link.",
    body: newPasswordSchema,
  },

  "GET /api/notifications": { summary: "The signed-in reader's notifications, 20 per page." },
  "GET /api/notifications/unread-count": { summary: "The unread badge count." },
  "PUT /api/notifications/read-all": { summary: "Mark every notification read." },
  "PUT /api/notifications/:id/read": { summary: "Mark one notification read." },
  "GET /api/notifications/email-unsubscribe/:token": {
    summary: "The comment-email link: says whether the link is good, changes nothing.",
  },
  "POST /api/notifications/email-unsubscribe/:token": {
    summary: "Turn comment emails off, once the reader confirms.",
  },

  "POST /api/newsletter/subscribe": {
    summary: "Ask for a subscription; answers the same thing for every address.",
    body: emailSchema,
    status: 202,
  },
  "GET /api/newsletter/confirm/:token": {
    summary: "The link in the subscription email: confirms the address.",
  },
  "GET /api/newsletter/unsubscribe/:token": {
    summary: "The link in a newsletter: says whether it is good, changes nothing.",
  },
  "POST /api/newsletter/unsubscribe/:token": {
    summary: "Leave the list, once the reader confirms on the page.",
  },
  "GET /api/newsletter/subscribers": { summary: "The subscriber list with counts by state." },
  "PATCH /api/newsletter/subscribers/:id": { summary: "Move one address between states." },
  "DELETE /api/newsletter/subscribers/:id": { summary: "Remove one address from the list." },
  "POST /api/newsletter/send/:postId": {
    summary: "Queue a post for the confirmed list.",
    status: 202,
  },
  "POST /api/newsletter/send/:sendId/batch": { summary: "Send the next 20 addresses." },
  "GET /api/newsletter/sends": { summary: "What went out and how it ended." },
  "GET /api/newsletter/cron/batch": { summary: "The scheduled job: drains the whole queue." },
};
