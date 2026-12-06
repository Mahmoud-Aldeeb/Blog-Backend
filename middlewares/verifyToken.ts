import jwt from "jsonwebtoken";
import type { NextFunction, Request, Response } from "express";
import type { AuthPayload } from "../types/express";

// verify token
function verifyToken(req: Request, res: Response, next: NextFunction): void {
  const authToken = req.headers.authorization;

  // A header like "Bearer" with nothing after it used to throw here and come
  // back as a 500. Anything that is not a usable token is a 401.
  const token = authToken?.split(" ")[1]?.replace(/[\x00-\x1F\x7F\n\r\t]/g, "");

  if (token) {

    try {
      const decoded = jwt.verify(
        token,
        process.env.JWT_SECRET as string
      ) as AuthPayload;
      req.user = decoded;
      next();
    } catch (error: any) {
      res.status(401).json({ message: "Invalid or expired token" });
      return;
    }
  } else {
    res.status(401).json({ message: "No token provided" });
    return;
  }
}

// verify token & Admin
function verifyTokenAndAdmin(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  verifyToken(req, res, () => {
    if (req.user.isAdmin) {
      next();
    } else {
      res.status(403).json({ message: "Not allowed, only admin" });
    }
  });
}

// verify token & Only User Himself
function verifyTokenAndOnlyUser(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  verifyToken(req, res, () => {
    if (req.user._id === req.params.id) {
      next();
    } else {
      res.status(403).json({ message: "Not allowed, only user himself" });
    }
  });
}

// Verify Token & Authorization
function verifyTokenAndAuthorization(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  verifyToken(req, res, () => {
    if (req.user._id === req.params.id || req.user.isAdmin) {
      next();
    } else {
      res
        .status(403)
        .json({ message: "Not allowed, only user himself or Admin" });
    }
  });
}

export {
  verifyToken,
  verifyTokenAndAdmin,
  verifyTokenAndOnlyUser,
  verifyTokenAndAuthorization,
};
