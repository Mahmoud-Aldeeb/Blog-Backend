import mongoose from "mongoose";
import type { NextFunction, Request, Response } from "express";

export default (req: Request, res: Response, next: NextFunction): void => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id as string)) {
    res.status(400).json({ message: "Invalid id" });
    return;
  }
  next();
};
