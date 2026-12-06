// require("dotenv").config({ path: __dirname + "/.env" });
if (process.env.NODE_ENV !== "production") {
  require("dotenv").config();
}

// Everything above the listen call lives here so the Vercel function can
// import the app without starting a server.
import express from "express";
import connectToDb from "./config/connectToDb";
import { errorHandler, notFound } from "./middlewares/error";
import cors from "cors";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import hpp from "hpp";
import authRoute from "./routes/authRoute";
import usersRoute from "./routes/usersRoute";
import postsRoute from "./routes/postsRoute";
import commentsRoute from "./routes/commentsRoute";
import categoriesRoute from "./routes/categoriesRoute";
import passwordRoute from "./routes/passwordRoute";

// init app
const app = express();

// Trust proxy headers (important behind Vercel / reverse proxies)
app.set("trust proxy", 1);

app.use(express.json());

// Connection to Db
connectToDb();

// Middlewares

// cors Policy
const normalizeOrigin = (value: string | undefined) => (value ? value.replace(/\/$/, "") : value);

const defaultOrigins = [
  "http://localhost:3000",
  "http://localhost:5173", // Vite dev server
];

const envOrigins = (process.env.CORS_ORIGINS || "")
  .split(",")
  .map((o) => normalizeOrigin(o.trim()))
  .filter(Boolean);

if (process.env.FRONTEND_URL) {
  envOrigins.push(normalizeOrigin(process.env.FRONTEND_URL));
}

const allowedOrigins = [...new Set([...defaultOrigins, ...envOrigins])];
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (e.g., Postman, curl)
      if (!origin) return callback(null, true);

      const normalizedOrigin = normalizeOrigin(origin);
      if (allowedOrigins.includes(normalizedOrigin)) {
        return callback(null, true);
      }

      // Not an error: the request simply gets no CORS headers. Raising here
      // turned every request from an unknown origin into a 500.
      return callback(null, false);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
  }),
);

// Ensure DB connection (important for serverless environments like Vercel)
app.use(async (req, res, next) => {
  try {
    // Skip DB connection for CORS preflight
    if (req.method === "OPTIONS") return next();
    await connectToDb();
    next();
  } catch (error: any) {
    next(error);
  }
});

// Apply helmet middleware
app.use(helmet());

// Apply hpp middleware
app.use(hpp());

// Apply xss-clean middleware
// app.use(xss());

// Apply rate limiting middleware
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // Limit each IP to 100 requests per `window` (here, per 15 minutes)
  message: {
    error: "Too many requests, please try again later.",
  },
});
app.use("/api/", limiter);

// Sign-in and password reset get their own, much tighter budget. The general
// limiter above is generous on purpose, so guessing passwords there would only
// be slowed down, not stopped.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many attempts. Try again in 15 minutes." },
});
app.use("/api/auth", authLimiter);
app.use("/api/password", authLimiter);

// router
app.use("/api/auth", authRoute);
app.use("/api/users", usersRoute);
app.use("/api/posts", postsRoute);
app.use("/api/comments", commentsRoute);
app.use("/api/categories", categoriesRoute);
app.use("/api/password", passwordRoute);

app.get("/", (req, res) => {
  res.json({
    message: "🚀 Blog API Server is Running!",
    version: "1.0.0",
    documentation: "Available at /api-docs (if configured)",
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

// Error Handler Middleware
app.use(notFound);
app.use(errorHandler);

export default app;
