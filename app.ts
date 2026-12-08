// Loads .env before any other module reads process.env.
import "./config/loadEnv";

import express from "express";
import cors from "cors";
import helmet from "helmet";
import hpp from "hpp";
import connectToDb from "./config/connectToDb";
import { allowedOrigins, isProduction } from "./config/env";
import { apiLimiter, authLimiter } from "./config/rateLimiters";
import { errorHandler, notFound } from "./middlewares/error";
import authRoute from "./routes/authRoute";
import usersRoute from "./routes/usersRoute";
import postsRoute from "./routes/postsRoute";
import commentsRoute from "./routes/commentsRoute";
import categoriesRoute from "./routes/categoriesRoute";
import passwordRoute from "./routes/passwordRoute";
import notificationsRoute from "./routes/notificationsRoute";
import newsletterRoute from "./routes/newsletterRoute";
import docsRoute from "./routes/docsRoute";

/**
 * The Express app, wired but not listening: index.ts starts it locally and the
 * Vercel function imports it as a handler.
 */
const app = express();

// Trust proxy headers (important behind Vercel / reverse proxies)
app.set("trust proxy", 1);

app.use(express.json());

// Connection to Db
connectToDb();

// CORS. An unknown origin is not an error: the request simply gets no CORS
// headers, so the browser blocks it. Raising here turned every request from an
// unknown origin into a 500.
const origins = allowedOrigins();
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (e.g., Postman, curl)
      if (!origin) return callback(null, true);
      return callback(null, origins.includes(origin.replace(/\/$/, "")));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
  })
);

// Ensure DB connection (important for serverless environments like Vercel)
app.use(async (req, res, next) => {
  try {
    if (req.method === "OPTIONS") return next();
    await connectToDb();
    next();
  } catch (error) {
    next(error);
  }
});

app.use(helmet());
app.use(hpp());

// Rate limits: one generous global budget, one tight budget for credentials.
app.use("/api/", apiLimiter);
app.use("/api/auth", authLimiter);
app.use("/api/password", authLimiter);

// Routes
app.use("/api/auth", authRoute);
app.use("/api/users", usersRoute);
app.use("/api/posts", postsRoute);
app.use("/api/comments", commentsRoute);
app.use("/api/categories", categoriesRoute);
app.use("/api/password", passwordRoute);
app.use("/api/notifications", notificationsRoute);
app.use("/api/newsletter", newsletterRoute);

// The API description, read from the routers themselves (see docs/openapi.ts).
app.use("/api-docs", docsRoute);

app.get("/", (req, res) => {
  res.json({
    message: "🚀 Blog API Server is Running!",
    version: "1.0.0",
    documentation: "Available at /api-docs",
    endpoints: {
      auth: {
        login: "POST /api/auth/login",
        register: "POST /api/auth/register",
        logout: "POST /api/auth/logout",
      },
      users: "GET /api/users",
      posts: "GET /api/posts",
      comments: "GET /api/comments",
      categories: "GET /api/categories",
      password: {
        forgot: "POST /api/password/forgot",
        reset: "POST /api/password/reset/:token",
      },
    },
    health: "GET /api/health (uncomment to enable)",
    status: "active",
    timestamp: new Date().toISOString(),
  });
});

app.get("/api/health", (req, res) => {
  res.json({
    status: "✅ OK",
    service: "Blog API",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || "development",
  });
});

app.use(notFound);
app.use(errorHandler);

export default app;
