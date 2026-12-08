import type { QueryFilter, Types, UpdateQuery } from "mongoose";
import { User, type UserDoc } from "../models/User";

export type LeanUser = UserDoc & { _id: Types.ObjectId };

/** Fields every "people" list returns. */
export const PEOPLE_FIELDS = "username profilePhoto bio";
export const PEOPLE_PER_PAGE = 30;

export const findByEmail = (email: string) => User.findOne({ email });

export const findByEmailUnsubToken = (token: string) => User.findOne({ emailUnsubToken: token });

/** Everyone whose username matches, for a post search that includes authors. */
export const findIdsByUsername = async (pattern: RegExp): Promise<Types.ObjectId[]> =>
  (await User.find({ username: pattern }).select("_id").lean()).map((user) => user._id);

/** A name is typed into a regex, so its punctuation has to stay literal. */
const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export type MentionCandidate = {
  _id: Types.ObjectId;
  username: string;
  email: string;
  notificationEmails?: boolean;
  emailUnsubToken?: string | null;
};

/**
 * Everyone whose username starts with one of these words, for @mentions. The
 * caller picks the longest name the text spells out, so "Mahmoud" and
 * "Mahmoud Aldeeb" both come back for "@Mahmoud Aldeeb".
 */
export const findByUsernamePrefixes = async (
  prefixes: string[]
): Promise<MentionCandidate[]> => {
  if (!prefixes.length) return [];
  const patterns = prefixes.map((prefix) => new RegExp(`^${literal(prefix)}`, "i"));
  return User.find({ username: { $in: patterns } })
    .select("username email notificationEmails emailUnsubToken")
    .lean<MentionCandidate[]>();
};

/** A few usernames that start with what someone typed, for @mentions. */
export const findUsernamesStartingWith = async (fragment: string, limit: number) => {
  const pattern = new RegExp(`^${literal(fragment)}`, "i");
  return await User.find({ username: pattern })
    .select("username profilePhoto")
    .limit(limit)
    .lean<{ _id: Types.ObjectId; username: string; profilePhoto?: { url?: string } }[]>();
};

export const findById = (id: string) => User.findById(id);

export const findByIdWithoutPassword = (id: string) => User.findById(id).select("-password");

export const findByIdWithPosts = (id: string) =>
  User.findById(id).select("-password").populate("posts");

export const findAllWithoutPassword = () => User.find().select("-password");

export const create = (data: Partial<UserDoc>) => User.create(data);

export const updateById = (id: string, update: UpdateQuery<UserDoc>) =>
  User.findByIdAndUpdate(id, update, { new: true });

/** Profile updates answer with the posts attached and the password left out. */
export const updateProfileById = (id: string, update: UpdateQuery<UserDoc>) =>
  User.findByIdAndUpdate(id, update, { new: true }).select("-password").populate("posts");

export const findByIdLeanFollowing = (
  id: string
): Promise<{ following?: Types.ObjectId[] } | null> =>
  User.findById(id).select("following").lean<{ following?: Types.ObjectId[] } | null>();

export const deleteById = (id: string) => User.findByIdAndDelete(id);

export const count = (filter: QueryFilter<UserDoc> = {}): Promise<number> =>
  User.countDocuments(filter);

export const followingIds = async (userId: string): Promise<Types.ObjectId[]> => {
  const user = await User.findById(userId).select("following").lean<{ following?: Types.ObjectId[] }>();
  return user?.following ?? [];
};

export const isFollowing = async (userId: string, targetId: string): Promise<boolean> => {
  const exists = await User.exists({ _id: userId, following: targetId });
  return Boolean(exists);
};

export const addFollowing = (userId: string, targetId: Types.ObjectId) =>
  User.updateOne({ _id: userId }, { $addToSet: { following: targetId } });

export const removeFollowing = (userId: string, targetId: Types.ObjectId) =>
  User.updateOne({ _id: userId }, { $pull: { following: targetId } });

export const countFollowers = (targetId: string): Promise<number> =>
  User.countDocuments({ following: targetId });

export const findPeople = (
  filter: QueryFilter<UserDoc>,
  skip: number,
  limit: number
): Promise<Pick<LeanUser, "_id" | "username" | "profilePhoto" | "bio">[]> =>
  User.find(filter)
    .select(PEOPLE_FIELDS)
    .sort({ username: 1 })
    .skip(skip)
    .limit(limit)
    .lean<Pick<LeanUser, "_id" | "username" | "profilePhoto" | "bio">[]>();

export const findPeopleByIds = (
  ids: Types.ObjectId[],
  skip: number,
  limit: number
) => findPeople({ _id: { $in: ids } }, skip, limit);
