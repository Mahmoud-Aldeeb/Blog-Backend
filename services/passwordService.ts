import bcrypt from "bcryptjs";
import { ApiError } from "../domain/errors";
import * as userRepository from "../repositories/userRepository";
import * as tokenRepository from "../repositories/verificationTokenRepository";
import sendEmail from "../utils/sendEmail";
import { buildResetLink, resetPasswordEmail } from "../utils/emails";
import { randomToken } from "../utils/randomToken";
import { validate } from "../validation/validate";
import { emailSchema, newPasswordSchema } from "../validation/schemas";

const findResetUser = async (userId: string, token: string) => {
  const user = await userRepository.findById(userId);
  if (!user) throw ApiError.badRequest("invalid link");

  const verification = await tokenRepository.findByUserAndToken(String(user._id), token);
  if (!verification) throw ApiError.badRequest("invalid link");

  return { user, verification };
};

export const sendResetLink = async (body: unknown) => {
  const input = validate<{ email: string }>(emailSchema.validate(body));

  const user = await userRepository.findByEmail(input.email);
  if (!user) throw ApiError.notFound("User with given email does not exist!");

  await tokenRepository.deleteByUser(user._id);
  const existing = await tokenRepository.findByUser(user._id);
  const verification =
    existing ?? (await tokenRepository.create(user._id, randomToken()));

  const { subject, html } = resetPasswordEmail(buildResetLink(String(user._id), verification.token));
  await sendEmail(user.email, subject, html);

  return { message: "Password reset link sent to your email, Please check your inbox" };
};

export const checkResetLink = async (userId: string, token: string) => {
  await findResetUser(userId, token);
  return { message: "Valid url" };
};

export const resetPassword = async (userId: string, token: string, body: unknown) => {
  const input = validate<{ password: string }>(newPasswordSchema.validate(body));

  const { user, verification } = await findResetUser(userId, token);

  if (!user.isAccountVerified) user.isAccountVerified = true;
  user.password = await bcrypt.hash(input.password, await bcrypt.genSalt(10));
  await user.save();
  await tokenRepository.deleteById(verification._id);

  return { message: "Password reset successfully, please log in" };
};
