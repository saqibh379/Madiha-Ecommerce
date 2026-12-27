import dns from "node:dns";
import mongoose from "mongoose";
import { env } from "./env.js";

const FALLBACK_DNS_SERVERS = ["8.8.8.8", "1.1.1.1"];

// Fail fast when disconnected instead of buffering queries until serverless timeout
mongoose.set("bufferCommands", false);

const globalCache =
  globalThis.__mdhMongooseCache ||
  (globalThis.__mdhMongooseCache = { conn: null, promise: null, seeded: false });

function isLoopbackOnlyDns(servers) {
  if (!Array.isArray(servers) || servers.length === 0) return true;
  return servers.every((server) => server === "127.0.0.1" || server === "::1");
}

function applyFallbackDns() {
  try {
    dns.setServers(FALLBACK_DNS_SERVERS);
  } catch {
    // Ignore if callback dns resolver cannot be reconfigured
  }
  try {
    dns.promises.setServers(FALLBACK_DNS_SERVERS);
  } catch {
    // Ignore if promises dns resolver cannot be reconfigured
  }
}

export async function connectDatabase(uri = env.mongoUri) {
  if (!uri || !uri.trim()) {
    throw new Error("MONGODB_URI is missing.");
  }
  if (uri.includes("<db_password>") || uri.includes("<password>")) {
    throw new Error(
      "Replace <db_password> in server/.env with your MongoDB Atlas password, then start the server again.",
    );
  }

  if (mongoose.connection.readyState === 1) {
    globalCache.conn = mongoose.connection;
    return mongoose.connection;
  }

  if (globalCache.promise) {
    return globalCache.promise;
  }

  if (uri.startsWith("mongodb+srv://") && isLoopbackOnlyDns(dns.getServers())) {
    applyFallbackDns();
  }

  const options = {
    maxPoolSize: 5,
    serverSelectionTimeoutMS: 8000,
    socketTimeoutMS: 20000,
  };

  globalCache.promise = (async () => {
    try {
      await mongoose.connect(uri, options);
    } catch (error) {
      if (error?.code === "ECONNREFUSED" && error?.syscall === "querySrv") {
        applyFallbackDns();
        await mongoose.connect(uri, options);
      } else {
        throw error;
      }
    }
    globalCache.conn = mongoose.connection;
    return mongoose.connection;
  })().catch((error) => {
    globalCache.promise = null;
    globalCache.conn = null;
    throw error;
  });

  return globalCache.promise;
}
