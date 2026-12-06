import type { JwtPayload } from "jsonwebtoken";

export interface AuthPayload extends JwtPayload {
  _id: string;
  isAdmin: boolean;
  authMethod: "local" | "google" | "both";
}

declare global {
  namespace Express {
    interface Request {
      /**
       * Set by the verifyToken middleware. Requests that reach a protected
       * handler always carry it; public routes simply never read it.
       */
      user: AuthPayload;
    }
  }
}

export {};
