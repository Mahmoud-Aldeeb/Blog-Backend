import mongoose, { Schema, type Model, type Types } from "mongoose";
import { signAuthToken } from "../utils/tokens";

export type ProfilePhoto = {
  url: string;
  publicId: string | null;
};

export type AuthMethod = "local" | "google" | "both";

export interface UserDoc {
  _id: Types.ObjectId;
  username: string;
  email: string;
  password?: string;
  profilePhoto: ProfilePhoto;
  bio?: string;
  /** Comment emails: on unless the reader turned them off from an email. */
  notificationEmails?: boolean;
  /** Created the first time a comment email goes out, and then kept. */
  emailUnsubToken?: string | null;
  isAdmin: boolean;
  isAccountVerified: boolean;
  googleId?: string;
  googleEmail?: string;
  googleName?: string;
  googlePicture?: string;
  authMethod: AuthMethod;
  lastLogin?: Date;
  /** Accounts this user follows. Followers are the reverse lookup. */
  following?: Types.ObjectId[];
  /** Attached by the users API, not stored. */
  posts?: unknown[];
  postsCount?: number;
  repliesReceived?: number;
  followersCount?: number;
  followingCount?: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserMethods {
  generateAuthToken(): string;
}

export type UserModel = Model<UserDoc, {}, UserMethods>;

const UserSchema = new Schema<UserDoc, UserModel, UserMethods>(
  {
    username: {
      type: String,
      required: true,
      trim: true,
      minlenght: 2,
      maxlenght: 100,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      minlenght: 5,
      maxlenght: 100,
      unique: true,
    },
    password: {
      type: String,
      trim: true,
      minlenght: 8,
    },
    profilePhoto: {
      type: Object,
      default: {
        url: "https://media.istockphoto.com/id/512830984/photo/icon-man-on-a-white-background-3d-render.jpg?s=612x612&w=is&k=20&c=Gt5zB5VkyrCjJ-G-yBwa-O2mFgDHuUykth9FGnPlv4w=",
        publicId: null,
      },
    },
    notificationEmails: {
      type: Boolean,
      default: true,
    },
    emailUnsubToken: {
      type: String,
      default: null,
    },
    bio: {
      type: String,
    },
    isAdmin: {
      type: Boolean,
      default: false,
    },
    isAccountVerified: {
      type: Boolean,
      default: false,
    },
    googleId: {
      type: String,
      unique: true,
      sparse: true,
    },
    googleEmail: String,
    googleName: String,
    googlePicture: String,
    authMethod: {
      type: String,
      enum: ["local", "google", "both"],
      default: "local",
    },
    lastLogin: {
      type: Date,
    },
    // Accounts this user follows. Followers are the reverse lookup, so the
    // two sides can never disagree.
    following: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

UserSchema.virtual("fullName").get(function (this: UserDoc) {
  return this.googleName || this.username;
});

// Populate the posts that belong to this user when their profile is read.
// Posts live in their own collection; this stays a virtual, never a stored copy.
UserSchema.virtual("posts", {
  ref: "Post",
  foreignField: "user",
  localField: "_id",
});

// Generate Auth Token
UserSchema.methods.generateAuthToken = function (this: UserDoc) {
  return signAuthToken({
    _id: String(this._id),
    isAdmin: this.isAdmin,
    authMethod: this.authMethod,
  });
};

const User = mongoose.model<UserDoc, UserModel>("User", UserSchema);

export { User };
