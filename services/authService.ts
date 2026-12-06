import bcrypt from "bcryptjs";
import { OAuth2Client } from "google-auth-library";
import { ApiError, errorMessage } from "../domain/errors";
import { googleClientId, isProduction } from "../config/env";
import * as userRepository from "../repositories/userRepository";
import * as tokenRepository from "../repositories/verificationTokenRepository";
import sendEmail from "../utils/sendEmail";
import { buildVerificationLink, verificationEmail } from "../utils/emails";
import { randomToken } from "../utils/randomToken";
import { signAuthToken } from "../utils/tokens";
import { validate } from "../validation/validate";
import { loginUserSchema, registerUserSchema } from "../validation/schemas";

const hashPassword = async (password: string): Promise<string> =>
  bcrypt.hash(password, await bcrypt.genSalt(10));

const sendVerificationEmail = async (userId: string, email: string, token: string) => {
  const { subject, html } = verificationEmail(buildVerificationLink(userId, token));
  await sendEmail(email, subject, html);
};

/** Reuses the pending token if there is one, otherwise issues a new one. */
const ensureVerificationToken = async (userId: import("mongoose").Types.ObjectId) => {
  const existing = await tokenRepository.findByUser(userId);
  if (existing) return existing.token;
  const created = await tokenRepository.create(userId, randomToken());
  return created.token;
};

export const register = async (body: unknown) => {
  const input = validate<{ username: string; email: string; password: string }>(
    registerUserSchema.validate(body),
    "text"
  );

  const existing = await userRepository.findByEmail(input.email);
  if (existing) throw ApiError.badRequest("User already exists");

  const user = await userRepository.create({
    username: input.username,
    email: input.email,
    password: await hashPassword(input.password),
  });

  const verification = await tokenRepository.create(user._id, randomToken());
  await sendVerificationEmail(String(user._id), user.email, verification.token);

  return { message: "We sent to you an email, please verify your email address" };
};

export const login = async (body: unknown) => {
  const input = validate<{ email: string; password: string }>(
    loginUserSchema.validate(body),
    "text"
  );

  const user = await userRepository.findByEmail(input.email);
  if (!user) throw ApiError.badRequest("User already exists, invalid email or password");

  const passwordMatches = await bcrypt.compare(input.password, user.password || "");
  if (!passwordMatches) throw ApiError.badRequest("Invalid email or password");

  if (!user.isAccountVerified) {
    const token = await ensureVerificationToken(user._id);
    await sendVerificationEmail(String(user._id), user.email, token);
    throw ApiError.badRequest("We sent to you an email, please verify your email address");
  }

  return {
    _id: user._id,
    isAdmin: user.isAdmin,
    profilePhoto: user.profilePhoto,
    token: user.generateAuthToken(),
    username: user.username,
  };
};

export const verifyAccount = async (userId: string, token: string) => {
  const user = await userRepository.findById(userId);
  if (!user) throw ApiError.badRequest("invalid link");

  const verification = await tokenRepository.findByUserAndToken(String(user._id), token);
  if (!verification) throw ApiError.badRequest("invalid link");

  user.isAccountVerified = true;
  await user.save();
  await tokenRepository.deleteById(verification._id);

  return { message: "Your account verified" };
};

class EmailNotVerifiedError extends Error {}

const verifyGoogleIdToken = async (googleToken: string) => {
  const client = new OAuth2Client(googleClientId());
  const ticket = await client.verifyIdToken({
    idToken: googleToken,
    audience: googleClientId(),
  });
  const payload = ticket.getPayload();
  if (!payload) throw new Error("Google token has no payload");
  if (!payload.email_verified) throw new EmailNotVerifiedError();
  return payload;
};

export const googleLogin = async (body: unknown) => {
  const { googleToken } = (body ?? {}) as { googleToken?: string };
  if (!googleToken) throw ApiError.badRequest("Google token is required");

  try {
    const payload = await verifyGoogleIdToken(googleToken);
    const { sub: googleId, email, name, picture } = payload;
    if (!email) throw new Error("Google token has no email");

    let user = await userRepository.findByEmail(email);

    if (user) {
      user.googleId = googleId;
      user.googleEmail = email;
      user.googleName = name || user.username;
      if (picture) user.googlePicture = picture;
      user.authMethod = user.password ? "both" : "google";
      user.isAccountVerified = true;
      user.lastLogin = new Date();
      await user.save();
    } else {
      const username = name || email.split("@")[0].replace(/[^a-zA-Z0-9]/g, "");
      const profilePhoto = { url: picture || "", publicId: null };

      try {
        user = await userRepository.create({
          username,
          email,
          googleId,
          googleEmail: email,
          googleName: name,
          googlePicture: picture,
          authMethod: "google",
          isAccountVerified: true,
          profilePhoto,
        });
      } catch (saveError) {
        console.error("❌ Save error:", errorMessage(saveError));
        if ((saveError as Error).name !== "ValidationError") throw saveError;
        user = await userRepository.create({
          username,
          email,
          googleId,
          googleEmail: email,
          googleName: name,
          googlePicture: picture,
          authMethod: "google",
          isAccountVerified: true,
          password: "",
          profilePhoto,
        });
      }
    }

    return {
      _id: user._id,
      username: user.username,
      email: user.email,
      profilePhoto: user.profilePhoto,
      googlePicture: user.googlePicture,
      isAdmin: user.isAdmin,
      authMethod: user.authMethod,
      isAccountVerified: user.isAccountVerified,
      token: signAuthToken({
        _id: String(user._id),
        isAdmin: user.isAdmin,
        authMethod: user.authMethod,
      }),
    };
  } catch (error) {
    if (error instanceof EmailNotVerifiedError) {
      throw ApiError.badRequest("Email not verified by Google");
    }
    if (error instanceof ApiError) throw error;
    throw new ApiError(500, "An error occurred while logging in", {
      extra: { error: isProduction() ? undefined : errorMessage(error) },
    });
  }
};
