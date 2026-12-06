import type { Types } from "mongoose";
import VerificationToken from "../models/VerificationToken";

export const findByUser = (userId: Types.ObjectId) => VerificationToken.findOne({ userId });

export const findByUserAndToken = (userId: string, token: string) =>
  VerificationToken.findOne({ userId, token });

export const create = (userId: Types.ObjectId, token: string) =>
  VerificationToken.create({ userId, token });

export const deleteByUser = (userId: Types.ObjectId) => VerificationToken.deleteMany({ userId });

export const deleteById = (id: Types.ObjectId) => VerificationToken.deleteOne({ _id: id });
