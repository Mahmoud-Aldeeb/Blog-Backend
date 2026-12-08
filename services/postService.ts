import * as bookmarkRepository from "../repositories/bookmarkRepository";
import * as notificationService from "./notificationService";
import * as notificationRepository from "../repositories/notificationRepository";
import { ApiError, errorMessage } from "../domain/errors";
import type { PostUpdateInput } from "../domain/dto";
import { isProduction } from "../config/env";
import * as postRepository from "../repositories/postRepository";
import { FEED_PAGE_SIZE, type LeanPost } from "../repositories/postRepository";
import * as commentRepository from "../repositories/commentRepository";
import * as userRepository from "../repositories/userRepository";
import * as mediaService from "./mediaService";
import { validate } from "../validation/validate";
import { createPostSchema, updatePostSchema } from "../validation/schemas";
import type { AuthenticatedUser } from "../domain/dto";
import { publicAuthor, withPublicAuthor } from "../domain/publicUser";
import { discardTempFiles } from "./mediaService";

type UploadedFile = Express.Multer.File | undefined;

/**
 * Cloudinary delivery URLs get the quality and format hints the frontend
 * relies on. Anything else is passed through untouched.
 */
const optimizedImageUrl = (url: string): string => {
  if (!url.includes("cloudinary.com")) return url;
  try {
    const parsed = new URL(url);
    if (!parsed.searchParams.has("q_auto")) parsed.searchParams.set("q_auto", "good");
    if (!parsed.searchParams.has("f_auto")) parsed.searchParams.set("f_auto", "webp");
    return parsed.toString();
  } catch {
    return url;
  }
};

/**
 * Adds the comment count and the optimised image URL the cards render, and
 * reduces every author to the public fields the cards show.
 */
const decorate = async (posts: LeanPost[]) => {
  const counts = await commentRepository.countByPostIds(posts.map((post) => post._id));
  return posts.map((post) =>
    withPublicAuthor({
      ...post,
      commentCount: counts.get(String(post._id)) ?? 0,
      comments: post.comments ?? [],
      image: post.image
        ? { ...post.image, optimized_url: optimizedImageUrl(post.image.url) }
        : post.image,
    })
  );
};

export const listFeed = async (params: {
  pageNumber?: string;
  category?: string;
}): Promise<unknown[]> => {
  const filter = params.category ? { category: params.category } : {};
  const posts = params.pageNumber
    ? await postRepository.findFeedPage(
        filter,
        (Math.max(Number.parseInt(params.pageNumber, 10) || 1, 1) - 1) * FEED_PAGE_SIZE,
        FEED_PAGE_SIZE
      )
    : await postRepository.findFeed(filter);
  return decorate(posts);
};

/** Turns what someone typed into a literal pattern, not a regular expression. */
const literalPattern = (text: string) => new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");

/**
 * Search across the title, the body and the author's name. Paged like the
 * feed, newest first, and shaped like the feed so the same cards render.
 */
export const searchPosts = async (params: { q?: string; pageNumber?: string }) => {
  const q = (params.q ?? "").trim();
  const page = Math.max(Number.parseInt(params.pageNumber ?? "1", 10) || 1, 1);
  if (q.length < 2) return { query: q, results: [], total: 0, page, hasMore: false };

  const pattern = literalPattern(q);
  const authorIds = await userRepository.findIdsByUsername(pattern);
  const filter = {
    $or: [
      { title: pattern },
      { description: pattern },
      ...(authorIds.length ? [{ user: { $in: authorIds } }] : []),
    ],
  };

  const [posts, total] = await Promise.all([
    postRepository.findFeedPage(filter, (page - 1) * FEED_PAGE_SIZE, FEED_PAGE_SIZE),
    postRepository.countByFilter(filter),
  ]);

  return {
    query: q,
    results: await decorate(posts),
    total,
    page,
    hasMore: page * FEED_PAGE_SIZE < total,
  };
};

/** Keeping a post to read again, or letting it go. */
export const toggleBookmark = async (userId: string, postId: string) => {
  const post = await postRepository.findByIdLean(postId);
  if (!post) throw ApiError.notFound("Post not found");

  const existing = await bookmarkRepository.findOne(userId, postId);
  if (existing) await bookmarkRepository.remove(userId, postId);
  else await bookmarkRepository.create(userId, postId);

  return {
    bookmarked: !existing,
    savedCount: await bookmarkRepository.countForPost(postId),
  };
};

/** The posts this reader saved, newest save first, shaped like the feed. */
export const listBookmarks = async (userId: string, pageNumber?: string) => {
  const page = Math.max(Number.parseInt(pageNumber ?? "1", 10) || 1, 1);
  const [rows, total] = await Promise.all([
    bookmarkRepository.findPage(userId, (page - 1) * FEED_PAGE_SIZE, FEED_PAGE_SIZE),
    bookmarkRepository.countForUser(userId),
  ]);
  // A post that was deleted takes its bookmark with it, but a row that points
  // at nothing is never rendered.
  const posts = rows.map((row) => row.post).filter(Boolean) as unknown as LeanPost[];
  return {
    page,
    total,
    hasMore: page * FEED_PAGE_SIZE < total,
    results: await decorate(posts),
  };
};

export const bookmarkIds = (userId: string) => bookmarkRepository.idsForUser(userId);

export const getPost = async (id: string) => {
  const post = await postRepository.findDetailedById(id);
  if (!post) throw ApiError.notFound("Post not found");
  const plain = post.toObject() as unknown as Record<string, unknown>;
  const comments = Array.isArray(plain.comments) ? plain.comments : [];
  return {
    ...plain,
    user: publicAuthor(plain.user),
    comments: comments.map((comment) => withPublicAuthor(comment as { user?: unknown })),
  };
};

export const countPosts = (): Promise<number> => postRepository.count();

export const createPost = async (
  user: AuthenticatedUser,
  body: unknown,
  file: UploadedFile
): Promise<Record<string, unknown>> => {
  if (!file) {
    throw ApiError.badRequest("No file uploaded", {
      details: "Make sure you're sending the file with key 'image' in form-data",
    });
  }
  if (!file.path) {
    throw ApiError.badRequest("File path is missing", {
      details: "The uploaded file doesn't have a valid path",
    });
  }

  const { existsSync, unlinkSync } = await import("fs");
  if (!existsSync(file.path)) {
    throw ApiError.badRequest("Uploaded file not found on server", {
      details: "The file may have been deleted or moved",
    });
  }

  let input: { title: string; description: string; category: string; excerpt?: string };
  try {
    input = validate(createPostSchema.validate(body), "json", { includeField: true });
  } catch (error) {
    unlinkSync(file.path);
    throw error;
  }

  try {
    const image = await mediaService.storePostCover(file.path);
    const post = await postRepository.create({
      title: input.title,
      description: input.description,
      excerpt: (input.excerpt ?? "").trim(),
      image,
      user: user._id as unknown as import("mongoose").Types.ObjectId,
      category: input.category,
    });
    return post.toObject({ virtuals: false }) as unknown as Record<string, unknown>;
  } catch (error) {
    const message = errorMessage(error);
    const detail = isProduction() ? undefined : message;
    if (message.includes("Cloudinary")) {
      throw new ApiError(502, "Error uploading image to storage", { extra: { error: detail } });
    }
    if (message.includes("processing")) {
      throw new ApiError(422, "Error processing image", { extra: { error: detail } });
    }
    throw new ApiError(500, "Error creating post", { extra: { error: detail } });
  } finally {
    discardTempFiles([file.path]);
  }
};

export const updatePost = async (user: AuthenticatedUser, id: string, body: unknown) => {
  const input = validate<PostUpdateInput>(updatePostSchema.validate(body), "text");

  const post = await postRepository.findById(id);
  if (!post) throw ApiError.notFound("Post not found");
  if (user._id !== post.user.toString() && !user.isAdmin) {
    throw ApiError.unauthorized("access denied, you are not allowed");
  }

  const fields: Record<string, unknown> = {
    title: input.title,
    description: input.description,
    category: input.category,
  };
  if (typeof input.excerpt === "string") fields.excerpt = input.excerpt.trim();

  return postRepository.updateAndPopulateAuthor(id, { $set: fields });
};

export const updatePostImage = async (
  user: AuthenticatedUser,
  id: string,
  file: UploadedFile
): Promise<Record<string, unknown>> => {
  if (!file) throw ApiError.badRequest("No file uploaded");

  const post = await postRepository.findById(id);
  if (!post) throw ApiError.notFound("Post not found");
  if (user._id !== post.user.toString()) {
    throw ApiError.unauthorized("access denied, you are not allowed");
  }

  try {
    const image = await mediaService.storePostCover(file.path!);
    if (post.image && post.image.publicId) {
      await mediaService.discardImage(post.image.publicId as string);
    }
    const updated = await postRepository.updateById(id, { $set: { image } });
    return updated!.toObject({ virtuals: false }) as unknown as Record<string, unknown>;
  } catch (error) {
    throw new ApiError(500, "Error processing image", { extra: { error: errorMessage(error) } });
  } finally {
    if (file?.path) discardTempFiles([file.path]);
  }
};

export const deletePost = async (user: AuthenticatedUser, id: string) => {
  const post = await postRepository.findById(id);
  if (!post) throw ApiError.notFound("Post not found");
  if (!(user.isAdmin || user._id === post.user.toString())) {
    throw ApiError.unauthorized("Unauthorized");
  }

  await postRepository.deleteById(id);
  await commentRepository.deleteByPost(post._id);
  await notificationRepository.deleteByPost(post._id);
  await bookmarkRepository.deleteByPost(post._id);
  // The post is already gone from the database, so a Cloudinary hiccup must
  // not leave its comments, notifications and bookmarks behind.
  try {
    await mediaService.discardImage(post.image.publicId as string);
  } catch (error) {
    console.error("Could not remove the post image:", errorMessage(error));
  }
  return { message: "Post deleted successfully", postId: post._id };
};

export const toggleLike = async (userId: string, postId: string) => {
  const post = await postRepository.findById(postId);
  if (!post) throw ApiError.notFound("Post not found");

  const alreadyLiked = post.likes.some((id) => id.toString() === userId);
  const updated = await postRepository.updateById(
    postId,
    alreadyLiked ? { $pull: { likes: userId } } : { $push: { likes: userId } }
  );
  if (alreadyLiked) await notificationService.retract(post.user, userId, "like_post", { post: post._id });
  else await notificationService.notify(post.user, userId, "like_post", { post: post._id });
  return updated;
};

export const listLikers = async (postId: string, page: number) => {
  const post = await postRepository.findLikedBy(postId);
  if (!post) throw ApiError.notFound("Post not found");

  const ids = post.likes ?? [];
  const people = await userRepository.findPeopleByIds(
    ids,
    (page - 1) * userRepository.PEOPLE_PER_PAGE,
    userRepository.PEOPLE_PER_PAGE
  );
  return { total: ids.length, page, people };
};

export const listFollowingFeed = async (userId: string, pageNumber?: string) => {
  const following = await userRepository.followingIds(userId);
  if (!following.length) return [];

  const page = Math.max(Number.parseInt(String(pageNumber ?? "1"), 10) || 1, 1);
  const posts = await postRepository.findFeedPage(
    { user: { $in: following } },
    (page - 1) * FEED_PAGE_SIZE,
    FEED_PAGE_SIZE
  );
  return decorate(posts);
};
