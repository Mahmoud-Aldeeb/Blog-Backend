import type { NextFunction, Request, Response } from "express";
import { verifyAuthToken } from "../utils/tokens";
import type { AuthPayload } from "../types/express";

/** Pulls the bearer token out of the header, ignoring control characters. */
const readToken = (header: string | undefined): string | undefined =>
  header?.split(" ")[1]?.replace(/[\x00-\x1F\x7F\n\r\t]/g, "");

/**
 * A header like "Bearer" with nothing after it used to throw and come back as
 * a 500. Anything that is not a usable token is a 401.
 */
export const verifyToken = (req: Request, res: Response, next: NextFunction): void => {
  const token = readToken(req.headers.authorization);
  if (!token) {
    res.status(401).json({ message: "No token provided" });
    return;
  }

  try {
    req.user = verifyAuthToken(token) as AuthPayload;
    next();
  } catch {
    res.status(401).json({ message: "Invalid or expired token" });
  }
};

export const verifyTokenAndAdmin = (req: Request, res: Response, next: NextFunction): void => {
  verifyToken(req, res, () => {
    if (req.user.isAdmin) {
      next();
      return;
    }
    res.status(403).json({ message: "Not allowed, only admin" });
  });
};

export const verifyTokenAndOnlyUser = (req: Request, res: Response, next: NextFunction): void => {
  verifyToken(req, res, () => {
    if (req.user._id === req.params.id) {
      next();
      return;
    }
    res.status(403).json({ message: "Not allowed, only user himself" });
  });
};

export const verifyTokenAndAuthorization = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  verifyToken(req, res, () => {
    if (req.user._id === req.params.id || req.user.isAdmin) {
      next();
      return;
    }
    res.status(403).json({ message: "Not allowed, only user himself or Admin" });
  });
};
