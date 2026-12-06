/**
 * Every process.env read in the codebase goes through here, so the names and
 * defaults live in one place. Values are read lazily: the serverless runtime
 * may inject them after this module is first imported.
 */
const read = (key: string, fallback = ""): string => (process.env[key] ?? fallback).trim();

export const isProduction = (): boolean => process.env.NODE_ENV === "production";

export const mongoUri = (): string => {
  const uri = read("MONGO_URI");
  if (!uri) {
    throw new Error("MONGO_URI is not defined. Add it to your environment variables.");
  }
  return uri;
};

export const jwtSecret = (): string => read("JWT_SECRET");

export const googleClientId = (): string => read("GOOGLE_CLIENT_ID");

export const port = (): number => Number(read("PORT") || 8000);

/** Public URL of the frontend, used to build links inside emails. */
export const frontendUrl = (): string => {
  const url = read("FRONTEND_URL", "http://localhost:3000");
  return url.endsWith("/") ? url.slice(0, -1) : url;
};

/**
 * Where mail goes out. Gmail over its service name unless SMTP_HOST is set,
 * which a test or another provider can use without touching the code.
 */
/** What the scheduler must present to run the newsletter batches. */
export const cronSecret = (): string => read("CRON_SECRET", "");

export const smtpOverride = (): { host: string; port: number } | null => {
  const host = read("SMTP_HOST", "");
  if (!host) return null;
  return { host, port: Number(read("SMTP_PORT", "587")) };
};

export const emailCredentials = (): { address: string; password: string } => ({
  address: read("APP_EMAIL_ADDRESS"),
  password: read("APP_EMAIL_PASSWORD"),
});

export const cloudinaryCredentials = (): {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
} => ({
  cloudName: read("CLOUDINARY_CLOUD_NAME"),
  apiKey: read("CLOUDINARY_API_KEY"),
  apiSecret: read("CLOUDINARY_API_SECRET"),
});

const normalizeOrigin = (value: string): string => value.replace(/\/$/, "");

/** Origins the browser may call this API from. */
export const allowedOrigins = (): string[] => {
  const defaults = ["http://localhost:3000", "http://localhost:5173"];
  const fromList = read("CORS_ORIGINS")
    .split(",")
    .map((origin) => normalizeOrigin(origin.trim()))
    .filter(Boolean);
  const single = read("FRONTEND_URL");
  const extra = single ? [normalizeOrigin(single)] : [];
  return [...new Set([...defaults, ...fromList, ...extra])];
};

/** Directory multer writes uploads to before they are optimised. */
export const uploadDir = (): string => {
  if (process.env.VERCEL) return "/tmp";
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const path = require("path") as typeof import("path");
  return path.join(__dirname, "../images");
};
