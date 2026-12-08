import express from "express";
import authRoute from "../../routes/authRoute";
import usersRoute from "../../routes/usersRoute";
import postsRoute from "../../routes/postsRoute";
import commentsRoute from "../../routes/commentsRoute";
import categoriesRoute from "../../routes/categoriesRoute";
import passwordRoute from "../../routes/passwordRoute";
import notificationsRoute from "../../routes/notificationsRoute";
import newsletterRoute from "../../routes/newsletterRoute";
import docsRoute from "../../routes/docsRoute";
import { errorHandler, notFound } from "../../middlewares/error";

/**
 * The real routers, the real guards and the real error handler, without the
 * database connection and the rate limiters `app.ts` adds for production.
 * Requests go over a real socket, so what a caller sees is what the deployed
 * API answers.
 */
process.env.JWT_SECRET = "test-secret";

export const buildTestApp = () => {
  const app = express();
  app.use(express.json());
  app.use("/api/auth", authRoute);
  app.use("/api/users", usersRoute);
  app.use("/api/posts", postsRoute);
  app.use("/api/comments", commentsRoute);
  app.use("/api/categories", categoriesRoute);
  app.use("/api/password", passwordRoute);
  app.use("/api/notifications", notificationsRoute);
  app.use("/api/newsletter", newsletterRoute);
  app.use("/api-docs", docsRoute);
  app.use(notFound);
  app.use(errorHandler);
  return app;
};

export type TestServer = { baseUrl: string; close: () => Promise<void> };

export const startTestServer = async (): Promise<TestServer> => {
  const server = buildTestApp().listen(0);
  await new Promise<void>((resolve) => server.once("listening", () => resolve()));
  const address = server.address();
  const port = typeof address === "object" && address ? address.port : 0;
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
};

export type Call = {
  method?: string;
  token?: string;
  body?: unknown;
  /** An Authorization header sent exactly as given, token or not. */
  authorization?: string;
};

export type Result = { status: number; body: any; contentType: string };

/** One request, with its body parsed when it is JSON. */
export const call = async (baseUrl: string, path: string, options: Call = {}): Promise<Result> => {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers["content-type"] = "application/json";
  if (options.authorization) headers.authorization = options.authorization;
  else if (options.token) headers.authorization = `Bearer ${options.token}`;

  const response = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  const text = await response.text();
  let body: unknown = text;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    // A plain-text body, which some endpoints answer with on purpose.
  }
  return { status: response.status, body, contentType: response.headers.get("content-type") ?? "" };
};
