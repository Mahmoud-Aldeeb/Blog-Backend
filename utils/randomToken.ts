import crypto from "crypto";

/** A single-use token for email verification and password reset. */
export const randomToken = (): string => crypto.randomBytes(32).toString("hex");
