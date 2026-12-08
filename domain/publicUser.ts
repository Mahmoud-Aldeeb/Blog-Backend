import type { Types } from "mongoose";

/**
 * The author fields a public response may carry. Everything else on a user
 * document - the email, the unsubscribe token, the password hash, the Google
 * ids - stays on the server. This list is the one place to add a field when a
 * page starts rendering it.
 */
export const PUBLIC_AUTHOR_FIELDS = ["_id", "username", "profilePhoto", "bio"] as const;

/** The same allowlist as a mongoose select string, for populate(). */
export const PUBLIC_AUTHOR_SELECT = PUBLIC_AUTHOR_FIELDS.join(" ");

export type PublicAuthor = {
  _id: Types.ObjectId | string;
  username: string;
  profilePhoto?: { url?: string; publicId?: string | null } | null;
  bio?: string;
};

/** A populated author, as opposed to the bare id a post carries when it is not. */
const isPopulated = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && "username" in value;

/**
 * Keeps the public fields of an author and drops the rest. The queries select
 * the same list, so a query that forgets its select still cannot leak an email.
 */
export const publicAuthor = (user: unknown): PublicAuthor | null => {
  if (!isPopulated(user)) return null;
  const picked: PublicAuthor = {
    _id: user._id as Types.ObjectId | string,
    username: String(user.username ?? ""),
  };
  if (user.profilePhoto) picked.profilePhoto = user.profilePhoto as PublicAuthor["profilePhoto"];
  if (typeof user.bio === "string") picked.bio = user.bio;
  return picked;
};

/**
 * A post with its author reduced to the public fields. A post whose author is
 * still a bare id keeps the id.
 */
export const withPublicAuthor = <T extends { user?: unknown }>(post: T): T => {
  if (!isPopulated(post.user)) return post;
  return { ...post, user: publicAuthor(post.user) } as T;
};
