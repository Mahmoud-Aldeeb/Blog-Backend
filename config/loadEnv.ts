import dotenv from "dotenv";

// Loaded by the first import in app.ts and index.ts so every module that reads
// process.env sees the values from .env. On Vercel the platform supplies them.
if (process.env.NODE_ENV !== "production") {
  dotenv.config();
}
