import type { NextFunction, Request, Response } from "express";
import { ApiError } from "../domain/errors";
import { isProduction } from "../config/env";

type HttpError = Error & {
  type?: string;
  status?: number;
  statusCode?: number;
};

/** Anything that fell through the routes. */
export const notFound = (req: Request, res: Response, next: NextFunction): void => {
  res.status(404);
  next(new Error(`Not Found - ${req.originalUrl}`));
};

/**
 * One place that answers every failure. Errors thrown as ApiError already know
 * their status and body; everything else keeps the older behaviour: the status
 * set on the response if any, the error message, and a stack outside production.
 */
export const errorHandler = (
  err: HttpError | ApiError,
  _req: Request,
  res: Response,
  next: NextFunction
): void => {
  if (res.headersSent) {
    next(err);
    return;
  }

  if (err instanceof ApiError) {
    if (err.format === "text") {
      res.status(err.status).send(err.message);
      return;
    }
    res.status(err.status).json({ message: err.message, ...err.extra });
    return;
  }

  // A body over the platform limit arrives as a parser error, not an ApiError.
  const isTooLarge = err.type === "entity.too.large" || err.status === 413 || err.statusCode === 413;

  const statusCode = isTooLarge
    ? 413
    : res.statusCode && res.statusCode !== 200
      ? res.statusCode
      : 500;

  res.status(statusCode).json({
    message: isTooLarge
      ? "That photo is too large. Please choose one under 4 MB."
      : err.message || "Something went wrong on the server.",
    stack: isProduction() ? null : err.stack,
  });
};
