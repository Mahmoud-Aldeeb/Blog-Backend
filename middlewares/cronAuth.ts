import type { NextFunction, Request, Response } from "express";
import { cronSecret } from "../config/env";

/**
 * The scheduler proves itself with the secret Vercel sends as a bearer token.
 * Without the secret set, the job refuses to run at all.
 */
const cronAuth = (req: Request, res: Response, next: NextFunction): void => {
  const secret = cronSecret();
  const sent = req.headers.authorization?.replace(/^Bearer\s+/i, "");
  if (!secret || sent !== secret) {
    res.status(401).json({ message: "Not allowed" });
    return;
  }
  next();
};

export default cronAuth;
