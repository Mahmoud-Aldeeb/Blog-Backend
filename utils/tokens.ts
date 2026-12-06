import jwt from "jsonwebtoken";
import { jwtSecret } from "../config/env";
import type { AuthMethod } from "../models/User";

const EXPIRES_IN = "7d";

export type AuthTokenClaims = {
  _id: string;
  isAdmin: boolean;
  authMethod: AuthMethod;
};

export const signAuthToken = (claims: AuthTokenClaims): string =>
  jwt.sign(claims, jwtSecret(), { expiresIn: EXPIRES_IN } as jwt.SignOptions);

export const verifyAuthToken = (token: string): AuthTokenClaims =>
  jwt.verify(token, jwtSecret()) as AuthTokenClaims;
