import * as bookmarkRepository from "../repositories/bookmarkRepository";
import * as notificationService from "./notificationService";
import * as notificationRepository from "../repositories/notificationRepository";
import bcrypt from "bcryptjs";
import type { Types } from "mongoose";
import { ApiError, errorMessage } from "../domain/errors";
import type { AuthenticatedUser } from "../domain/dto";
import { publicAuthor } from "../domain/publicUser";
import * as userRepository from "../repositories/userRepository";
import * as postRepository from "../repositories/postRepository";
import * as commentRepository from "../repositories/commentRepository";
import * as mediaService from "./mediaService";
import { validate } from "../validation/validate";
import { updateUserSchema } from "../validation/schemas";

type UploadedFile = Express.Multer.File | undefined;

const hashPassword = async (password: string): Promise<string> =>
  bcrypt.hash(password, await bcrypt.genSalt(10));

/** Admin table: every account with the number of posts it has written. */
export const listProfiles = async () => {
  const users = await userRepository.findAllWithoutPassword();
  // User.posts is not kept in sync when posts are written, so count the posts
  // themselves. The admin table shows this number next to each user.
  const counts = await postRepository.countPerAuthor();
  return users.map((user) => {
    const plain = user.toObject();
    plain.postsCount = counts.get(String(user._id)) ?? 0;
    return plain;
  });
};

/**
 * What a profile page may show: the public author fields, the counts and the
 * writer's posts. The email, the unsubscribe token and the Google ids stay out
 * even though the query reads the whole document.
 */
export const publicProfile = (
  user: Record<string, unknown>,
  posts: Array<Record<string, unknown> & { commentCount: number }>,
  followersCount: number
) => ({
  ...(publicAuthor(user) ?? {}),
  createdAt: user.createdAt,
  isAdmin: user.isAdmin,
  isAccountVerified: user.isAccountVerified,
  authMethod: user.authMethod,
  fullName: user.fullName,
  posts,
  repliesReceived: posts.reduce((total, post) => total + post.commentCount, 0),
  followersCount,
  followingCount: Array.isArray(user.following) ? user.following.length : 0,
});

export const getProfile = async (id: string) => {
  const user = await userRepository.findByIdWithPosts(id);
  if (!user) throw ApiError.notFound("User not found");

  // Replies on this writer's posts: the profile cards show a reply count per
  // post and the stats row shows the total, so count them here.
  const posts = (user.posts ?? []) as Array<{
    _id: Types.ObjectId;
    toObject(): Record<string, unknown>;
  }>;
  const counts = await commentRepository.countByPostIds(posts.map((post) => post._id));
  const withCounts = posts.map((post) => ({
    ...post.toObject(),
    commentCount: counts.get(String(post._id)) ?? 0,
  }));

  // Counts only. The full follow list is served by the followers and following
  // endpoints, not inside every profile payload.
  return publicProfile(
    user.toObject() as unknown as Record<string, unknown>,
    withCounts,
    await userRepository.countFollowers(id)
  );
};

export const updateProfile = async (id: string, body: unknown) => {
  const input = validate<{ username: string; password?: string; bio?: string }>(
    updateUserSchema.validate(body),
    "text"
  );

  const password = input.password ? await hashPassword(input.password) : input.password;
  return userRepository.updateProfileById(id, {
    $set: { username: input.username, password, bio: input.bio },
  });
};

export const countUsers = (): Promise<number> => userRepository.count();

export const uploadProfilePhoto = async (auth: AuthenticatedUser, file: UploadedFile) => {
  if (!file) throw ApiError.badRequest("No file uploaded");

  try {
    const photo = await mediaService.storeProfilePhoto(file.path!);

    const user = await userRepository.findById(auth._id);
    if (!user) throw ApiError.notFound("User not found");

    // Delete the old profile photo, but never let a stale publicId stop the
    // new photo from being saved.
    const oldPublicId = user.profilePhoto?.publicId;
    if (oldPublicId) {
      try {
        await mediaService.discardImage(oldPublicId);
      } catch (error) {
        console.error("Could not remove the old profile photo:", errorMessage(error));
      }
    }

    user.profilePhoto = photo;
    await user.save();
    return { message: "Profile photo updated", profilePhoto: user.profilePhoto };
  } finally {
    mediaService.discardTempFiles([file.path!]);
  }
};

export const deleteAccount = async (id: string) => {
  const user = await userRepository.findById(id);
  if (!user) throw ApiError.notFound("User not found");

  const posts = await postRepository.findImagesByAuthor(user._id);
  const publicIds = posts
    .map((post) => post.image?.publicId)
    .filter((publicId): publicId is string => Boolean(publicId));
  if (publicIds.length) await mediaService.discardImages(publicIds);

  const profilePublicId = user.profilePhoto?.publicId;
  if (profilePublicId) {
    try {
      await mediaService.discardImage(profilePublicId);
    } catch (error) {
      console.error("Could not remove the profile photo:", errorMessage(error));
    }
  }

  await postRepository.deleteByAuthor(user._id);
  await commentRepository.deleteByAuthor(user._id);
  await notificationRepository.deleteInvolvingUser(user._id);
  await bookmarkRepository.deleteByUser(user._id);
  await userRepository.deleteById(id);
  return { message: "User deleted successfully" };
};

/** Six names at most: enough to choose from, short enough to read. */
export const searchUsernames = async (fragment: string) => {
  const typed = fragment.trim().slice(0, 100);
  const people = await userRepository.findUsernamesStartingWith(typed, 6);
  const wanted = typed.toLowerCase();
  // The name typed out in full comes first, and everyone else who starts the
  // same way stays on the list, so two people sharing a first name are both
  // there to pick from instead of one of them being chosen silently.
  const rank = (username: string) => (username.toLowerCase() === wanted ? 0 : 1);
  return people
    .map((person) => ({
      _id: person._id,
      username: person.username,
      profilePhoto: person.profilePhoto,
    }))
    .sort((a, b) => rank(a.username) - rank(b.username) || a.username.localeCompare(b.username));
};

export const follow = async (meId: string, targetId: string) => {
  if (meId === targetId) throw ApiError.badRequest("You cannot follow yourself");
  const target = await userRepository.findById(targetId);
  if (!target) throw ApiError.notFound("User not found");

  await userRepository.addFollowing(meId, target._id);
  await notificationService.notify(target._id, meId, "follow");
  return { isFollowing: true, followersCount: await userRepository.countFollowers(targetId) };
};

export const unfollow = async (meId: string, targetId: string) => {
  const target = await userRepository.findById(targetId);
  if (!target) throw ApiError.notFound("User not found");

  await userRepository.removeFollowing(meId, target._id);
  await notificationService.retract(target._id, meId, "follow");
  return { isFollowing: false, followersCount: await userRepository.countFollowers(targetId) };
};

export const followState = async (meId: string, targetId: string) => ({
  isFollowing: await userRepository.isFollowing(meId, targetId),
});

export const listFollowers = async (id: string, page: number) => {
  const [total, people] = await Promise.all([
    userRepository.countFollowers(id),
    userRepository.findPeople(
      { following: id },
      (page - 1) * userRepository.PEOPLE_PER_PAGE,
      userRepository.PEOPLE_PER_PAGE
    ),
  ]);
  return { total, page, people };
};

export const listFollowing = async (id: string, page: number) => {
  const user = await userRepository.findByIdLeanFollowing(id);
  if (!user) throw ApiError.notFound("User not found");

  const ids = user.following ?? [];
  const people = await userRepository.findPeopleByIds(
    ids,
    (page - 1) * userRepository.PEOPLE_PER_PAGE,
    userRepository.PEOPLE_PER_PAGE
  );
  return { total: ids.length, page, people };
};
