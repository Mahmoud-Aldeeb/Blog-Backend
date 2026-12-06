import mongoose, { type Mongoose } from "mongoose";

/**
 * MongoDB connection helper.
 *
 * Notes:
 * - In serverless environments (Vercel), the same runtime can be reused between
 *   requests, so the connection is cached to avoid opening a new one each time.
 */
type MongooseCache = {
  conn: Mongoose | null;
  promise: Promise<Mongoose> | null;
};

declare global {
  // eslint-disable-next-line no-var
  var __mongoose_cache: MongooseCache | undefined;
}

let cached = global.__mongoose_cache;

if (!cached) {
  cached = global.__mongoose_cache = { conn: null, promise: null };
}

const connectToDb = async (): Promise<Mongoose> => {
  if (cached.conn) return cached.conn;

  if (!process.env.MONGO_URI) {
    throw new Error(
      "MONGO_URI is not defined. Add it to your environment variables."
    );
  }

  if (!cached.promise) {
    cached.promise = mongoose
      .connect(process.env.MONGO_URI)
      .then((mongooseInstance) => mongooseInstance);
  }

  cached.conn = await cached.promise;

  if (process.env.NODE_ENV !== "production") {
    console.log("DB is connected....");
  }

  return cached.conn;
};

export default connectToDb;
