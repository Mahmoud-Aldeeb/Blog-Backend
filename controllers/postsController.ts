import type { Request, Response } from "express";
import asyncHandler from "../utils/asyncHandler";
import { param, query } from "../utils/params";
import * as postService from "../services/postService";
import { parsePage } from "../domain/dto";
import { PEOPLE_PER_PAGE } from "../repositories/userRepository";

/** POST /api/posts — private */
export const createPostCtrl = asyncHandler(async (req: Request, res: Response) => {
  const post = await postService.createPost(req.user, req.body, req.file);
  res.status(201).json({
    ...post,
    imageSizeOptimized: true,
    format: "webp",
    message: "Post created successfully",
  });
});

/** GET /api/posts — public */
export const getAllPostsCtrl = asyncHandler(async (req: Request, res: Response) => {
  const posts = await postService.listFeed({
    pageNumber: query(req, "pageNumber"),
    category: query(req, "category"),
  });
  res.status(200).json(posts);
});

/** PUT /api/posts/:id/bookmark — private, saves or unsaves */
export const toggleBookmarkCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await postService.toggleBookmark(req.user._id, param(req, "id")));
});

/** GET /api/posts/bookmarks?pageNumber= — private */
export const listBookmarksCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await postService.listBookmarks(req.user._id, query(req, "pageNumber")));
});

/** GET /api/posts/bookmarks/ids — private, which posts this reader saved */
export const bookmarkIdsCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json({ ids: await postService.bookmarkIds(req.user._id) });
});

/** GET /api/posts/search?q=&pageNumber= — public */
export const searchPostsCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(
    await postService.searchPosts({ q: query(req, "q"), pageNumber: query(req, "pageNumber") })
  );
});

/** GET /api/posts/:id — public */
export const getSinglePostCtrl = asyncHandler(async (req: Request, res: Response) => {
  const post = await postService.getPost(param(req, "id"));
  res.status(200).json(post);
});

/** GET /api/posts/count — public */
export const getPostCountCtrl = asyncHandler(async (_req: Request, res: Response) => {
  res.status(200).json(await postService.countPosts());
});

/** DELETE /api/posts/:id — owner or admin */
export const deletePostCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await postService.deletePost(req.user, param(req, "id")));
});

/** PUT /api/posts/:id — owner */
export const updatePostCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await postService.updatePost(req.user, param(req, "id"), req.body));
});

/** PUT /api/posts/upload-image/:id — owner */
export const updatePostImageCtrl = asyncHandler(async (req: Request, res: Response) => {
  const post = await postService.updatePostImage(req.user, param(req, "id"), req.file);
  res.status(200).json({ ...post, imageSizeOptimized: true, format: "webp" });
});

/** PUT /api/posts/like/:id — private */
export const toggleLikeCtrl = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await postService.toggleLike(req.user._id, param(req, "id")));
});

/** GET /api/posts/:id/likes — public */
export const getPostLikersCtrl = asyncHandler(async (req: Request, res: Response) => {
  const { page } = parsePage(query(req, "page"), PEOPLE_PER_PAGE);
  res.status(200).json(await postService.listLikers(param(req, "id"), page));
});

/** GET /api/posts/following — private */
export const getFollowingFeedCtrl = asyncHandler(async (req: Request, res: Response) => {
  const posts = await postService.listFollowingFeed(
    req.user._id,
    query(req, "pageNumber")
  );
  res.status(200).json(posts);
});
