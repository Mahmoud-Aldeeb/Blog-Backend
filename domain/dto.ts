import type { Types } from "mongoose";
import type { AuthPayload } from "../types/express";

/** One page of people, as the follow and liker endpoints return it. */
export type PeoplePage<T> = {
  total: number;
  page: number;
  people: T[];
};

/** Paging inputs shared by every list endpoint. */
export type PageRequest = {
  page: number;
  perPage: number;
};

/** Fields a post needs before it is stored. */
export type NewPostInput = {
  title: string;
  description: string;
  excerpt: string;
  category: string;
  userId: string;
  image: StoredImage;
};

export type PostUpdateInput = {
  title?: string;
  description?: string;
  category?: string;
  excerpt?: string;
};

/** An image that already lives in Cloudinary. */
export type StoredImage = {
  url: string;
  publicId: string | null;
  format?: string;
  dimensions?: { width?: number; height?: number };
};

export type Credentials = {
  email: string;
  password: string;
};

export type AuthenticatedUser = AuthPayload;

export type AuthResult = {
  _id: Types.ObjectId;
  isAdmin: boolean;
  profilePhoto: unknown;
  token: string;
  username: string;
};

export type LikeToggleResult<T> = T;

export const parsePage = (raw: unknown, perPage: number): PageRequest => {
  const parsed = Number.parseInt(String(raw ?? "1"), 10);
  const page = Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
  return { page, perPage };
};

export const pageSkip = ({ page, perPage }: PageRequest): number => (page - 1) * perPage;
