import "server-only";
import mongoose from "mongoose";
import { serverEnv } from "@/lib/config/env";

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  var __agentraMongoose: MongooseCache | undefined;
}

const cached: MongooseCache = globalThis.__agentraMongoose ?? {
  conn: null,
  promise: null,
};

globalThis.__agentraMongoose = cached;

export class DatabaseConfigurationError extends Error {
  constructor(message = "MONGODB_URI is not configured in the server environment.") {
    super(message);
    this.name = "DatabaseConfigurationError";
  }
}

export async function connectToDatabase(): Promise<typeof mongoose> {
  const uri = serverEnv.mongodbUri;
  if (!uri) {
    throw new DatabaseConfigurationError();
  }

  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  if (!cached.promise) {
    cached.promise = mongoose
      .connect(uri, {
        bufferCommands: false,
        maxPoolSize: 10,
      })
      .catch((error) => {
        cached.promise = null;
        throw error;
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
}

export function isDatabaseConnected(): boolean {
  return mongoose.connection.readyState === 1;
}
